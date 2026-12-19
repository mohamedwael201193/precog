"""Expanded 22-case benchmark: case construction (mutants + real git reverts), grading inputs.

A *case* is a one-change difference to the pinned sqlglot tree:
  * `mutant`      - one AST-validated operator swap (same mechanism as the 8-mutant gate).
  * `real_revert` - the reverse of a real historical `fix(...)` commit (human bug re-introduced).

Candidate selection is deterministic and never consults a model. 24 candidates per case =
every behavior that flips (up to 15) + decoys that pass at HEAD and do not flip, drawn from
(1) the runtime coverage pool of the changed lines, (2) same test method, (3) same test class.
"""

from __future__ import annotations

import difflib
import hashlib
import json
import random
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from . import arms, config, oracle
from .corpus import subdir_of

BENCH_DIR = config.DATA_DIR / "bench"
N_CAND = 24
MAX_FLIPS_IN_CASE = 15
DEEP_RANK_CUTOFF = 10
GENERIC_FN_TOKENS = {"parse", "build", "sql", "get", "new", "init", "the", "and", "from", "with"}

# Pre-registered selection rules (written before any model call; see data/bench/PREREG.md).
MUTANT_RULES = {"flips_min": 4, "flips_max": 12, "deep_flips_min": 4, "deep_fraction_min": 0.6, "decoys_needed": 24}
REVERT_RULES = {"flips_min": 2, "flips_max": 15, "patch_lines_max": 200}


# ---------------------------------------------------------------------------------------------
# DEEP signals (transparent re-implementation; the 8 gate mutants keep their frozen labels)
# ---------------------------------------------------------------------------------------------


def _fn_tokens(fns: list[str]) -> set[str]:
    toks = set()
    for fn in fns:
        for t in re.split(r"_+", fn.lower()):
            if len(t) >= 4 and t not in GENERIC_FN_TOKENS:
                toks.add(t)
    return toks


def _file_rank(idx: arms.RepoIndex, query: str, rels: list[str]) -> int:
    seen: list[str] = []
    want = set(rels)
    best = 10**6
    for ci in idx.bm25_chunks(query):
        r = idx.chunks[ci][0]
        if r not in seen:
            seen.append(r)
            if r in want:
                best = len(seen)
                break
    return best


def deep_signals(src: str, dst: str, sql: str, fns: list[str], rels: list[str]) -> dict:
    idx = arms.repo_index()
    sql_l = sql.lower()
    lex = any(t in sql_l for t in _fn_tokens(fns))
    stems = {Path(r).stem for r in rels if subdir_of(r) in ("dialects", "generators", "parsers")}
    dial = bool({src, dst} & stems) or any(s in (src, dst) for s in stems)
    rank = _file_rank(idx, f"{src} {dst} {sql}", rels)
    return {"lex": lex, "dial": dial, "bm25_rank": rank, "deep": (not lex) and (not dial) and rank > DEEP_RANK_CUTOFF}


# ---------------------------------------------------------------------------------------------
# Applying edits and running the oracle without the global lock (callers control parallelism)
# ---------------------------------------------------------------------------------------------


