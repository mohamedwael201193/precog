"""Curate the live mutation-site whitelist (`data/mutation_sites.json`).

Input: a mutation survey (JSON list of {rel, line, c0, c1, new_op, fn, kind, old, flipped}) produced by
sampling single-operator AST swaps over sqlglot and running the oracle on each. Sites whose default
swap flips 1..40 behaviors are kept, balanced across subdirectories; every frozen gate mutant is kept.

For each site we record a runtime coverage pool (behaviors that execute the site's line at HEAD).
Live candidate sets are drawn from it (plus the surveyed flips, which can include import-time effects).

usage: python scripts/curate_sites.py <survey.json> [<extra_survey.json> ...]
"""

from __future__ import annotations

import ast
import json
import random
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from precog import config, oracle  # noqa: E402
from precog.corpus import subdir_of  # noqa: E402

CAPS = {"generators": 10, "sqlglot": 18, "parsers": 8}
POOL_CAP = 400


def enclosing_class(src: str, line: int) -> str | None:
    tree = ast.parse(src)
    best = None
    for n in ast.walk(tree):
        if isinstance(n, ast.ClassDef) and n.lineno <= line <= n.end_lineno:
            if best is None or n.lineno > best.lineno:
                best = n
    return best.name if best else None


def main() -> None:
    survey = []
    for arg in sys.argv[1:]:
        survey += json.loads(Path(arg).read_text())
    gate_path = config.GATE_DIR / "gate_private.json"
    gate = {(m["rel"], m["line"]): m["id"] for m in json.loads(gate_path.read_text())["mutants"]}
    repo = config.sqlglot_dir()

    good = [r for r in survey if not r.get("err") and 1 <= len(r["flipped"]) <= 40]
    good.sort(key=lambda r: (0 if (r["rel"], r["line"]) in gate else 1, abs(len(r["flipped"]) - 6), r["rel"], r["line"]))
    used = Counter()
    picked = []
    seen = set()
    for r in good:
        key = (r["rel"], r["line"])
        if key in seen:
            continue
        b = subdir_of(r["rel"])
        if key not in gate and used[b] >= CAPS.get(b, 6):
            continue
        seen.add(key)
        used[b] += 1
        picked.append(r)
    picked.sort(key=lambda r: (r["rel"], r["line"]))

    sites = []
    for i, r in enumerate(picked, 1):
        src = (repo / r["rel"]).read_text(encoding="utf-8")
        old_op = oracle.locate_op(src, r["line"], r["c0"], r["c1"])
        new_op = r["new_op"].strip()
        assert old_op is not None and old_op != new_op, r
        fam = oracle.family_of(old_op)
        sites.append(
            {
                "id": f"S{i:02d}",
                "rel": r["rel"],
                "line": r["line"],
                "c0": r["c0"],
                "c1": r["c1"],
                "kind": r["kind"],
                "fn": r["fn"],
                "old_op": old_op,
                "default_new_op": new_op,
                "allowed_ops": [o for o in oracle.FAMILIES[fam] if o != old_op],
                "old_line": src.splitlines()[r["line"] - 1],
                "subdir": subdir_of(r["rel"]),
                "cls_name": enclosing_class(src, r["line"]),
                "surveyed_flips": len(r["flipped"]),
                "gate_mutant": gate.get((r["rel"], r["line"])),
                "_flipped": r["flipped"],
            }
        )

    targets = defaultdict(list)
    for s in sites:
        targets[s["rel"]].append(s["line"])
    t0 = time.time()
    cov = oracle.trace(dict(targets), None, stack=False)["coverage"]
    print(f"coverage trace over {len(sites)} lines: {time.time() - t0:.1f}s", flush=True)

    base = oracle.load_base_outputs()
    for s in sites:
        flipped = s.pop("_flipped")
        pool = [k for k in cov[f"{s['rel']}:{s['line']}"] if base[k]["ok"]]
        s["coverage_count"] = len(pool)
        # Lines that run at import time (e.g. dialect metaclass setup) can flip behaviors that never
        # execute them per-case; record how many surveyed flips fall outside per-case coverage.
        s["import_time_flips"] = len(set(flipped) - set(pool))
        rest = [k for k in pool if k not in set(flipped)]
        rng = random.Random(f"precog-{s['id']}-{s['rel']}:{s['line']}")
        rng.shuffle(rest)
        s["surveyed_flip_idx"] = sorted(flipped)
        s["candidate_pool"] = sorted(rest[:POOL_CAP])

    out = {
        "commit": config.SQLGLOT_COMMIT,
        "families": oracle.FAMILIES,
        "n_sites": len(sites),
        "sites": sites,
    }
    config.SITES_PATH.write_text(json.dumps(out, indent=1))
    print(f"wrote {len(sites)} sites: {dict(Counter(s['subdir'] for s in sites))}")


if __name__ == "__main__":
    main()
