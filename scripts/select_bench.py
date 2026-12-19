"""Deterministically select + build the 14 new benchmark cases (8 DEEP mutants M09..M16, 6 real reverts R01..R06).

Selection never consults a model. Order inside each bucket is sha256(site key); a candidate is accepted only if it
meets the pre-registered rules in precog/bench.py (MUTANT_RULES / REVERT_RULES) once its 24 candidates are built.

usage: python scripts/select_bench.py <survey_mutants.json> <survey_reverts.json> <sqlglot_history_clone>
"""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from precog import bench, config, oracle  # noqa: E402

QUOTAS = [("sqlglot/parser.py", 2), ("sqlglot/generator.py", 1), ("sqlglot/optimizer/", 2),
          ("sqlglot/expressions/", 1), ("sqlglot/tokenizer_core.py", 1), ("sqlglot/dialects/", 1)]


def h(s):
    return hashlib.sha256(s.encode()).hexdigest()


def main():
    sm, sr, hist = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    out = bench.BENCH_DIR
    (out / "patches").mkdir(exist_ok=True)
    gate = json.loads((config.GATE_DIR / "gate_private.json").read_text())["mutants"]
    gate_fn = {(m["rel"], m["fn"]) for m in gate}
    survey = [r for r in json.loads(sm.read_text()) if "err" not in r and bench.MUTANT_RULES["flips_min"] <= len(r["flipped"]) <= bench.MUTANT_RULES["flips_max"]]
    new, used_fn, log = [], set(gate_fn), []
    n = 9
    prior = []
    if len(sys.argv) > 4:  # pass 2: keep pass-1 cases, only fill unmet buckets from the extended survey
        prior = json.loads(Path(sys.argv[4]).read_text())
        survey += [r for r in json.loads(Path(sys.argv[5]).read_text()) if "err" not in r and bench.MUTANT_RULES["flips_min"] <= len(r["flipped"]) <= bench.MUTANT_RULES["flips_max"]]
        new = [c for c in prior if c["kind"] == "mutant"]
        used_fn |= {(c["rel"], c["fn"]) for c in new}
        n = 9 + len(new)
    for prefix, quota in QUOTAS:
        quota -= sum(1 for c in new if c["rel"] == prefix or (prefix.endswith("/") and c["rel"].startswith(prefix)))
        if quota <= 0:
            continue
        elig = sorted([r for r in survey if r["rel"] == prefix or (prefix.endswith("/") and r["rel"].startswith(prefix))], key=lambda r: h(f"{r['rel']}:{r['line']}"))
        got = 0
        for r in elig:
            if got >= quota:
                break
            if (r["rel"], r["fn"]) in used_fn:
                continue
            cid = f"M{n:02d}"
            site = oracle.MutationSite(id=cid, rel=r["rel"], line=r["line"], c0=r["c0"], c1=r["c1"], kind=r["kind"], fn=r["fn"], old_op=r["old_op"],
                                       default_new_op=r["new_op"], allowed_ops=[r["new_op"]], old_line=r["old_line"], subdir=r["rel"])
            new_src, old_line, new_line = oracle.swapped_source(site, r["new_op"], bench.head_src(r["rel"]))
            case = bench.finish_case(cid, "mutant", {r["rel"]: new_src}, {
                "mutation_kind": r["kind"], "old_line": old_line.strip() and old_line, "new_line": new_line,
                "site": {k: r[k] for k in ("rel", "line", "c0", "c1", "kind", "fn", "old_op", "new_op")}, "n_cand_source": "built"})
            ok = (case["n_deep_flips"] >= bench.MUTANT_RULES["deep_flips_min"]
                  and case["n_deep_flips"] >= bench.MUTANT_RULES["deep_fraction_min"] * case["n_flips"]
                  and case["decoy_counts"].get("random", 0) == 0 and len(case["candidates"]) == 24
                  and bench.MUTANT_RULES["flips_min"] <= case["n_flips"] <= bench.MUTANT_RULES["flips_max"])
            log.append({"id": cid, "rel": r["rel"], "line": r["line"], "fn": r["fn"], "accepted": ok, "n_flips": case["n_flips"], "n_deep": case["n_deep_flips"], "decoys": case["decoy_counts"]})
            print(log[-1], file=sys.stderr)
            if ok:
                new.append(case)
                used_fn.add((r["rel"], r["fn"]))
                got += 1
                n += 1
    reverts_done = [c for c in prior if c["kind"] == "real_revert"]
    if reverts_done:
        new += reverts_done
        (out / "cases_new.json").write_text(json.dumps(new, indent=1, ensure_ascii=False))
        (out / "selection_log_pass2.json").write_text(json.dumps(log, indent=1))
        print(f"pass2 built {len(new)} new cases", file=sys.stderr)
        return
    # real reverts
    rv = [r for r in json.loads(sr.read_text()) if r["status"] == "ok" and bench.REVERT_RULES["flips_min"] <= r["n_flipped"] <= bench.REVERT_RULES["flips_max"]
          and r["patch_lines"] <= bench.REVERT_RULES["patch_lines_max"]]
    rv.sort(key=lambda r: h(r["sha"]))
    seen_primary, k = set(), 1
    for r in rv:
        if k > 6:
            break
        patch = subprocess.run(["git", "-C", hist, "show", "--format=", "--no-color", r["sha"], "--", "sqlglot/*.py"], capture_output=True, text=True, check=True).stdout
        primary = sorted(r["files"])[0]
        if primary in seen_primary:
            continue
        cid = f"R{k:02d}"
        edits = bench.reverse_apply(patch)
        case = bench.finish_case(cid, "real_revert", edits, {"commit": r["sha"], "subject": r["subject"], "patch_file": f"patches/{cid}.patch"})
        ok = len(case["candidates"]) == 24 and case["decoy_counts"].get("random", 0) == 0 and bench.REVERT_RULES["flips_min"] <= case["n_flips"] <= bench.REVERT_RULES["flips_max"]
        log.append({"id": cid, "sha": r["sha"][:9], "accepted": ok, "n_flips": case["n_flips"], "n_deep": case["n_deep_flips"], "decoys": case["decoy_counts"]})
        print(log[-1], file=sys.stderr)
        if ok:
            (out / "patches" / f"{cid}.patch").write_text(patch)
            new.append(case)
            seen_primary.add(primary)
            k += 1
    (out / "cases_new.json").write_text(json.dumps(new, indent=1, ensure_ascii=False))
    (out / "selection_log.json").write_text(json.dumps(log, indent=1))
    print(f"built {len(new)} new cases", file=sys.stderr)


if __name__ == "__main__":
    main()