def run_edits(edits: dict[str, str]) -> list[dict]:
    with tempfile.TemporaryDirectory(prefix="precog-bench-") as td:
        root = Path(td)
        shutil.copytree(config.sqlglot_dir() / "sqlglot", root / "sqlglot", ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.so"))
        for rel, src in edits.items():
            compile(src, rel, "exec")
            (root / rel).write_text(src, encoding="utf-8")
        return oracle.run_outputs(root)


def reverse_apply(patch_text: str) -> dict[str, str]:
    """Reverse-apply a stored forward patch on the pinned tree. Returns {rel: new_src}. Raises on failure."""
    with tempfile.TemporaryDirectory(prefix="precog-rev-") as td:
        root = Path(td)
        shutil.copytree(config.sqlglot_dir() / "sqlglot", root / "sqlglot", ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.so"))
        pf = root / "fix.patch"
        pf.write_text(patch_text, encoding="utf-8")
        r = subprocess.run(["git", "apply", "-R", "--check", str(pf)], capture_output=True, text=True, cwd=root)
        if r.returncode != 0:
            raise RuntimeError(f"reverse apply failed: {r.stderr[:200]}")
        subprocess.run(["git", "apply", "-R", str(pf)], check=True, cwd=root)
        files = sorted({l[6:] for l in patch_text.splitlines() if l.startswith("+++ b/")})
        return {rel: (root / rel).read_text(encoding="utf-8") for rel in files}


def head_src(rel: str) -> str:
    return (config.sqlglot_dir() / rel).read_text(encoding="utf-8")


def make_diff(edits: dict[str, str]) -> tuple[str, dict[str, list[int]], list[tuple[str, int, str]]]:
    """Unified diff HEAD -> edited tree, changed HEAD lines per file, and (rel, first_line, fn) per hunk."""
    chunks, targets, hunks = [], {}, []
    for rel in sorted(edits):
        a = head_src(rel).splitlines()
        b = edits[rel].splitlines()
        ud = list(difflib.unified_diff(a, b, f"a/{rel}", f"b/{rel}", n=3, lineterm=""))
        chunks.append("\n".join(ud))
        lines: set[int] = set()
        for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if tag == "equal":
                continue
            if i2 > i1:
                lines.update(range(i1 + 1, i2 + 1))
            else:  # pure insertion: the HEAD lines around it
                lines.update({max(1, i1), min(len(a), i1 + 1)})
            first = (i1 + 1) if i2 > i1 else max(1, i1)
            hunks.append((rel, first, enclosing_fn(head_src(rel), first)))
        targets[rel] = sorted(lines)
    return "\n".join(chunks), targets, hunks


def enclosing_fn(src: str, line: int) -> str:
    import ast

    tree = ast.parse(src)
    best = None
    for n in ast.walk(tree):
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.lineno <= line <= n.end_lineno:
            if best is None or n.lineno > best.lineno:
                best = n
    return best.name if best else "<module>"


def fn_span(src: str, line: int) -> tuple[int, int]:
    import ast

    tree = ast.parse(src)
    best = None
    for n in ast.walk(tree):
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.lineno <= line <= n.end_lineno:
            if best is None or n.lineno > best.lineno:
                best = n
    return (best.lineno, best.end_lineno) if best else (line, line)


def enclosing_class(src: str, line: int) -> str | None:
    import ast

    tree = ast.parse(src)
    best = None
    for n in ast.walk(tree):
        if isinstance(n, ast.ClassDef) and n.lineno <= line <= n.end_lineno:
            if best is None or n.lineno > best.lineno:
                best = n
    return best.name if best else None


# ---------------------------------------------------------------------------------------------
# Candidate construction
# ---------------------------------------------------------------------------------------------


def build_candidates(case_id: str, flipped: list[int], outs: list[dict], coverage_pool: list[int], fns: list[str], rels: list[str]) -> tuple[list[dict], dict]:
    cases, base = oracle.load_cases(), oracle.load_base_outputs()
    rng = random.Random(f"precog-bench-{case_id}")
    chosen: list[tuple[int, str | None]] = []
    sigs: set = set()
    flipped_set = set(flipped)

    def take(pool, limit, tag, is_flip=False):
        pool = [k for k in pool if (is_flip or k not in flipped_set)]
        pool = sorted(set(pool))
        rng.shuffle(pool)
        for k in pool:
            if len(chosen) >= limit:
                return
            c = cases[k]
            sig = (c["src"], c["dst"], c["sql"])
            if sig in sigs or not base[k]["ok"] or any(k == x for x, _ in chosen):
                continue
            chosen.append((k, tag))
            sigs.add(sig)

    take(flipped, MAX_FLIPS_IN_CASE, None, is_flip=True)
    n_flip_in = len(chosen)
    take(coverage_pool, N_CAND, "coverage")
    if len(chosen) < N_CAND:
        tests = {cases[k]["test"] for k, _ in chosen}
        take([k for k, c in enumerate(cases) if c["test"] in tests], N_CAND, "same_test")
    if len(chosen) < N_CAND:
        classes = {cases[k]["test"].rsplit(".", 1)[0] for k, _ in chosen}
        take([k for k, c in enumerate(cases) if c["test"].rsplit(".", 1)[0] in classes], N_CAND, "same_class")
    if len(chosen) < N_CAND:
        take(list(range(len(cases))), N_CAND, "random")
    rng.shuffle(chosen)
    cands = []
    for j, (k, tag) in enumerate(chosen, 1):
        c = cases[k]
        ch = k in flipped_set
        sig = deep_signals(c["src"], c["dst"], c["sql"], fns, rels)
        cands.append(
            {
                "id": f"C{j:02d}",
                "case_idx": k,
                "src": c["src"],
                "dst": c["dst"],
                "sql": c["sql"],
                "pretty": bool(c["pretty"]),
                "identify": bool(c["identify"]),
                "test": c["test"],
                "current_output": base[k]["out"],
                "changes": ch,
                "new_output": outs[k]["out"] if ch else None,
                "new_is_exception": bool(outs[k]["err"]) if ch else False,
                "decoy_source": None if ch else tag,
                **sig,
            }
        )
    decoys = {t: sum(1 for c in cands if c["decoy_source"] == t) for t in ("coverage", "same_test", "same_class", "random")}
    return cands, {"n_flips_in_candidates": n_flip_in, "decoy_counts": decoys}


def finish_case(case_id, kind, edits, extra, fns_for_deep=None) -> dict:
    """Run the oracle, trace coverage, build candidates. `extra` carries kind-specific provenance."""
    outs = run_edits(edits)
    base = oracle.load_base_outputs()
    flipped = oracle.flips_between(base, outs)
    diff, targets, hunks = make_diff(edits)
    cov = oracle.trace({r: ls for r, ls in targets.items() if ls}, None, False)["coverage"]
    pool = sorted({k for ks in cov.values() for k in ks})
    fns = fns_for_deep or sorted({h[2] for h in hunks if h[2] != "<module>"})
    rels = sorted(edits)
    cands, meta = build_candidates(case_id, flipped, outs, pool, fns, rels)
    prim_rel, prim_line, prim_fn = hunks[0]
    s = head_src(prim_rel)
    fs, fe = fn_span(s, prim_line)
    n_deep = sum(1 for c in cands if c["changes"] and c["deep"])
    return {
        "id": case_id,
        "kind": kind,
        "rel": prim_rel,
        "line": prim_line,
        "fn": prim_fn,
        "cls_name": enclosing_class(s, prim_line),
        "diff": diff,
        "fn_start": fs,
        "fn_end": fe,
        "files": rels,
        "extra_sites": [{"rel": r, "line": l, "fn": f} for r, l, f in hunks[1:7]],
        "n_flips_total": len(flipped),
        "n_flips": sum(1 for c in cands if c["changes"]),
        "n_deep_flips": n_deep,
        "cov_pool_size": len(pool),
        "decoy_counts": meta["decoy_counts"],
        "candidates": cands,
        **extra,
    }


def sha256_json(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()
