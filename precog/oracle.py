"""Deterministic behavior oracle over 18,069 real SQL-transpilation behaviors.

Ground truth comes from the `tests/dialects` suite of the pinned sqlglot commit: 18,328 extracted
(read dialect, write dialect, SQL, expected output) cases, of which 18,069 pass at HEAD. Running all
of them takes ~4.9 s on one core.

Live mutation is restricted to a curated list of AST-validated operator swaps. A request can only
name a site id and an operator from that site's whitelist; the engine re-parses the file, confirms
the comparison/boolean node sits exactly at the recorded columns, swaps the operator, and re-parses
again. No user-provided code is ever written or executed.
"""

from __future__ import annotations

import ast
import json
import shutil
import subprocess
import tempfile
import threading
import time
from dataclasses import asdict, dataclass, field
from functools import lru_cache
from pathlib import Path

from . import config

WORKER = Path(__file__).resolve().parent / "_oracle_worker.py"
CASES_PATH = config.ORACLE_DIR / "cases.json"
BASE_OUTPUTS_PATH = config.ORACLE_DIR / "base_outputs.json"
ORACLE_TIMEOUT_S = 180

# Operator families. A swap may only replace an operator with another member of its family.
FAMILIES: dict[str, list[str]] = {
    "compare": ["==", "!=", "<", "<=", ">", ">="],
    "identity": ["is", "is not"],
    "membership": ["in", "not in"],
    "boolean": ["and", "or"],
}
OP_AST = {
    "==": ast.Eq, "!=": ast.NotEq, "<": ast.Lt, "<=": ast.LtE, ">": ast.Gt, ">=": ast.GtE,
    "is": ast.Is, "is not": ast.IsNot, "in": ast.In, "not in": ast.NotIn,
    "and": ast.And, "or": ast.Or,
}
AST_OP = {v: k for k, v in OP_AST.items()}


def family_of(op: str) -> str:
    for fam, ops in FAMILIES.items():
        if op in ops:
            return fam
    raise ValueError(f"unsupported operator {op!r}")


class UnsafeSwapError(ValueError):
    """Raised when a requested swap fails AST validation."""


# --------------------------------------------------------------------------------------------
# Cases and baseline
# --------------------------------------------------------------------------------------------


