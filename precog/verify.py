"""Zero-key offline verification of the frozen benchmark.

Checks, without any network access or API key:
  * the private answer key and public case file match the SHA-256 recorded at freeze time,
  * every frozen model receipt is complete (HTTP 200, `[DONE]` seen, x-request-id, token counts),
  * receipts embedded in predictions match the raw receipt log,
  * every metric in `data/benchmark.json` is reproduced exactly from frozen predictions,
  * the packed corpus matches its pinned SHA-256 (when the sqlglot checkout is present),
  * optionally (`oracle=True`), re-running the deterministic oracle on every gate mutant reproduces
    the answer key's flip set exactly.
"""

from __future__ import annotations

import hashlib
import json

from . import config, corpus, export, oracle
from .savant import receipt_problems


def _check(name: str, ok: bool, detail: str = "") -> dict:
    return {"name": name, "ok": bool(ok), "detail": detail}


def _close(a, b) -> bool:
    if isinstance(a, float) or isinstance(b, float):
        return abs(float(a) - float(b)) < 1e-4
    return a == b


def verify(oracle_rerun: bool = False, mutants: list[str] | None = None) -> dict:
    checks: list[dict] = []
    freeze = json.loads((config.GATE_DIR / "freeze_meta.json").read_text())
    for name, key in (("gate_private.json", "gate_private_sha256"), ("gate_public.json", "gate_public_sha256")):
        sha = hashlib.sha256((config.GATE_DIR / name).read_bytes()).hexdigest()
        checks.append(_check(f"sha256 {name}", sha == freeze[key], sha))

    gate = export.load_gate()
    raw = {r["request_id"]: r for r in gate["receipts"]}
    n_rec = 0
    bad = []
    for arm in export.LLM_ARMS:
        for rec in export.arm_receipts(gate, arm):
            n_rec += 1
            probs = receipt_problems(rec)
            if probs:
                bad.append(f"{rec.get('label')}: {', '.join(probs)}")
            if arm in ("A", "D"):
                r = raw.get(rec.get("request_id"))
                if r is None or r.get("prompt_tokens") != rec.get("prompt_tokens") or r.get("total_s") != rec.get("total_s"):
                    bad.append(f"{rec.get('label')}: not found identically in receipts.json")
    checks.append(_check(f"{n_rec} frozen receipts complete and consistent", not bad, "; ".join(bad) or "all HTTP 200, [DONE] seen, request ids present"))

    bm = json.loads(config.BENCHMARK_PATH.read_text())
    scores = export.score_gate(gate)
    mism = []
    for arm, s in scores.items():
        exp = bm["arms"][arm]
        for part in ("overall", "deep"):
            for k, v in s["agg"][part].items():
                if not _close(v, exp[part][k]):
                    mism.append(f"{arm}.{part}.{k}: {v} != {exp[part][k]}")
        for k, v in s["agg"]["exact"].items():
            if not _close(v, exp["exact"][k]):
                mism.append(f"{arm}.exact.{k}")
        for case in bm["cases"]:
            sc = s["cases"][case["id"]]
            for c in case["candidates"]:
                if c["predictions"][arm]["grade"] != sc["grades"][c["id"]]:
                    mism.append(f"{arm}.{case['id']}.{c['id']} grade")
    checks.append(_check("benchmark metrics reproduced from frozen predictions", not mism, "; ".join(mism[:10]) or f"{len(scores)} arms x {len(bm['cases'])} cases"))
    rsha = hashlib.sha256((config.GATE_DIR / "receipts.json").read_bytes()).hexdigest()
    checks.append(_check("receipts.json sha256 matches benchmark", rsha == bm["integrity"]["receipts_sha256"], rsha))

    if config.sqlglot_available():
        p = corpus.pack()
        checks.append(_check("corpus sha256 pinned", p.sha256 == config.EXPECTED_CORPUS_SHA256 and p.files == config.EXPECTED_FILES, f"{p.files} files, {p.sha256}"))
        checks.append(_check("oracle behaviors", oracle.behaviors_count() == config.EXPECTED_BEHAVIORS, str(oracle.behaviors_count())))
        if oracle_rerun:
            by_mut = {s.gate_mutant: s for s in oracle.list_safe_mutation_sites() if s.gate_mutant}
            for m in gate["private"]["mutants"]:
                if mutants and m["id"] not in mutants:
                    continue
                res = oracle.run_oracle_for_swap(by_mut[m["id"]].id)
                truth = {c["case_idx"]: c for c in m["candidates"] if c["changes"]}
                in_cands = {k for k in res["flipped_idx"] if k in {c["case_idx"] for c in m["candidates"]}}
                outs_ok = all(res["_outs"][k]["out"] == truth[k]["new_output"] for k in truth)
                checks.append(_check(f"oracle re-run {m['id']}", in_cands == set(truth) and outs_ok, f"{res['n_flipped']} flips in {res['oracle_ms']:.0f} ms"))
    else:
        checks.append(_check("corpus sha256 pinned", True, "skipped: sqlglot checkout not present"))

    return {"ok": all(c["ok"] for c in checks), "checks": checks}
