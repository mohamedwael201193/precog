"""Survey single-operator AST swaps in the target files and record how many behaviors each flips.
No model is involved. usage: python scripts/survey_mutants.py <out.json> [per_file_cap]
"""
from __future__ import annotations

import ast
import json
import random
import shutil
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from precog import config, oracle  # noqa: E402
from precog.corpus import subdir_of  # noqa: E402

TARGETS = ["sqlglot/parser.py", "sqlglot/generator.py", "sqlglot/tokenizer_core.py", "sqlglot/optimizer/", "sqlglot/expressions/", "sqlglot/dialects/"]
SWAP = {"==": "!=", "!=": "==", "<": ">=", "<=": ">", ">": "<=", ">=": "<", "is": "is not", "is not": "is", "in": "not in", "not in": "in", "and": "or", "or": "and"}


def enclosing_fn(tree, line):
    best = None
    for n in ast.walk(tree):
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.lineno <= line <= n.end_lineno:
            if best is None or n.lineno > best.lineno:
                best = n
    return best.name if best else None


def sites_in(rel, src):
    tree = ast.parse(src)
    lines = src.splitlines()
    out = []
    for n in ast.walk(tree):
        if getattr(n, "lineno", None) is None or n.lineno != n.end_lineno:
            continue
        if isinstance(n, ast.Compare) and len(n.ops) == 1:
            left, right, op = n.left, n.comparators[0], oracle.AST_OP.get(type(n.ops[0]))
            kind = "cmp"
        elif isinstance(n, ast.BoolOp) and len(n.values) == 2:
            left, right, op = n.values[0], n.values[1], oracle.AST_OP.get(type(n.op))
            kind = "bool"
        else:
            continue
        if op not in SWAP or left.end_lineno != n.lineno or right.lineno != n.lineno:
            continue
        c0, c1 = left.end_col_offset, right.col_offset
        fn = enclosing_fn(tree, n.lineno)
        if fn is None:
            continue
        out.append(dict(rel=rel, line=n.lineno, c0=c0, c1=c1, kind=kind, fn=fn, old_op=op, new_op=SWAP[op], old_line=lines[n.lineno - 1]))
    return out


def run_one(s):
    repo = config.sqlglot_dir()
    site = oracle.MutationSite(id="X", rel=s["rel"], line=s["line"], c0=s["c0"], c1=s["c1"], kind=s["kind"], fn=s["fn"], old_op=s["old_op"],
                               default_new_op=s["new_op"], allowed_ops=[s["new_op"]], old_line=s["old_line"], subdir=subdir_of(s["rel"]))
    try:
        src = (repo / s["rel"]).read_text()
        new_src, _, new_line = oracle.swapped_source(site, s["new_op"], src)
        with tempfile.TemporaryDirectory(prefix="precog-sv-") as td:
            root = Path(td)
            shutil.copytree(repo / "sqlglot", root / "sqlglot", ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.so"))
            compile(new_src, s["rel"], "exec")
            (root / s["rel"]).write_text(new_src)
            outs = oracle.run_outputs(root)
        flipped = oracle.flips_between(oracle.load_base_outputs(), outs)
        return {**s, "new_line": new_line, "flipped": flipped, "n_exc": sum(1 for k in flipped if outs[k]["err"])}
    except Exception as e:  # noqa: BLE001
        return {**s, "err": str(e)[:150]}


def main():
    out = sys.argv[1]
    cap = int(sys.argv[2]) if len(sys.argv) > 2 else 60
    global TARGETS
    if len(sys.argv) > 3 and sys.argv[3]:
        TARGETS = sys.argv[3].split(",")
    skip = set()
    if len(sys.argv) > 4:
        skip = {(r["rel"], r["line"], r["c0"]) for r in json.loads(Path(sys.argv[4]).read_text())}
    repo = config.sqlglot_dir()
    rng = random.Random("precog-survey-v2" + ("-ext" if skip else ""))
    allsites = []
    for p in sorted((repo / "sqlglot").rglob("*.py")):
        rel = p.relative_to(repo).as_posix()
        if any(rel == t or (t.endswith("/") and rel.startswith(t)) for t in TARGETS):
            ss = [x for x in sites_in(rel, p.read_text()) if (x["rel"], x["line"], x["c0"]) not in skip]
            allsites += ss
    byfile = {}
    for s in allsites:
        byfile.setdefault(s["rel"], []).append(s)
    print({k: len(v) for k, v in byfile.items()}, file=sys.stderr)
    pick = []
    for rel, ss in byfile.items():
        rng.shuffle(ss)
        pick += ss[:cap]
    print("surveying", len(pick), file=sys.stderr)
    with ThreadPoolExecutor(7) as ex:
        res = list(ex.map(run_one, pick))
    Path(out).write_text(json.dumps(res))
    print("errors", sum(1 for r in res if "err" in r), "with 4..12 flips", sum(1 for r in res if 4 <= len(r.get("flipped", [])) <= 12), file=sys.stderr)


if __name__ == "__main__":
    main()
