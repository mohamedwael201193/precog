#!/usr/bin/env python3
"""Transform raw benchmark.json into the web schema expected by the Next.js frontend."""
import json
import os
import re
import sys
from collections import defaultdict

RAW = os.path.join(os.path.dirname(__file__), "..", "data", "benchmark.json")
OUT = os.path.join(os.path.dirname(__file__), "..", "web", "public", "data", "benchmark.json")
CASES_PRIVATE = os.path.join(os.path.dirname(__file__), "..", "data", "bench", "cases_private.json")

def main():
    with open(RAW) as f:
        raw = json.load(f)

    # Load real candidate data from cases_private.json
    private_lookup = {}
    with open(CASES_PRIVATE) as f:
        cases_private = json.load(f)
    for pc in cases_private:
        for cand in pc["candidates"]:
            private_lookup[(pc["id"], cand["id"])] = cand

    corpus_raw = raw["corpus"]
    oracle_raw = raw.get("oracle", {})
    arms_raw = raw.get("arms", {})
    cases_raw = raw.get("cases", [])
    receipts_raw = raw.get("receipts", [])
    file_ribbon = corpus_raw.get("file_ribbon", [])

    # --- Corpus ---
    total_chars = corpus_raw.get("chars", 0)
    total_tokens = corpus_raw.get("real_prompt_tokens", 865882)

    corpus = {
        "repo": corpus_raw.get("repo", "tobymao/sqlglot"),
        "license": "MIT",
        "commit": corpus_raw.get("commit", ""),
        "files": corpus_raw.get("files", 186),
        "chars": total_chars,
        "sha256": corpus_raw.get("sha256", ""),
        "oracle_cases": oracle_raw.get("behaviors", 18069),
        "oracle_runtime_s": oracle_raw.get("runtime_s_single_core", 4.9),
    }

    # --- Dialects ---
    dialect_stats = oracle_raw.get("dialect_stats", [])
    dialects = []
    for ds in dialect_stats:
        slug = ds.get("dialect", "unknown")
        if slug == "dialect":
            slug = "base"
        dialects.append({"slug": slug, "cases": ds.get("cases", 0)})

    # --- File ribbon groups ---
    group_map = {
        "sqlglot": {"id": "tokenizer_core.py", "label": "Tokenizer & Core", "color": "#1D4ED8"},
        "generators": {"id": "generators/", "label": "Generators", "color": "#2563EB"},
        "dialects": {"id": "dialects/", "label": "Dialects & Typing", "color": "#93C5FD"},
        "optimizer": {"id": "optimizer/", "label": "Optimizer", "color": "#3B82F6"},
        "expressions": {"id": "expressions/", "label": "AST Expressions", "color": "#60A5FA"},
    }

    # Aggregate by subdir
    subdir_agg = defaultdict(lambda: {"files": 0, "chars": 0})
    for entry in file_ribbon:
        sd = entry.get("subdir", "sqlglot")
        subdir_agg[sd]["files"] += 1
        subdir_agg[sd]["chars"] += entry.get("chars", 0)

    # Map subdirs
    group_data = {}
    for sd, agg in subdir_agg.items():
        ginfo = group_map.get(sd, {"id": f"{sd}/", "label": sd.title(), "color": "#A1A1AA"})
        gid = ginfo["id"]
        if gid not in group_data:
            group_data[gid] = {
                "id": gid,
                "label": ginfo["label"],
                "files": 0,
                "chars": 0,
                "share": 0,
                "start_deg": 0,
                "end_deg": 0,
                "color": ginfo["color"],
            }
        group_data[gid]["files"] += agg["files"]
        group_data[gid]["chars"] += agg["chars"]

    # Assign angular positions
    groups = list(group_data.values())
    running_deg = 0
    for g in groups:
        g["share"] = g["chars"] / max(1, total_chars)
        span = g["share"] * 360
        g["start_deg"] = running_deg
        g["end_deg"] = running_deg + span
        running_deg += span

    baseline_tokens = min(128000, total_tokens)
    ribbon = {
        "total_files": corpus["files"],
        "total_chars": total_chars,
        "prompt_tokens_full": total_tokens,
        "prompt_tokens_baseline": baseline_tokens,
        "baseline_share": baseline_tokens / max(1, total_tokens),
        "groups": groups,
    }

    # --- Receipt helper ---
    receipt_by_case_arm = {}
    for r in receipts_raw:
        key = (r.get("case_id"), r.get("arm"))
        receipt_by_case_arm[key] = r

    def make_receipt(r):
        if not r:
            return {
                "label": "", "request_id": "n/a", "http_status": 200,
                "prompt_tokens": 0, "cached_tokens": 0, "ttft_s": 0, "total_s": 0,
                "done_seen": True,
            }
        out = {
            "label": r.get("label", ""),
            "attempt": r.get("attempt"),
            "reasoning_effort": r.get("reasoning_effort"),
            "request_id": r.get("request_id", "n/a"),
            "http_status": r.get("http_status", 200),
            "prompt_tokens": r.get("prompt_tokens", 0),
            "cached_tokens": r.get("cached_tokens", 0),
            "completion_tokens": r.get("completion_tokens"),
            "reasoning_tokens": r.get("reasoning_tokens"),
            "ttfb_s": r.get("ttfb_s"),
            "ttft_s": r.get("ttft_s", 0),
            "total_s": r.get("total_s", 0),
            "done_seen": r.get("done_seen", True),
            "finish_reason": r.get("finish_reason"),
            "error": r.get("error"),
            "request_bytes": r.get("request_bytes"),
            "cost_usd": r.get("est_cost_usd"),
            "corpus_sha256": corpus["sha256"],
        }
        return {k: v for k, v in out.items() if v is not None}

    # --- Arm stats ---
    arm_e_cases_run = set(raw.get("arm_e", {}).get("cases_run", []))

    def build_arm_stats(arm_key):
        a = arms_raw.get(arm_key, {})
        overall = a.get("overall", {"tp":0,"fp":0,"fn":0,"tn":0,"n":0,"pos":0,"pred_pos":0,"precision":0,"recall":0,"f1":0,"mcc":0})
        deep = a.get("deep", overall.copy())

        # Collect receipts for this arm
        arm_receipts = [r for r in receipts_raw if r.get("arm") == arm_key]

        # For Arm E, also gather receipts from arm_e.results
        if arm_key == "E" and not arm_receipts:
            for er in raw.get("arm_e", {}).get("results", []):
                if er.get("receipt"):
                    arm_receipts.append(er["receipt"])

        # Exact SQL computation — for Arm E, only count the 8 cases it ran on
        exact_hits = 0
        exact_total = 0
        exact_non_exc_hits = 0
        exact_non_exc_total = 0
        deep_exact_hits = 0
        deep_exact_total = 0

        # Use pre-computed exact stats from arms.E if available
        if arm_key == "E" and a.get("exact"):
            ex = a["exact"]
            exact_hits = ex.get("hits", 0)
            exact_total = ex.get("total", 0)
            exact_non_exc_hits = ex.get("non_exception_hits", 0)
            exact_non_exc_total = ex.get("non_exception_total", 0)
            deep_exact_hits = deep.get("tp", 0)
            deep_exact_total = deep.get("pos", 0)
        else:
            for case in cases_raw:
                if arm_key == "E" and case["id"] not in arm_e_cases_run:
                    continue
                for cand in case.get("candidates", []):
                    truth = cand.get("truth", {})
                    pred = cand.get("predictions", {}).get(arm_key, {})
                    if pred.get("grade") == "?":
                        continue
                    if truth.get("changes"):
                        exact_total += 1
                        is_exception = truth.get("new_is_exception", False)
                        is_deep = truth.get("deep", False)

                        if not is_exception:
                            exact_non_exc_total += 1

                        if is_deep:
                            deep_exact_total += 1

                        if pred.get("new_output") == truth.get("new_output") and truth.get("new_output") is not None:
                            exact_hits += 1
                            if not is_exception:
                                exact_non_exc_hits += 1
                            if is_deep:
                                deep_exact_hits += 1

        # Cache stats
        total_prompt = sum(r.get("prompt_tokens", 0) for r in arm_receipts)
        total_cached = sum(r.get("cached_tokens", 0) for r in arm_receipts)
        # Warm = exclude first call
        warm_receipts = arm_receipts[1:] if len(arm_receipts) > 1 else arm_receipts
        warm_prompt = sum(r.get("prompt_tokens", 0) for r in warm_receipts)
        warm_cached = sum(r.get("cached_tokens", 0) for r in warm_receipts)

        latencies = [r.get("total_s", 0) for r in arm_receipts if r.get("total_s")]
        median_lat = sorted(latencies)[len(latencies)//2] if latencies else None
        prompt_tokens_list = [r.get("prompt_tokens", 0) for r in arm_receipts if r.get("prompt_tokens")]
        median_pt = sorted(prompt_tokens_list)[len(prompt_tokens_list)//2] if prompt_tokens_list else None

        # For Arm E, use pre-computed latency/cost stats if receipts are sparse
        if arm_key == "E" and median_lat is None:
            lc = raw.get("arm_e", {}).get("latency_cost", a.get("latency_cost", {}))
            if lc:
                median_lat = lc.get("total_s_median", 116.98)
                median_pt = int(lc.get("prompt_tokens_mean", 34465))

        return {
            "name": arm_key,
            "overall": overall,
            "deep": deep,
            "exact_hits": exact_hits,
            "exact_total": exact_total,
            "exact_rate": exact_hits / max(1, exact_total),
            "exact_non_exc_hits": exact_non_exc_hits,
            "exact_non_exc_total": exact_non_exc_total,
            "deep_exact_hits": deep_exact_hits,
            "deep_exact_total": deep_exact_total,
            "deep_exact_rate": deep_exact_hits / max(1, deep_exact_total),
            "median_latency_s": median_lat,
            "median_prompt_tokens": median_pt,
            "overall_cache_pct": total_cached / max(1, total_prompt),
            "warm_cache_pct": warm_cached / max(1, warm_prompt),
            "receipts": [make_receipt(r) for r in arm_receipts],
        }

    arms = {
        "A": build_arm_stats("A"),
        "D": build_arm_stats("D"),
        "E": build_arm_stats("E") if arms_raw.get("E", {}).get("overall") else None,
        "blind": build_arm_stats("blind"),
        "coverage": build_arm_stats("coverage"),
    }

    # --- Cases ---
    def build_case(c):
        case_id = c["id"]
        rel = c.get("rel", "")

        # Find file angle from ribbon
        angle_start = 0
        angle_end = 0
        file_chars = 0
        file_group = ""
        for entry in file_ribbon:
            if entry["path"] == rel:
                offset = entry["offset_start"]
                chars = entry["chars"]
                file_chars = chars
                # Map offset to angle
                share = offset / max(1, total_chars)
                span = chars / max(1, total_chars)
                angle_start = share * 360
                angle_end = angle_start + span * 360
                file_group = entry.get("subdir", "")
                break

        # Hops from causal_hops
        causal_hops = c.get("causal_hops") or {}
        hops = []
        seen = set()
        for _cand_id, hop_list in causal_hops.items():
            for h in hop_list:
                key = (h["file"], h["line"])
                if key not in seen:
                    seen.add(key)
                    label = f"{h['file'].split('/')[-1]}:{h['line']}"
                    is_dispatch = "getattr" in h.get("fn", "") or "generate" in h.get("fn", "")
                    hops.append({
                        "file": h["file"],
                        "line": h["line"],
                        "label": label,
                        "is_dispatch": is_dispatch,
                    })
            break  # Just use first candidate's hops as representative

        # Affected dialects from candidates (real dialect slugs, deduplicated, version params stripped)
        affected_dialects_list = []
        seen_dialects = set()
        for cand in c.get("candidates", []):
            truth = cand.get("truth", {})
            if truth.get("changes"):
                priv = private_lookup.get((case_id, cand["id"]))
                if priv:
                    for raw_d in (priv.get("src", ""), priv.get("dst", "")):
                        clean_d = re.sub(r",?\s*version=[^,\s]+", "", raw_d).strip().rstrip(",").strip()
                        if clean_d and clean_d.lower() not in seen_dialects:
                            seen_dialects.add(clean_d.lower())
                            affected_dialects_list.append(clean_d)
        affected_dialects = sorted(affected_dialects_list)

        # Build candidates
        candidates = []
        for cand in c.get("candidates", []):
            truth = cand.get("truth", {})
            preds = cand.get("predictions", {})
            pred_a = preds.get("A", {})
            pred_d = preds.get("D", {})

            oracle_output = truth.get("new_output")
            priv = private_lookup.get((case_id, cand["id"]), {})

            cand_data = {
                "id": cand["id"],
                "src": priv.get("src") or "",
                "dst": priv.get("dst") or "",
                "sql": priv.get("sql") or "",
                "head_output": priv.get("current_output") or "",
                "oracle_changed": truth.get("changes", False),
                "oracle_output": oracle_output,
                "oracle_is_exception": truth.get("new_is_exception", False),
                "is_deep": truth.get("deep", False),
                "is_coverage_decoy": priv.get("decoy_source") is not None and priv.get("decoy_source") != "flip",
                "decoy_source": priv.get("decoy_source"),
                "bm25_rank": priv.get("bm25_rank"),
                "lex": priv.get("lex"),
                "dial": priv.get("dial"),
                "test_name": priv.get("test") or "",
                "arm_a": {
                    "pred_changed": pred_a.get("changes", False),
                    "pred_output": pred_a.get("new_output"),
                    "exact_match": pred_a.get("grade") == "EXACT" or (
                        truth.get("changes") and
                        pred_a.get("new_output") is not None and
                        pred_a.get("new_output") == truth.get("new_output")
                    ),
                },
                "arm_d": {
                    "pred_changed": pred_d.get("changes", False),
                    "pred_output": pred_d.get("new_output"),
                    "exact_match": pred_d.get("grade") == "EXACT" or (
                        truth.get("changes") and
                        pred_d.get("new_output") is not None and
                        pred_d.get("new_output") == truth.get("new_output")
                    ),
                },
            }
            candidates.append(cand_data)

        # Per-mut summary
        def per_mut_summary(arm_key):
            arm_data = c.get("arms", {}).get(arm_key, {})
            return {
                "overall": arm_data.get("overall", {"tp":0,"fp":0,"fn":0,"tn":0,"n":0,"pos":0,"pred_pos":0,"precision":0,"recall":0,"f1":0,"mcc":0}),
                "deep": arm_data.get("deep", {"tp":0,"fp":0,"fn":0,"tn":0,"n":0,"pos":0,"pred_pos":0,"precision":0,"recall":0,"f1":0,"mcc":0}),
                "exact_hits": arm_data.get("exact_hits", 0) or 0,
                "exact_total": arm_data.get("exact_total", 0) or 0,
            }

        receipt_a = receipt_by_case_arm.get((case_id, "A"))
        receipt_d = receipt_by_case_arm.get((case_id, "D"))

        return {
            "id": case_id,
            "kind": "mutant" if c.get("kind") != "real_revert" else "real_revert",
            "source_tag": c.get("kind", "mutant"),
            "file": rel,
            "line": c.get("line", 0),
            "symbol": c.get("fn", ""),
            "cls_name": c.get("cls_name") or "",
            "mutation_kind": c.get("mutation_kind", "operator_swap"),
            "diff_removed": c.get("old_line", ""),
            "diff_added": c.get("new_line", ""),
            "diff": c.get("diff", ""),
            "file_angle": {
                "start_deg": angle_start,
                "end_deg": angle_end,
                "mid_deg": (angle_start + angle_end) / 2,
                "chars": file_chars,
                "group": file_group,
            },
            "hops": hops[:8],
            "affected_dialects": sorted(affected_dialects),
            "n_flips": c.get("n_flips", 0),
            "n_deep_flips": c.get("n_deep_flips", 0),
            "arm_a_summary": per_mut_summary("A"),
            "arm_d_summary": per_mut_summary("D"),
            "candidates": candidates,
            "receipt_a": make_receipt(receipt_a),
            "receipt_d": make_receipt(receipt_d),
        }

    cases = [build_case(c) for c in cases_raw]

    # --- Live catalog (all 13 mutants M01-M13, not reverts) ---
    live_catalog = []
    for c in [c for c in cases_raw if c.get("kind") != "real_revert"]:
        live_catalog.append({
            "id": c["id"],
            "file": c.get("rel", ""),
            "line": c.get("line", 0),
            "symbol": c.get("fn", ""),
            "swap_label": c.get("mutation_kind", ""),
            "old_line": c.get("old_line", ""),
            "new_line": c.get("new_line", ""),
        })

    # --- Freeze ---
    total_candidates = sum(c.get("n_candidates", len(c.get("candidates",[]))) for c in cases_raw)
    total_flips = sum(c.get("n_flips", 0) for c in cases_raw)
    total_deep_flips = sum(c.get("n_deep_flips", 0) for c in cases_raw)

    integrity = raw.get("integrity", {})
    freeze = {
        "gate_private_sha256": integrity.get("gate_private_sha256", ""),
        "gate_public_sha256": integrity.get("gate_public_sha256", ""),
        "cases_private_sha256": integrity.get("cases_private_sha256", ""),
        "corpus_sha256": integrity.get("corpus_sha256", corpus["sha256"]),
        "receipts_sha256": integrity.get("receipts_sha256", ""),
        "frozen_at": raw.get("generated_at", ""),
        "n_mutants": len(cases_raw),
        "total_candidates": total_candidates,
        "total_flips": total_flips,
        "total_deep_flips": total_deep_flips,
    }

    # --- Assemble output ---
    output = {
        "schema_version": "2.0",
        "dataset_label": "PRECOG v1.0 · sqlglot Full Compiler",
        "corpus": corpus,
        "freeze": freeze,
        "dialects": dialects,
        "ribbon": ribbon,
        "arms": arms,
        "cases": cases,
        "live_catalog": live_catalog,
        "backtrace": raw.get("backtrace", {}),
        "comparisons": raw.get("comparisons", {}),
        "honest_losses": raw.get("honest_losses", []),
        "arm_e": raw.get("arm_e", {}),
    }

    with open(OUT, "w") as f:
        json.dump(output, f, indent=None, separators=(",", ":"))

    print(f"Exported {len(cases)} cases, {len(dialects)} dialects to {OUT}")
    print(f"  Corpus: {corpus['files']} files, {total_tokens} tokens")
    print(f"  Arm A F1: {arms['A']['overall']['f1']:.4f}")
    print(f"  Arm D F1: {arms['D']['overall']['f1']:.4f}")
    print(f"  Warm cache: {arms['A']['warm_cache_pct']:.4f}")

if __name__ == "__main__":
    main()
