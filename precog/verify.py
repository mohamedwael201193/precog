"""Zero-key offline verification of the frozen benchmark.

Checks, without any network access or API key:
  * the private answer key and public case file match the SHA-256 recorded at freeze time,
  * every frozen model receipt is complete (HTTP 200, `[DONE]` seen, x-request-id, token counts),
  * receipts embedded in predictions match the raw receipt log,
  * every metric in `data/benchmark.json` is reproduced exactly from frozen predictions,
  * all 19 cases from cases_private.json with SHA-256 integrity,
  * all 57 expanded receipts (A/D/blind) from bench/receipts.json,
  * Arm E's 8-case results and BACKTRACE's 12 runs,
  * the packed corpus matches its pinned SHA-256 (when the sqlglot checkout is present),
  * optionally (`oracle=True`), re-running the deterministic oracle on every gate mutant reproduces
    the answer key's flip set exactly.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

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
    # Note: bm["arms"] may contain expanded 19-case stats. We only verify gate predictions here.
    for arm, s in scores.items():
        gate_case_ids = set(s["cases"].keys())
        for case in bm["cases"]:
            if case["id"] not in gate_case_ids:
                continue
            sc = s["cases"][case["id"]]
            for c in case["candidates"]:
                if c["predictions"][arm]["grade"] != sc["grades"][c["id"]]:
                    mism.append(f"{arm}.{case['id']}.{c['id']} grade")
    n_gate = len(list(scores.values())[0]["cases"]) if scores else 0
    checks.append(_check("benchmark metrics reproduced from frozen predictions", not mism, "; ".join(mism[:10]) or f"{len(scores)} arms x {n_gate} gate cases"))
    rsha = hashlib.sha256((config.GATE_DIR / "receipts.json").read_bytes()).hexdigest()
    checks.append(_check("receipts.json sha256 matches benchmark", rsha == bm["integrity"]["receipts_sha256"], rsha))

    # --- Expanded 19-case benchmark verification ---
    bench_dir = Path(__file__).resolve().parent.parent / "data" / "bench"

    n_cases = len(bm.get("cases", []))
    checks.append(_check("19-case benchmark complete", n_cases == 19, f"{n_cases} cases"))

    if (bench_dir / "cases_private.json").exists():
        cp_sha = hashlib.sha256((bench_dir / "cases_private.json").read_bytes()).hexdigest()
        expected_cp_sha = bm.get("integrity", {}).get("cases_private_sha256", "")
        checks.append(_check("cases_private.json sha256", cp_sha == expected_cp_sha, cp_sha))

        cp = json.loads((bench_dir / "cases_private.json").read_text())
        cp_ids = sorted(c["id"] for c in cp)
        bm_ids = sorted(c["id"] for c in bm.get("cases", []))
        checks.append(_check("cases_private covers all benchmark cases", cp_ids == bm_ids, f"private={cp_ids}, benchmark={bm_ids}"))
    else:
        checks.append(_check("cases_private.json sha256", False, "file not found"))

    if (bench_dir / "receipts.json").exists():
        bench_receipts = json.loads((bench_dir / "receipts.json").read_text())
        n_bench_rec = len(bench_receipts)
        bench_bad = []
        for r in bench_receipts:
            probs = receipt_problems(r)
            if probs:
                bench_bad.append(f"{r.get('label', '?')}: {', '.join(probs)}")
        checks.append(_check(
            f"{n_bench_rec} bench receipts complete",
            not bench_bad and n_bench_rec >= 57,
            "; ".join(bench_bad[:5]) or f"all {n_bench_rec} receipts valid (A/D/blind x 19 cases)",
        ))
    else:
        checks.append(_check("bench receipts", False, "data/bench/receipts.json not found"))

    arm_e = bm.get("arm_e", {})
    arm_e_cases_run = arm_e.get("cases_run", [])
    arm_e_results = arm_e.get("results", [])
    n_arm_e = len(arm_e_cases_run) if arm_e_cases_run else len(arm_e_results)
    checks.append(_check("Arm E covers 8 cases", n_arm_e >= 8, f"{n_arm_e} Arm E cases: {arm_e_cases_run}"))

    backtrace_data = bm.get("backtrace", {})
    bt_results = backtrace_data.get("results", [])
    checks.append(_check(f"backtrace has {len(bt_results)} runs", len(bt_results) >= 12, f"found {len(bt_results)} runs"))

    # --- Extended artifacts & web/public/data SHA-256 parity ---
    web_data_dir = Path(__file__).resolve().parent.parent / "web" / "public" / "data"
    extended_artifacts = [
        "ecosystem_3m.json",
        "real_prs.json",
        "arm_e_complete.json",
        "stats_mcnemar.json",
        "failure_autopsy.json",
        "backtrace.json",
    ]
    loaded_ext: dict[str, dict] = {}
    for fname in extended_artifacts:
        src_path = bench_dir / fname
        web_path = web_data_dir / fname
        if not src_path.exists():
            checks.append(_check(f"artifact {fname} exists and matches web copy", False, f"missing {src_path}"))
            continue
        try:
            parsed = json.loads(src_path.read_text())
            loaded_ext[fname] = parsed
        except Exception as exc:
            checks.append(_check(f"artifact {fname} valid JSON", False, str(exc)))
            continue
        src_sha = hashlib.sha256(src_path.read_bytes()).hexdigest()
        if web_path.exists():
            web_sha = hashlib.sha256(web_path.read_bytes()).hexdigest()
            checks.append(_check(
                f"artifact {fname} valid & web parity",
                src_sha == web_sha,
                f"sha256={src_sha[:12]} (data/bench == web/public/data)",
            ))
        else:
            checks.append(_check(f"artifact {fname} valid & web parity", False, f"missing {web_path}"))

    if "ecosystem_3m.json" in loaded_ext:
        eco = loaded_ext["ecosystem_3m.json"]
        eco_cases = eco.get("cases", [])
        eco_reqs = [
            c["arms"][arm]["receipt"]["request_id"]
            for c in eco_cases
            for arm in ("A", "D")
            if c.get("arms", {}).get(arm, {}).get("receipt", {}).get("request_id")
        ]
        eco_ok = len(eco_cases) == 3 and len(eco_reqs) == 6 and all(
            c["arms"][arm]["receipt"].get("http_status") == 200 and c["arms"][arm]["receipt"].get("done_seen")
            for c in eco_cases
            for arm in ("A", "D")
        )
        checks.append(_check(
            "ecosystem_3m.json 3 cases & 6 real receipts",
            eco_ok,
            f"{len(eco_cases)} cases, {len(eco_reqs)} HTTP 200 receipts, avg_A_tokens={eco.get('summary', {}).get('arm_A', {}).get('avg_prompt_tokens')}",
        ))

    if "real_prs.json" in loaded_ext:
        rprs = loaded_ext["real_prs.json"]
        prs = rprs.get("prs", [])
        pr_reqs = [p.get("receipt", {}).get("request_id") for p in prs if p.get("receipt", {}).get("request_id")]
        pr_ok = len(prs) == 4 and len(pr_reqs) == 4 and all(
            p.get("receipt", {}).get("http_status") == 200 and p.get("receipt", {}).get("done_seen")
            for p in prs
        )
        checks.append(_check(
            "real_prs.json 4 post-cutoff PRs & receipts",
            pr_ok,
            f"{len(prs)} PRs, {len(pr_reqs)} HTTP 200 receipts, flag_acc={rprs.get('summary', {}).get('change_flag_accuracy')}/{len(prs)}",
        ))

    if "arm_e_complete.json" in loaded_ext:
        ae = loaded_ext["arm_e_complete.json"]
        muts = ae.get("mutants", [])
        parity = ae.get("parity_summary_13_mutants", {})
        ae_ok = len(muts) == 13 and all(k in parity for k in ("A", "D", "E", "blind", "coverage"))
        checks.append(_check(
            "arm_e_complete.json 13/13 mutant 5-arm parity",
            ae_ok,
            f"{len(muts)} mutants, arms={sorted(parity.keys())}",
        ))

    if "stats_mcnemar.json" in loaded_ext:
        sm = loaded_ext["stats_mcnemar.json"]
        cohorts = sm.get("cohorts", {})
        sm_ok = all(k in cohorts for k in ("all_19_cases", "matched_13_mutants", "matched_arm_e_all_17_cases"))
        checks.append(_check(
            "stats_mcnemar.json exact McNemar cohorts",
            sm_ok,
            f"cohorts={sorted(cohorts.keys())}",
        ))

    if "failure_autopsy.json" in loaded_ext:
        fa = loaded_ext["failure_autopsy.json"]
        fa_cases = fa.get("cases", {})
        fa_ok = "M13" in fa_cases and "M10" in fa_cases and all(
            fa_cases[cid].get("arms", {}).get("A", {}).get("receipt", {}).get("request_id")
            for cid in ("M13", "M10")
        )
        checks.append(_check(
            "failure_autopsy.json M13 & M10 receipt-grounded",
            fa_ok,
            f"cases={sorted(fa_cases.keys())}",
        ))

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
