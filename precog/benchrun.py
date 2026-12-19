"""Runner for the frozen 22-case benchmark.

Concurrency rule: at most `A_CONCURRENCY` (3) requests carrying the ~866K-token whole-compiler prefix are
in flight at once (3 x 866K = 2.6M input tokens, well under the 5M concurrent cap). Small arms (D, E, blind)
use a separate pool and add ~100K tokens each.

Every attempt of every call is stored (`receipts`); nothing is dropped or smoothed.
Results are written incrementally and runs are resumable: an arm/case already present is skipped.
"""

from __future__ import annotations

import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from . import arms, backtrace, bench, config, oracle

A_CONCURRENCY = 3
SMALL_CONCURRENCY = 3
GATE_REUSE_ARMS = ("A", "D", "blind")
ARM_E_CASES = ["M03", "M07", "M11", "M15", "R01", "R03", "R04", "R06"]
BACKTRACE_CASES = ["M01", "M04", "M07", "M10", "M13", "M16"]

_A_SEM = threading.BoundedSemaphore(A_CONCURRENCY)
_IO = threading.Lock()


def case_file() -> Path:
    return bench.BENCH_DIR / "cases_private.json"


def load_cases() -> list[dict]:
    return json.loads(case_file().read_text(encoding="utf-8"))


def preds_path(arm: str) -> Path:
    return bench.BENCH_DIR / f"preds_{arm}.json"


def load_preds(arm: str) -> dict:
    p = preds_path(arm)
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def _save(arm: str, data: dict) -> None:
    p = preds_path(arm)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=1, ensure_ascii=False), encoding="utf-8")
    tmp.replace(p)


def model_case(case: dict) -> dict:
    """The case as the model sees it: no ground truth."""
    return {
        "id": case["id"], "rel": case["rel"], "line": case["line"], "fn": case["fn"], "diff": case["diff"],
        "extra_sites": case.get("extra_sites") or [],
        "candidates": [
            {k: c[k] for k in ("id", "src", "dst", "sql", "current_output", "pretty", "identify")} for c in case["candidates"]
        ],
    }


def seed_from_gate() -> None:
    """Carry the frozen Phase 1.5b A/D/blind predictions + coverage for M01..M08 into the benchmark preds."""
    for arm in GATE_REUSE_ARMS:
        cur = load_preds(arm)
        gate = json.loads((config.GATE_DIR / f"preds_{arm}.json").read_text(encoding="utf-8"))
        for cid, entry in gate.items():
            if cid not in cur:
                cur[cid] = {**entry, "source": "phase_1.5b_gate_frozen"}
        _save(arm, cur)


def run_llm_arm(arm: str, cases: list[dict], only: list[str] | None = None) -> None:
    done = load_preds(arm)
    todo = [c for c in cases if (not only or c["id"] in only) and not (done.get(c["id"]) or {}).get("ok")]
    print(f"[{arm}] {len(todo)} cases to run", flush=True)
    big = arm == "A"
    pool = ThreadPoolExecutor(A_CONCURRENCY if big else SMALL_CONCURRENCY)

    def work(c):
        mc = model_case(c)
        t0 = time.time()
        if big:
            with _A_SEM:
                res = arms.run_arm(arm, mc)
        else:
            res = arms.run_arm(arm, mc)
        entry = {k: res[k] for k in ("ok", "predictions", "receipt", "receipts", "ctx_meta")}
        entry.update(source="bench_run", wall_s=round(time.time() - t0, 2), finished_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()))
        with _IO:
            cur = load_preds(arm)
            prev = cur.get(c["id"])
            if prev:  # keep the history of earlier failed attempts for honest reliability accounting
                entry["receipts"] = (prev.get("receipts") or []) + entry["receipts"]
            cur[c["id"]] = entry
            _save(arm, cur)
        r = entry["receipt"]
        print(f"[{arm}] {c['id']} ok={entry['ok']} {r.get('total_s')}s cached={r.get('cached_tokens')}/{r.get('prompt_tokens')} attempts={len(entry['receipts'])}", flush=True)

    if arm == "A" and todo:  # first call alone so the 866K prefix is cached before the parallel wave
        warm = [c for c in todo if not load_preds("A").get(c["id"])][:1]
        if warm and not any((v.get("receipt") or {}).get("cached_tokens") for v in load_preds("A").values()):
            work(warm[0])
            todo = [c for c in todo if c["id"] != warm[0]["id"]]
    list(pool.map(work, todo))


def run_coverage(cases: list[dict]) -> None:
    cur = load_preds("coverage")
    for c in cases:
        if c["id"] not in cur:
            res = arms.run_arm_coverage(model_case(c))
            cur[c["id"]] = {k: res[k] for k in ("ok", "predictions", "receipt", "receipts", "ctx_meta")}
    _save("coverage", cur)


# --------------------------------------------------------------------------------------------
# BACKTRACE (A: whole cached compiler, D: 128K BM25 on symptom strings only; diff hidden)
# --------------------------------------------------------------------------------------------


