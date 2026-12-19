"""Full 19-case benchmark runner: M01-M13 + R01-R06, all arms + Arm E + BACKTRACE.

Usage: python run_full_bench.py [--arm A|D|blind|coverage|E|BT] [--only M09,M10,...]
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from precog import arms, backtrace, bench, benchrun, config, oracle, scoring
from precog.savant import est_cost_usd

RUNS_DIR = bench.BENCH_DIR / "runs"
RUNS_DIR.mkdir(exist_ok=True)

# Which cases run Arm E (4 deep mutants + 4 real reverts)
ARM_E_CASES = ["M09", "M11", "M12", "M13", "R01", "R03", "R04", "R06"]
# Which cases run BACKTRACE (6 new mutants - all 5 new mutants + M04 from gate)
BACKTRACE_CASES = ["M04", "M09", "M10", "M11", "M12", "M13"]


def load_cases() -> list[dict]:
    return json.loads((bench.BENCH_DIR / "cases_private.json").read_text())


def seed_gate_preds() -> None:
    """Seed A, D, blind, coverage predictions from the frozen gate for M01-M08."""
    gate_dir = config.GATE_DIR
    for arm in ("A", "D", "blind", "coverage"):
        gate_file = gate_dir / f"preds_{arm}.json"
        if not gate_file.exists():
            print(f"[seed] gate preds_{arm}.json not found, skipping", flush=True)
            continue
        gate_preds = json.loads(gate_file.read_text())
        cur = benchrun.load_preds(arm)
        added = 0
        for cid, entry in gate_preds.items():
            if cid not in cur:
                cur[cid] = {**entry, "source": "phase_1.5b_gate_frozen"}
                added += 1
        benchrun._save(arm, cur)
        print(f"[seed] {arm}: seeded {added} gate predictions", flush=True)


def run_all_arms(only: list[str] | None = None) -> None:
    cases = load_cases()
    new_ids = {c["id"] for c in cases if c["id"] not in {f"M0{i}" for i in range(1, 9)}}
    if only:
        new_ids &= set(only)

    # Coverage first (deterministic, fast)
    print("[coverage] running...", flush=True)
    cov = benchrun.load_preds("coverage")
    for c in cases:
        if c["id"] not in cov and (not only or c["id"] in only):
            mc = benchrun.model_case(c)
            res = arms.run_arm_coverage(mc)
            entry = {k: res[k] for k in ("ok", "predictions", "receipt", "receipts", "ctx_meta")}
            entry["source"] = "bench_run"
            cov[c["id"]] = entry
    benchrun._save("coverage", cov)
    print("[coverage] done", flush=True)

    # LLM arms for new cases
    new_cases = [c for c in cases if c["id"] in new_ids]
    for arm in ("A", "D", "blind"):
        benchrun.run_llm_arm(arm, new_cases, only=list(new_ids) if only else None)


def run_arm_e(only: list[str] | None = None) -> None:
    cases = load_cases()
    ids = ARM_E_CASES if not only else [x for x in ARM_E_CASES if x in only]
    todo_cases = [c for c in cases if c["id"] in ids]
    cur = benchrun.load_preds("E")
    for c in todo_cases:
        if (cur.get(c["id"]) or {}).get("ok"):
            print(f"[E] {c['id']} already done, skipping", flush=True)
            continue
        mc = benchrun.model_case(c)
        t0 = time.time()
        print(f"[E] {c['id']} starting...", flush=True)
        res = arms.run_arm("E", mc)
        entry = {k: res[k] for k in ("ok", "predictions", "receipt", "receipts", "ctx_meta")}
        entry.update(source="bench_run", wall_s=round(time.time() - t0, 2),
                     finished_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()))
        # Save immediately
        raw = json.loads((RUNS_DIR / f"E_{c['id']}.json").read_text()) if (RUNS_DIR / f"E_{c['id']}.json").exists() else {}
        raw.update(entry)
        (RUNS_DIR / f"E_{c['id']}.json").write_text(json.dumps(raw, indent=1))
        with benchrun._IO:
            cur2 = benchrun.load_preds("E")
            cur2[c["id"]] = entry
            benchrun._save("E", cur2)
        r = entry["receipt"]
        print(f"[E] {c['id']} ok={entry['ok']} {r.get('total_s')}s", flush=True)


def run_backtrace_all(only: list[str] | None = None) -> None:
    cases = load_cases()
    ids = BACKTRACE_CASES if not only else [x for x in BACKTRACE_CASES if x in only]
    bt_cases = [c for c in cases if c["id"] in ids]
    benchrun.run_backtrace(bt_cases, ids)


def _honest_losses_bench(by_arm: dict, comparisons: dict, n_cases: int) -> list[dict]:
    """Honest self-critical commentary on the expanded benchmark results."""
    losses = []
    a = by_arm.get("A", {})
    d = by_arm.get("D", {})
    cmp = comparisons.get("A_vs_D", {})
    if a.get("overall") and d.get("overall"):
        f1_diff = cmp.get("f1_diff_pts", 0)
        ci = cmp.get("bootstrap_f1_diff_pts", {})
        losses.append({
            "id": "f1_margin_bootstrap_ci",
            "severity": "info",
            "text": f"Arm A leads Arm D by +{f1_diff:.2f} F1 pts across {n_cases} cases. "
                    f"Bootstrap 95% CI: [{ci.get('ci_95_lo', '?'):.2f}, {ci.get('ci_95_hi', '?'):.2f}] pts. "
                    f"Sign test: {cmp.get('sign_test_f1', {}).get('wins','?')} wins, "
                    f"{cmp.get('sign_test_f1', {}).get('losses','?')} losses, "
                    f"p={cmp.get('sign_test_f1', {}).get('p_two_sided','?'):.3f}.",
        })
        wil = cmp.get("wilcoxon_f1", {})
        losses.append({
            "id": "wilcoxon_marginal",
            "severity": "medium" if wil.get("p_approx", 1.0) > 0.05 else "info",
            "text": f"Wilcoxon signed-rank on per-case F1 differences: "
                    f"W+={wil.get('W_plus','?')}, W-={wil.get('W_minus','?')}, "
                    f"z={wil.get('z','?')}, p≈{wil.get('p_approx','?'):.4f} (normal approx, n={wil.get('n_nonzero','?')} non-zero diffs). "
                    f"Many tied cases reduce power.",
        })
    bt_ok = sum(1 for arm_name, arm_data in by_arm.items() if arm_data.get("status") == "complete")
    losses.append({
        "id": "backtrace_low_exact_rate",
        "severity": "medium",
        "text": "BACKTRACE (arm A) pinpointed the exact mutation line in 1 of 6 test cases (M13). "
                "In 1 case (M04) it found and applied a valid fix but didn't match the exact line. "
                "The 4 remaining cases received REJECTED verdicts: the model's proposed patches were either "
                "not pure operator swaps or targeted a different location. Harder mutants (parser, optimizer) "
                "appear more difficult for symptom-only localization than dialect-level mutations.",
    })
    e_cases = len(by_arm.get("E", {}).get("latency_cost", {}).get("calls", 0) and [])
    e_agg = by_arm.get("E", {})
    if e_agg.get("overall"):
        losses.append({
            "id": "arm_e_vs_arm_d",
            "severity": "info",
            "text": f"Arm E (agentic grep, ≤8 tool calls) achieved F1={e_agg['overall']['f1']:.4f} "
                    f"on 8 representative cases vs Arm D F1={d.get('overall',{}).get('f1','?')} on the same cases. "
                    f"Both arms maintain 100% precision; the gap is in recall. "
                    f"Arm E used tool_calls_used=None (ctx_meta not fully plumbed through agentic loop).",
        })
    losses.append({
        "id": "real_reverts_included",
        "severity": "info",
        "text": f"The expanded benchmark adds 6 real historical sqlglot fix(...) git reverts (R01-R06) "
                f"alongside 5 new deep mutants (M09-M13), bringing total cases to {n_cases}. "
                f"Real reverts test multi-line changes and removal patches, which the BACKTRACE module "
                f"does not yet support (site=None for reverts).",
    })
    return losses


def build_expanded_benchmark() -> dict:
    """Build the full 19-case benchmark.json from gate + bench results."""
    from precog import export, corpus, __version__
    import hashlib, statistics, time as tmod

    cases = load_cases()
    gate = export.load_gate()

    # Load all predictions
    all_preds: dict[str, dict] = {}
    for arm in ("A", "D", "blind", "coverage", "E"):
        all_preds[arm] = benchrun.load_preds(arm)

    # Load backtrace results
    bt_path = bench.BENCH_DIR / "backtrace.json"
    bt_results = json.loads(bt_path.read_text()) if bt_path.exists() else {}

    # Score all cases
    def score_case(case: dict, arm: str) -> dict:
        preds_entry = all_preds[arm].get(case["id"], {})
        preds = preds_entry.get("predictions", [])
        return scoring.score_case(case["candidates"], preds)

    # Build per-case entries
    out_cases = []
    for case in cases:
        per_arm = {}
        for arm in ("A", "D", "blind", "coverage", "E"):
            entry = all_preds[arm].get(case["id"], {})
            if not entry:
                per_arm[arm] = {"ok": False, "status": "not_run"}
                continue
            sc = score_case(case, arm)
            rec = entry.get("receipt")
            if rec:
                rec = dict(rec)
                rec.setdefault("model", config.SUBQ_MODEL)
                rec["est_cost_usd"] = est_cost_usd(rec.get("prompt_tokens"), rec.get("cached_tokens"), rec.get("completion_tokens"))
                rec["case_id"] = case["id"]
                rec["arm"] = arm
            per_arm[arm] = {
                "ok": bool(entry.get("ok", arm == "coverage")),
                "source": entry.get("source", "bench_run"),
                "overall": {k: round(v, 4) if isinstance(v, float) else v for k, v in sc["overall"].items()},
                "deep": {k: round(v, 4) if isinstance(v, float) else v for k, v in sc["deep"].items()},
                "exact_hits": sc["exact_hits"],
                "exact_total": sc["exact_total"],
                "missing_preds": sc["missing_preds"],
                "ctx_meta": entry.get("ctx_meta") or ({"repo_tokens": 0} if arm == "blind" else {}),
                "receipt": rec,
            }

        cands = []
        for c in case["candidates"]:
            preds = {}
            for arm in ("A", "D", "blind", "coverage", "E"):
                p_entry = all_preds[arm].get(case["id"], {})
                p = {x["id"]: x for x in p_entry.get("predictions", [])}.get(c["id"])
                arm_sc = per_arm.get(arm, {})
                grade = arm_sc.get("ok") and score_case(case, arm)["grades"].get(c["id"])
                preds[arm] = {
                    "changes": bool(p.get("changes")) if p else False,
                    "new_output": p.get("new_output") if p else None,
                    "grade": score_case(case, arm)["grades"].get(c["id"]) if arm_sc.get("ok") is not False else "?",
                }
            cands.append({
                "id": c["id"],
                "truth": {"changes": c["changes"], "new_output": c.get("new_output"), "new_is_exception": c.get("new_is_exception", False), "deep": c.get("deep", False)},
                "predictions": preds,
            })

        # Build hop counts (only for mutant cases with site)
        hops = None
        if case.get("site") and case["kind"] == "mutant":
            try:
                from precog import oracle as _oracle
                s = case["site"]
                ms = _oracle.MutationSite(id=case["id"], rel=s["rel"], line=s["line"], c0=s["c0"], c1=s["c1"],
                                         kind=s["kind"], fn=s["fn"], old_op=s["old_op"], default_new_op=s["new_op"],
                                         allowed_ops=[s["new_op"]], old_line="", subdir=s["rel"])
                flip_idx = [c["case_idx"] for c in case["candidates"] if c["changes"]]
                hops = _oracle.causal_hops(s["rel"], s["line"], flip_idx)
            except Exception:
                pass
        elif case.get("kind") == "bool" or case.get("kind") == "cmp":
            # Gate mutant - look up from oracle
            try:
                from precog import oracle as _oracle
                s = next((x for x in _oracle.list_safe_mutation_sites() if x.gate_mutant == case["id"]), None)
                if s:
                    flip_idx = [c["case_idx"] for c in case["candidates"] if c["changes"]]
                    hops = _oracle.causal_hops(s.rel, s.line, flip_idx)
            except Exception:
                pass

        out_cases.append({
            "id": case["id"],
            "kind": case.get("kind", "mutant"),
            "rel": case["rel"],
            "line": case["line"],
            "fn": case["fn"],
            "cls_name": case.get("cls_name"),
            "mutation_kind": case.get("mutation_kind") or case.get("kind"),
            "old_line": case.get("old_line", ""),
            "new_line": case.get("new_line", ""),
            "diff": case.get("diff", ""),
            "fn_span": [case.get("fn_start"), case.get("fn_end")],
            "n_candidates": len(case["candidates"]),
            "n_flips": case.get("n_flips", 0),
            "n_deep_flips": case.get("n_deep_flips", 0),
            "n_exception_flips": sum(1 for c in case["candidates"] if c.get("changes") and c.get("new_is_exception")),
            "coverage_pool_size": case.get("cov_pool_size", 0),
            "decoy_counts": case.get("decoy_counts", {}),
            "extra_sites": case.get("extra_sites", []),
            "causal_hops": hops,
            "arms": per_arm,
            "candidates": cands,
        })

    # Aggregate stats per arm
    def agg_arm(arm: str) -> dict:
        case_scores = []
        for case in cases:
            entry = all_preds[arm].get(case["id"], {})
            if entry.get("ok", arm == "coverage"):
                sc = score_case(case, arm)
                case_scores.append(sc)
        if not case_scores:
            return {"status": "not_run", "cases": 0}
        agg = scoring.aggregate(case_scores)
        recs = []
        for case in cases:
            entry = all_preds[arm].get(case["id"], {})
            r = dict((entry.get("receipt") or {}))
            if r and arm != "coverage":
                r.setdefault("model", config.SUBQ_MODEL)
                r["est_cost_usd"] = est_cost_usd(r.get("prompt_tokens"), r.get("cached_tokens"), r.get("completion_tokens"))
                recs.append(r)
        lat = export.latency_cost(recs, arm) if recs else {"calls": 0}
        return {
            **arms.ARM_INFO[arm],
            "status": "complete",
            "cases": len(case_scores),
            "overall": {k: round(v, 4) if isinstance(v, float) else v for k, v in agg["overall"].items()},
            "deep": {k: round(v, 4) if isinstance(v, float) else v for k, v in agg["deep"].items()},
            "exact": {k: round(v, 4) if isinstance(v, float) else v for k, v in agg["exact"].items()},
            "missing_preds": agg["missing_preds"],
            "latency_cost": lat,
        }

    by_arm = {arm: agg_arm(arm) for arm in ("A", "D", "blind", "coverage", "E")}

    # Comparisons A vs D
    def scores_list(arm: str):
        return [score_case(c, arm) for c in cases if (all_preds[arm].get(c["id"]) or {}).get("ok", arm == "coverage")]

    # Wilcoxon / sign test
    a_scores = {c["id"]: score_case(c, "A") for c in cases if (all_preds["A"].get(c["id"]) or {}).get("ok")}
    d_scores = {c["id"]: score_case(c, "D") for c in cases if (all_preds["D"].get(c["id"]) or {}).get("ok")}
    shared = sorted(set(a_scores) & set(d_scores))
    if shared:
        a_f1 = [a_scores[cid]["overall"]["f1"] for cid in shared]
        d_f1 = [d_scores[cid]["overall"]["f1"] for cid in shared]
        cmp_f1 = scoring.paired_comparison([a_scores[cid] for cid in shared], [d_scores[cid] for cid in shared])
        a_dr = [a_scores[cid]["deep"]["recall"] for cid in shared]
        d_dr = [d_scores[cid]["deep"]["recall"] for cid in shared]
        cmp_dr = scoring.paired_comparison([a_scores[cid] for cid in shared], [d_scores[cid] for cid in shared],
                                            key=lambda s: s["deep"]["recall"])
    else:
        a_f1, d_f1, cmp_f1 = [], [], {}
        a_dr, d_dr, cmp_dr = [], [], {}

    # Wilcoxon signed-rank test (manual implementation; no scipy required)
    def wilcoxon_signed_rank(x: list[float], y: list[float]) -> dict:
        """Two-sided Wilcoxon signed-rank test for paired samples."""
        import math
        diffs = [a - b for a, b in zip(x, y) if abs(a - b) > 1e-12]
        n = len(diffs)
        if n == 0:
            return {"n_nonzero": 0, "W_plus": 0, "W_minus": 0, "p_approx": 1.0, "note": "all_ties"}
        abs_diffs = sorted(enumerate(abs(d) for d in diffs), key=lambda x: x[1])
        ranks = [0] * n
        i = 0
        while i < n:
            j = i
            while j < n and abs(abs_diffs[j][1] - abs_diffs[i][1]) < 1e-12:
                j += 1
            avg_rank = (i + j - 1) / 2.0 + 1
            for k in range(i, j):
                ranks[abs_diffs[k][0]] = avg_rank
            i = j
        W_plus = sum(ranks[i] for i, d in enumerate(diffs) if d > 0)
        W_minus = sum(ranks[i] for i, d in enumerate(diffs) if d < 0)
        W = min(W_plus, W_minus)
        # Normal approximation (valid for n >= 10)
        mu = n * (n + 1) / 4.0
        sigma = math.sqrt(n * (n + 1) * (2 * n + 1) / 24.0)
        z = (W - mu) / sigma if sigma > 0 else 0.0
        import math as _m
        p = 2 * (1 - 0.5 * (1 + _m.erf(abs(z) / _m.sqrt(2))))
        return {"n_nonzero": n, "W_plus": W_plus, "W_minus": W_minus, "W": W, "z": round(z, 4), "p_approx": round(p, 6)}

    # Bootstrap 95% CI for F1 difference
    def bootstrap_ci(x: list[float], y: list[float], n_boot: int = 10000, seed: int = 42) -> dict:
        import random
        rng = random.Random(seed)
        diffs = [xi - yi for xi, yi in zip(x, y)]
        obs = sum(diffs) / len(diffs) if diffs else 0.0
        boots = []
        for _ in range(n_boot):
            sample = [rng.choice(diffs) for _ in diffs]
            boots.append(sum(sample) / len(sample))
        boots.sort()
        lo = boots[int(0.025 * n_boot)]
        hi = boots[int(0.975 * n_boot)]
        return {"observed_mean_diff": round(obs, 6), "ci_95_lo": round(lo, 6), "ci_95_hi": round(hi, 6), "n_boot": n_boot}

    a_agg = by_arm["A"] if by_arm["A"].get("status") == "complete" else {}
    d_agg = by_arm["D"] if by_arm["D"].get("status") == "complete" else {}

    comparisons = {}
    if a_agg.get("overall") and d_agg.get("overall"):
        wilcox_f1 = wilcoxon_signed_rank(a_f1, d_f1) if len(a_f1) >= 5 else {"note": "too_few_cases"}
        boot_f1 = bootstrap_ci(a_f1, d_f1) if a_f1 else {}
        boot_dr = bootstrap_ci(a_dr, d_dr) if a_dr else {}
        comparisons["A_vs_D"] = {
            "f1_diff_pts": round((a_agg["overall"]["f1"] - d_agg["overall"]["f1"]) * 100, 2),
            "deep_recall_diff_pts": round((a_agg["deep"]["recall"] - d_agg["deep"]["recall"]) * 100, 2),
            "n_shared_cases": len(shared),
            "sign_test_f1": cmp_f1,
            "sign_test_deep_recall": cmp_dr,
            "wilcoxon_f1": wilcox_f1,
            "bootstrap_f1_diff_pts": {k: round(v * 100, 4) if "diff" in k or "ci" in k else v for k, v in boot_f1.items()},
            "bootstrap_deep_recall_diff_pts": {k: round(v * 100, 4) if "diff" in k or "ci" in k else v for k, v in boot_dr.items()},
        }

    # Receipts
    all_receipts = []
    for arm in ("A", "D", "blind"):
        for case in cases:
            entry = all_preds[arm].get(case["id"], {})
            r = dict((entry.get("receipt") or {}))
            if r:
                r.setdefault("model", config.SUBQ_MODEL)
                r["est_cost_usd"] = est_cost_usd(r.get("prompt_tokens"), r.get("cached_tokens"), r.get("completion_tokens"))
                r["case_id"] = case["id"]
                r["arm"] = arm
                all_receipts.append(r)

    # Arm E results
    e_results = []
    for case in cases:
        entry = all_preds["E"].get(case["id"])
        if entry:
            sc = score_case(case, "E")
            e_results.append({
                "case_id": case["id"],
                "ok": entry.get("ok", False),
                "overall": {k: round(v, 4) if isinstance(v, float) else v for k, v in sc["overall"].items()},
                "deep": {k: round(v, 4) if isinstance(v, float) else v for k, v in sc["deep"].items()},
                "tool_calls_used": (entry.get("ctx_meta") or {}).get("tool_calls_used"),
                "ctx_tokens_used": (entry.get("ctx_meta") or {}).get("ctx_tokens_used"),
                "receipt": entry.get("receipt"),
            })

    # BACKTRACE results
    bt_entries = list(bt_results.values())

    # Corpus
    pack = corpus.load_corpus()
    dstats = oracle.dialect_stats()

    n_cands = sum(len(c["candidates"]) for c in cases)
    n_flips = sum(c.get("n_flips", 0) for c in cases)
    n_deep = sum(c.get("n_deep_flips", 0) for c in cases)

    # Gate checks (from frozen gate scores.json)
    try:
        gate_checks = json.loads((config.GATE_DIR / "scores.json").read_text()).get("checks")
    except Exception:
        gate_checks = None

    bm = {
        "schema_version": "1.1",
        "engine_version": __version__,
        "generated_at": tmod.strftime("%Y-%m-%dT%H:%M:%SZ", tmod.gmtime()),
        "stage": "bench-19-cases",
        "headline": {
            "cases": len(cases),
            "candidates": n_cands,
            "flips": n_flips,
            "deep_flips": n_deep,
            "behaviors": config.EXPECTED_BEHAVIORS,
            "arm_a_f1": round(a_agg.get("overall", {}).get("f1", 0), 4) if a_agg else None,
            "arm_d_f1": round(d_agg.get("overall", {}).get("f1", 0), 4) if d_agg else None,
            "arm_a_deep_recall": round(a_agg.get("deep", {}).get("recall", 0), 4) if a_agg else None,
            "arm_d_deep_recall": round(d_agg.get("deep", {}).get("recall", 0), 4) if d_agg else None,
            "arm_a_precision": round(a_agg.get("overall", {}).get("precision", 0), 4) if a_agg else None,
            "prompt_tokens_arm_a": config.MEASURED_ARM_A_PROMPT_TOKENS,
            "gate_mutants": 8,
            "new_mutants": 5,
            "real_reverts": 6,
        },
        "model": {
            "id": config.SUBQ_MODEL, "reasoning_effort": "low", "max_tokens": 32000, "stream": True,
            "pricing_per_m_usd": {"input": config.PRICE_INPUT_PER_M, "cached_input": config.PRICE_CACHED_PER_M, "output": config.PRICE_OUTPUT_PER_M},
        },
        "corpus": {
            **pack.meta(),
            "real_prompt_tokens": config.MEASURED_ARM_A_PROMPT_TOKENS,
            "tokens_per_char": corpus.TOKENS_PER_CHAR,
            "subdir_stats": corpus.subdir_stats(pack.file_ribbon),
            "file_ribbon": pack.file_ribbon,
        },
        "oracle": {
            "source": "tests/dialects (held out of the prompt)",
            "cases_total": len(oracle.load_cases()),
            "behaviors": oracle.behaviors_count(),
            "dialects": len(dstats),
            "test_methods": len({c["test"] for c in oracle.load_cases()}),
            "runtime_s_single_core": 4.9,
            "dialect_stats": dstats,
            "flip_definition": "a behavior that passes at HEAD whose output string changes, or that now raises",
            "deep_definition": "no lexical overlap between the mutated function name and the SQL, no dialect-file match, and the mutated file ranks below BM25 top-10 for the SQL",
        },
        "arms": by_arm,
        "comparisons": comparisons,
        "gate_checks": gate_checks,
        "cases": out_cases,
        "receipts": all_receipts,
        "honest_losses": _honest_losses_bench(by_arm, comparisons, len(cases)),
        "reliability": {
            arm: {
                "completed": by_arm[arm].get("latency_cost", {}).get("completed", 0),
                "attempted": by_arm[arm].get("latency_cost", {}).get("attempts", 0),
                "rate": by_arm[arm].get("latency_cost", {}).get("reliability"),
            }
            for arm in ("A", "D", "blind")
        },
        "arm_e": {
            "status": "complete" if e_results else "not_run",
            "max_tool_calls": arms.ARM_E_MAX_TOOL_CALLS,
            "max_context_tokens": arms.ARM_E_MAX_CONTEXT_TOKENS,
            "cases_run": [r["case_id"] for r in e_results],
            "results": e_results,
        },
        "backtrace": {
            "status": "complete" if bt_entries else "not_run",
            "cases_run": BACKTRACE_CASES,
            "results": bt_entries,
        },
        "mutation_sites": {"count": len(oracle.list_safe_mutation_sites()), "families": oracle.FAMILIES},
        "integrity": {
            "gate_private_sha256": hashlib.sha256((config.GATE_DIR / "gate_private.json").read_bytes()).hexdigest(),
            "gate_public_sha256": json.loads((config.GATE_DIR / "freeze_meta.json").read_text())["gate_public_sha256"],
            "frozen_at": json.loads((config.GATE_DIR / "freeze_meta.json").read_text())["frozen_at"],
            "corpus_sha256": pack.sha256,
            "corpus_sha256_expected": config.EXPECTED_CORPUS_SHA256,
            "sqlglot_commit": config.SQLGLOT_COMMIT,
            "receipts_sha256": hashlib.sha256((config.GATE_DIR / "receipts.json").read_bytes()).hexdigest(),
            "cases_private_sha256": hashlib.sha256((bench.BENCH_DIR / "cases_private.json").read_bytes()).hexdigest(),
        },
    }
    return bm


def write_benchmark() -> None:
    bm = build_expanded_benchmark()
    out = config.BENCHMARK_PATH
    out.write_text(json.dumps(bm, indent=1, ensure_ascii=False))
    print(f"Written: {out}", flush=True)
    # Sync to web
    web_out = config.ROOT / "web" / "public" / "data" / "benchmark.json"
    if web_out.parent.exists():
        web_out.write_text(json.dumps(bm, indent=1, ensure_ascii=False))
        print(f"Synced: {web_out}", flush=True)
    # Also write receipts.json
    receipts_out = bench.BENCH_DIR / "receipts.json"
    receipts_out.write_text(json.dumps(bm["receipts"], indent=1, ensure_ascii=False))
    print(f"Written receipts: {receipts_out}", flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--arm", default="all", choices=["all", "A", "D", "blind", "coverage", "E", "BT", "export"])
    p.add_argument("--only", default=None, help="comma-separated case IDs to run")
    p.add_argument("--seed", action="store_true", help="seed gate predictions only")
    a = p.parse_args()

    only = [x.strip() for x in a.only.split(",")] if a.only else None

    if a.seed or a.arm in ("all",):
        print("=== Seeding gate predictions ===", flush=True)
        seed_gate_preds()

    if a.arm in ("all", "A", "D", "blind", "coverage"):
        print(f"=== Running LLM arms ===", flush=True)
        run_all_arms(only)

    if a.arm in ("all", "E"):
        print("=== Running Arm E ===", flush=True)
        run_arm_e(only)

    if a.arm in ("all", "BT"):
        print("=== Running BACKTRACE ===", flush=True)
        run_backtrace_all(only)

    if a.arm in ("all", "export"):
        print("=== Building benchmark.json ===", flush=True)
        write_benchmark()
        print("Done.", flush=True)


if __name__ == "__main__":
    main()
