"""Live prediction on a curated operator-swap site: build a 24-candidate case, run a Savant arm and the
deterministic oracle in parallel, then grade every candidate.

Candidate selection is deterministic per (site, operator) and never looks at the live oracle result:
  1. up to 10 behaviors that flipped when the site was surveyed (default operator),
  2. behaviors that execute the site's line at HEAD (runtime coverage pool),
  3. same-test-method / same-test-class behaviors as top-up.
"""

from __future__ import annotations

import random
from concurrent.futures import ThreadPoolExecutor

from . import arms, config, oracle, scoring


def build_live_case(site_id: str, new_op: str | None = None, n: int = 24) -> tuple[dict, list[int]]:
    site = oracle.get_site(site_id)
    new_op = new_op or site.default_new_op
    src = (config.sqlglot_dir() / site.rel).read_text(encoding="utf-8")
    _, old_line, new_line = oracle.swapped_source(site, new_op, src)
    cases, base = oracle.load_cases(), oracle.load_base_outputs()
    rng = random.Random(f"precog-live-{site.id}-{new_op}")

    chosen: list[int] = []
    sigs: set = set()

    def take(pool: list[int], limit: int) -> None:
        pool = list(pool)
        rng.shuffle(pool)
        for k in pool:
            if len(chosen) >= limit:
                return
            c = cases[k]
            sig = (c["src"], c["dst"], c["sql"])
            if k in chosen or sig in sigs or not base[k]["ok"]:
                continue
            chosen.append(k)
            sigs.add(sig)

    take(site.surveyed_flip_idx, min(10, n))
    take(site.candidate_pool, n)
    if len(chosen) < n:
        tests = {cases[k]["test"] for k in chosen}
        take([k for k, c in enumerate(cases) if c["test"] in tests], n)
    if len(chosen) < n:
        classes = {cases[k]["test"].rsplit(".", 1)[0] for k in chosen} or {"tests.dialects.test_" + site.subdir}
        take([k for k, c in enumerate(cases) if c["test"].rsplit(".", 1)[0] in classes], n)
    if len(chosen) < n:
        take(list(range(len(cases))), n)
    rng.shuffle(chosen)

    cands = []
    for j, k in enumerate(chosen, 1):
        c = cases[k]
        cands.append(
            {
                "id": f"C{j:02d}",
                "src": c["src"],
                "dst": c["dst"],
                "sql": c["sql"],
                "current_output": base[k]["out"],
                "pretty": bool(c["pretty"]),
                "identify": bool(c["identify"]),
            }
        )
    case = {
        "id": f"LIVE-{site.id}",
        "rel": site.rel,
        "line": site.line,
        "fn": site.fn,
        "diff": oracle.unified_diff(site.rel, site.line, old_line, new_line),
        "candidates": cands,
    }
    return case, chosen


def grade_live(case: dict, case_idx: list[int], arm_res: dict, oracle_res: dict) -> dict:
    outs = oracle_res["_outs"]
    flipped = set(oracle_res["flipped_idx"])
    truth = []
    for c, k in zip(case["candidates"], case_idx):
        ch = k in flipped
        truth.append(
            {
                "id": c["id"],
                "changes": ch,
                "new_output": outs[k]["out"] if ch else None,
                "new_is_exception": bool(outs[k]["err"]) if ch else False,
                "deep": False,
            }
        )
    sc = scoring.score_case(truth, arm_res.get("predictions", []))
    pmap = {p.get("id"): p for p in arm_res.get("predictions", [])}
    in_cands = [k for k in case_idx if k in flipped]
    hops = oracle.causal_hops(case["rel"], case["line"], in_cands) if in_cands else {}
    rows = []
    for c, k, t in zip(case["candidates"], case_idx, truth):
        p = pmap.get(c["id"]) or {}
        rows.append(
            {
                **c,
                "case_idx": k,
                "test": oracle.load_cases()[k]["test"],
                "truth": {"changes": t["changes"], "new_output": t["new_output"], "is_exception": t["new_is_exception"]},
                "prediction": {"changes": bool(p.get("changes")), "new_output": p.get("new_output")},
                "grade": sc["grades"][c["id"]],
                "causal_hops": hops.get(k, []),
            }
        )
    return {
        "metrics": scoring.strip_private({k: v for k, v in sc.items() if k != "grades"}),
        "candidates": rows,
        "flips_total": len(flipped),
        "flips_in_candidates": len(in_cands),
        "flips_outside_candidates": len(flipped) - len(in_cands),
    }


def live_predict(site_id: str, new_op: str | None, arm: str, api_key: str | None = None, on_receipt=None) -> dict:
    if arm not in ("A", "D", "E", "blind"):
        raise ValueError("arm must be one of A, D, E, blind")
    case, case_idx = build_live_case(site_id, new_op)
    site = oracle.get_site(site_id)
    new_op = new_op or site.default_new_op
    with ThreadPoolExecutor(2) as ex:
        f_arm = ex.submit(arms.run_arm, arm, case, api_key, "low", on_receipt)
        f_orc = ex.submit(oracle.run_oracle_for_swap, site_id, new_op)
        orc = f_orc.result()
        arm_res = f_arm.result()
    graded = grade_live(case, case_idx, arm_res, orc)
    return {
        "site": site.public(),
        "new_op": new_op,
        "arm": arm,
        "case_id": case["id"],
        "diff": case["diff"],
        "ok": arm_res["ok"],
        "receipt": arm_res["receipt"],
        "ctx_meta": arm_res.get("ctx_meta", {}),
        "oracle": {k: orc[k] for k in ("n_flipped", "n_exceptions", "behaviors_checked", "oracle_ms", "elapsed_ms")},
        **graded,
    }