@lru_cache(maxsize=1)
def load_cases() -> list[dict]:
    return json.loads(CASES_PATH.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def load_base_outputs() -> list[dict]:
    return json.loads(BASE_OUTPUTS_PATH.read_text(encoding="utf-8"))


def behaviors_count() -> int:
    return sum(1 for b in load_base_outputs() if b["ok"])


def dialect_of(case: dict) -> str:
    # tests.dialects.test_<dialect>.Test<X>.<method>
    parts = case["test"].split(".")
    mod = parts[2] if len(parts) > 2 else parts[-1]
    return mod[5:] if mod.startswith("test_") else mod


def dialect_stats() -> list[dict]:
    cases, base = load_cases(), load_base_outputs()
    agg: dict[str, dict] = {}
    for c, b in zip(cases, base):
        d = dialect_of(c)
        a = agg.setdefault(d, {"dialect": d, "cases": 0, "passing": 0, "tests": set()})
        a["cases"] += 1
        a["passing"] += int(b["ok"])
        a["tests"].add(c["test"])
    out = []
    for a in agg.values():
        out.append({"dialect": a["dialect"], "cases": a["cases"], "passing": a["passing"], "test_methods": len(a["tests"])})
    return sorted(out, key=lambda a: -a["cases"])


# --------------------------------------------------------------------------------------------
# Mutation sites
# --------------------------------------------------------------------------------------------


@dataclass
class MutationSite:
    id: str
    rel: str
    line: int
    c0: int
    c1: int
    kind: str  # "cmp" | "bool"
    fn: str
    old_op: str
    default_new_op: str
    allowed_ops: list[str]
    old_line: str
    subdir: str
    cls_name: str | None = None
    surveyed_flips: int | None = None
    gate_mutant: str | None = None
    coverage_count: int | None = None
    import_time_flips: int | None = None
    surveyed_flip_idx: list[int] = field(default_factory=list)
    candidate_pool: list[int] = field(default_factory=list)

    def public(self) -> dict:
        d = asdict(self)
        d.pop("candidate_pool", None)
        d.pop("surveyed_flip_idx", None)
        d.pop("c0", None)
        d.pop("c1", None)
        return d


@lru_cache(maxsize=1)
def _load_sites() -> tuple[MutationSite, ...]:
    raw = json.loads(config.SITES_PATH.read_text(encoding="utf-8"))
    return tuple(MutationSite(**s) for s in raw["sites"])


def list_safe_mutation_sites() -> list[MutationSite]:
    return list(_load_sites())


def get_site(site_id: str) -> MutationSite:
    for s in _load_sites():
        if s.id == site_id:
            return s
    raise KeyError(site_id)


def _find_op_node(tree: ast.AST, line: int, c0: int, c1: int):
    for n in ast.walk(tree):
        if getattr(n, "lineno", None) != line or getattr(n, "end_lineno", None) != line:
            continue
        if isinstance(n, ast.Compare) and len(n.ops) == 1:
            if n.left.end_col_offset == c0 and n.comparators[0].col_offset == c1:
                return n, AST_OP.get(type(n.ops[0]))
        elif isinstance(n, ast.BoolOp) and len(n.values) == 2:
            if n.values[0].end_col_offset == c0 and n.values[1].col_offset == c1:
                return n, AST_OP.get(type(n.op))
    return None, None


def locate_op(src: str, line: int, c0: int, c1: int) -> str | None:
    """Return the operator found at exactly (line, c0..c1), or None."""
    try:
        tree = ast.parse(src)
    except SyntaxError:
        return None
    _, op = _find_op_node(tree, line, c0, c1)
    return op


def swapped_source(site: MutationSite, new_op: str, src: str) -> tuple[str, str, str]:
    """Validate and apply a swap to `src`. Returns (new_src, old_line, new_line)."""
    if new_op not in site.allowed_ops:
        raise UnsafeSwapError(f"operator {new_op!r} not allowed at {site.id}; allowed: {site.allowed_ops}")
    if new_op == site.old_op:
        raise UnsafeSwapError("new operator equals the original operator")
    found = locate_op(src, site.line, site.c0, site.c1)
    if found != site.old_op:
        raise UnsafeSwapError(f"AST validation failed at {site.rel}:{site.line} (found {found!r}, expected {site.old_op!r})")
    lines = src.splitlines(keepends=True)
    old = lines[site.line - 1]
    if old[site.c0 : site.c1].strip() != site.old_op:
        raise UnsafeSwapError("column span does not contain the expected operator")
    new = old[: site.c0] + f" {new_op} " + old[site.c1 :]
    lines[site.line - 1] = new
    new_src = "".join(lines)
    # Re-validate: the swapped file must parse and carry the new operator at the shifted span.
    delta = len(new_op) - len(site.old_op)
    if locate_op(new_src, site.line, site.c0, site.c1 + delta) != new_op:
        raise UnsafeSwapError("post-swap AST validation failed")
    return new_src, old.rstrip("\n"), new.rstrip("\n")


def unified_diff(rel: str, line: int, old_line: str, new_line: str) -> str:
    return f"--- a/{rel}\n+++ b/{rel}\n@@ -{line},1 +{line},1 @@\n-{old_line}\n+{new_line}"


# --------------------------------------------------------------------------------------------
# Oracle execution
# --------------------------------------------------------------------------------------------

_RUN_LOCK = threading.BoundedSemaphore(2)


def _copy_tree(dst: Path) -> None:
    shutil.copytree(
        config.sqlglot_dir() / "sqlglot",
        dst / "sqlglot",
        ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.so"),
    )


def _run_worker(args: list[str], timeout: int = ORACLE_TIMEOUT_S) -> None:
    proc = subprocess.run([config.PYTHON, "-I", str(WORKER), *args], capture_output=True, timeout=timeout)
    if proc.returncode != 0:
        raise RuntimeError(f"oracle worker failed: {proc.stderr.decode('utf-8', 'replace')[-400:]}")


def run_outputs(repo_dir: Path) -> list[dict]:
    with tempfile.TemporaryDirectory(prefix="precog-out-") as td:
        out = Path(td) / "out.json"
        _run_worker(["outputs", str(repo_dir), str(CASES_PATH), str(out)])
        return json.loads(out.read_text(encoding="utf-8"))


def flips_between(base: list[dict], new: list[dict]) -> list[int]:
    """Behaviors that pass at HEAD and whose output changed (or now raise)."""
    return [k for k, (b, m) in enumerate(zip(base, new)) if b["ok"] and (m["err"] or m["out"] != b["out"])]


def run_with_edits(edits: dict[str, str]) -> tuple[list[dict], float]:
    """Run the oracle on a temp copy of sqlglot with whole-file replacements {rel: new_src}.

    Only called with sources produced by validated operator swaps.
    """
    with _RUN_LOCK, tempfile.TemporaryDirectory(prefix="precog-oracle-") as td:
        root = Path(td)
        _copy_tree(root)
        for rel, src in edits.items():
            compile(src, rel, "exec")  # syntax gate before anything runs
            (root / rel).write_text(src, encoding="utf-8")
        t0 = time.perf_counter()
        outs = run_outputs(root)
        return outs, (time.perf_counter() - t0) * 1000.0


def describe_flips(flipped: list[int], new_outs: list[dict], limit: int | None = None) -> list[dict]:
    cases, base = load_cases(), load_base_outputs()
    rows = []
    for k in flipped[: limit or len(flipped)]:
        c = cases[k]
        rows.append(
            {
                "case_idx": k,
                "test": c["test"],
                "dialect": dialect_of(c),
                "src": c["src"],
                "dst": c["dst"],
                "sql": c["sql"],
                "pretty": bool(c["pretty"]),
                "identify": bool(c["identify"]),
                "expected": c["exp"],
                "before": base[k]["out"],
                "after": new_outs[k]["out"],
                "is_exception": bool(new_outs[k]["err"]),
            }
        )
    return rows


def run_oracle_for_swap(site_id: str, new_op: str | None = None, flip_limit: int | None = 200) -> dict:
    """Apply one AST-validated operator swap in a temp copy and grade all 18,069 behaviors."""
    t_start = time.perf_counter()
    site = get_site(site_id)
    new_op = new_op or site.default_new_op
    src = (config.sqlglot_dir() / site.rel).read_text(encoding="utf-8")
    new_src, old_line, new_line = swapped_source(site, new_op, src)
    outs, oracle_ms = run_with_edits({site.rel: new_src})
    flipped = flips_between(load_base_outputs(), outs)
    return {
        "site_id": site.id,
        "rel": site.rel,
        "line": site.line,
        "fn": site.fn,
        "old_op": site.old_op,
        "new_op": new_op,
        "old_line": old_line,
        "new_line": new_line,
        "diff": unified_diff(site.rel, site.line, old_line, new_line),
        "behaviors_checked": behaviors_count(),
        "cases_total": len(outs),
        "n_flipped": len(flipped),
        "n_exceptions": sum(1 for k in flipped if outs[k]["err"]),
        "flipped_idx": flipped,
        "flipped": describe_flips(flipped, outs, flip_limit),
        "oracle_ms": round(oracle_ms, 1),
        "elapsed_ms": round((time.perf_counter() - t_start) * 1000.0, 1),
        "_outs": outs,
    }


def public_oracle_result(res: dict) -> dict:
    return {k: v for k, v in res.items() if not k.startswith("_")}


# --------------------------------------------------------------------------------------------
# Runtime tracing: coverage pools and causal hops
# --------------------------------------------------------------------------------------------


def trace(targets: dict[str, list[int]], case_idx: list[int] | None, stack: bool, repo_dir: Path | None = None) -> dict:
    with tempfile.TemporaryDirectory(prefix="precog-trace-") as td:
        spec = Path(td) / "spec.json"
        out = Path(td) / "out.json"
        spec.write_text(json.dumps({"targets": targets, "cases": case_idx, "stack": stack}))
        _run_worker(["trace", str(repo_dir or config.sqlglot_dir()), str(CASES_PATH), str(spec), str(out)], timeout=1800)
        return json.loads(out.read_text(encoding="utf-8"))


def compress_hops(stack: list[list], keep_head: int = 4, keep_tail: int = 11) -> list[dict]:
    """Collapse recursion (consecutive frames in the same function) and elide the middle of deep stacks."""
    hops: list[dict] = []
    for rel, line, fn in stack:
        if hops and hops[-1]["file"] == rel and hops[-1]["fn"] == fn:
            hops[-1]["line"] = line
            hops[-1]["depth"] += 1
            continue
        hops.append({"file": rel, "line": line, "fn": fn, "depth": 1})
    if len(hops) > keep_head + keep_tail:
        elided = len(hops) - keep_head - keep_tail
        hops = hops[:keep_head] + [{"file": "...", "line": 0, "fn": f"{elided} frames elided", "depth": elided}] + hops[-keep_tail:]
    return hops


def causal_hops(rel: str, line: int, case_idx: list[int]) -> dict[int, list[dict]]:
    """For each case, the runtime call chain from `transpile()` down to the first execution of rel:line."""
    if not case_idx:
        return {}
    res = trace({rel: [line]}, case_idx, stack=True)
    st = res["stacks"].get(f"{rel}:{line}", {})
    return {int(k): compress_hops(v) for k, v in st.items()}