def site_for_case(case: dict) -> tuple[oracle.MutationSite, str]:
    if case["id"] <= "M08" and case["id"].startswith("M"):
        s = next(x for x in oracle.list_safe_mutation_sites() if x.gate_mutant == case["id"])
        return s, s.default_new_op
    st = case["site"]
    return oracle.MutationSite(id=case["id"], rel=st["rel"], line=st["line"], c0=st["c0"], c1=st["c1"], kind=st["kind"], fn=st["fn"], old_op=st["old_op"],
                               default_new_op=st["new_op"], allowed_ops=[st["new_op"]], old_line="", subdir=st["rel"]), st["new_op"]


def bt_symptoms(case: dict) -> list[dict]:
    syms = [{"case_idx": c["case_idx"], "src": c["src"], "dst": c["dst"], "sql": c["sql"], "pretty": c["pretty"], "identify": c["identify"],
             "before": c["current_output"], "after": c["new_output"]} for c in case["candidates"] if c["changes"]]
    return syms[: backtrace.MAX_SYMPTOMS]


def bt_d_messages(syms: list[dict]) -> tuple[list[dict], dict]:
    """128K retrieval from the symptom strings alone (no diff, no function name)."""
    idx = arms.repo_index()
    query = " ".join(f"{s['src']} {s['dst']} {s['sql']} {s['before']} {s['after']}" for s in syms)
    out, used, n = [], 0, 0
    for ci in idx.bm25_chunks(query):
        rel, cs, ce, _, _ = idx.chunks[ci]
        lines = idx.lines[rel]
        block = f"# FILE: {rel} (lines {cs}-{ce}) [bm25]\n" + "\n".join(f"{i}: {lines[i - 1]}" for i in range(cs, ce + 1))
        if used + len(block) > arms.ARM_D_CHAR_BUDGET:
            break
        out.append(block)
        used += len(block) + 2
        n += 1
    meta = {"chars": used, "est_tokens": round(used * arms.TOKENS_PER_CHAR), "bm25_chunks": n}
    return [
        {"role": "system", "content": arms.SYSTEM_PROMPT},
        {"role": "user", "content": "RETRIEVED SQLGLOT EXCERPTS (capped at ~128K tokens: BM25 top chunks for the symptom strings only):\n\n" + "\n\n".join(out)},
        {"role": "user", "content": backtrace.backtrace_prompt(syms).replace("the sqlglot source shown above", "the sqlglot source excerpts shown above")},
    ], meta


def run_backtrace_one(case: dict, arm: str) -> dict:
    from .savant import SavantClient

    site, new_op = site_for_case(case)
    syms = bt_symptoms(case)
    t0 = time.perf_counter()
    if arm == "A":
        client = SavantClient(session_id=config.ARM_A_SESSION_ID)
        msgs, meta = backtrace.backtrace_messages(syms), {"corpus_files": 186}
        with _A_SEM:
            res = client.chat(msgs, backtrace.SCHEMA, label=f"BT_{arm}_{case['id']}", schema_name="backtrace")
    else:
        client = SavantClient()
        msgs, meta = bt_d_messages(syms)
        res = client.chat(msgs, backtrace.SCHEMA, label=f"BT_{arm}_{case['id']}", schema_name="backtrace")
    pred = res.json() if res.ok else None
    head = bench.head_src(site.rel)
    _, head_line, broken_line = oracle.swapped_source(site, new_op, head)
    verdict = backtrace.verify_patch(site, new_op, pred) if pred else {"status": "NO_PREDICTION"}
    return {
        "case_id": case["id"], "arm": arm, "ok": bool(pred), "n_symptoms": len(syms), "prediction": pred, "ctx_meta": meta,
        "truth": {"file": site.rel, "line": site.line, "function": site.fn, "broken_line": broken_line, "head_line": head_line},
        "verification": verdict, "receipt": res.receipt, "receipts": res.attempts,
        "elapsed_ms": round((time.perf_counter() - t0) * 1000.0, 1),
    }


def run_backtrace(cases: list[dict], ids: list[str]) -> None:
    p = bench.BENCH_DIR / "backtrace.json"
    cur = json.loads(p.read_text()) if p.exists() else {}
    by_id = {c["id"]: c for c in cases}
    jobs = [(cid, arm) for cid in ids for arm in ("A", "D") if not (cur.get(f"{cid}:{arm}") or {}).get("ok")]
    print(f"[BT] {len(jobs)} jobs", flush=True)

    def work(j):
        cid, arm = j
        r = run_backtrace_one(by_id[cid], arm)
        with _IO:
            cur2 = json.loads(p.read_text()) if p.exists() else {}
            prev = cur2.get(f"{cid}:{arm}")
            if prev:
                r["receipts"] = (prev.get("receipts") or []) + r["receipts"]
            cur2[f"{cid}:{arm}"] = r
            p.write_text(json.dumps(cur2, indent=1, ensure_ascii=False))
        v = r["verification"]
        print(f"[BT] {cid}:{arm} ok={r['ok']} status={v.get('status')} exact={v.get('localization', {}).get('exact_line')} restored={v.get('restored_all')} {r['receipt'].get('total_s')}s", flush=True)

    with ThreadPoolExecutor(3) as ex:
        list(ex.map(work, jobs))
