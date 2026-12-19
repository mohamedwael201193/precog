"""BACKTRACE: reverse causality on the same cached whole-compiler prefix.

The model sees the clean compiler (byte-identical system prompt + corpus prefix as Arm A, so the
request reuses the prefix cache) and ONLY the symptoms: SQL inputs with their output before and after
an unknown one-line change. The diff is hidden. It must name `file:line`, what the broken line now
reads, and a minimal replacement line.

The oracle then verifies the patch. Patches are only ever applied when they differ from the broken
line purely by comparison/boolean operator tokens, so model output can never inject new code.
"""

from __future__ import annotations

import ast
import json
import re
import time

from . import arms, config, oracle
from .savant import SavantClient

SCHEMA = {
    "type": "object",
    "properties": {
        "file": {"type": "string"},
        "line": {"type": "integer"},
        "function": {"type": "string"},
        "broken_line": {"type": "string"},
        "replacement_line": {"type": "string"},
        "rationale": {"type": "string"},
        "confidence": {"type": "number"},
    },
    "required": ["file", "line", "function", "broken_line", "replacement_line", "rationale", "confidence"],
    "additionalProperties": False,
}

MAX_SYMPTOMS = 12
LINE_WINDOW = 3
OP_TOKENS = {"==", "!=", "<", "<=", ">", ">=", "is", "is_not", "in", "not_in", "and", "or", "not"}
_TOK = re.compile(r"\s+|[A-Za-z_][A-Za-z0-9_]*|\d+|==|!=|<=|>=|\*\*|//|->|:=|[^\sA-Za-z0-9_]")


def _tokens(line: str) -> list[str]:
    toks = [t for t in _TOK.findall(line.strip()) if not t.isspace()]
    merged: list[str] = []
    for t in toks:
        if merged and merged[-1] == "is" and t == "not":
            merged[-1] = "is_not"
        elif merged and merged[-1] == "not" and t == "in":
            merged[-1] = "not_in"
        else:
            merged.append(t)
    return merged


def is_operator_only_patch(current: str, replacement: str) -> bool:
    """True iff `replacement` differs from `current` only in comparison/boolean operator tokens."""
    a, b = _tokens(current), _tokens(replacement)
    if not a or len(a) != len(b) or a == b:
        return False
    return all(x == y or (x in OP_TOKENS and y in OP_TOKENS) for x, y in zip(a, b))


def _function_spans(src: str, name: str) -> list[tuple[int, int]]:
    try:
        tree = ast.parse(src)
    except SyntaxError:
        return []
    return [
        (min([n.lineno] + [d.lineno for d in n.decorator_list]), n.end_lineno)
        for n in ast.walk(tree)
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == name
    ]


def resolve_patch_line(src: str, line: int, function: str, replacement: str) -> tuple[int | None, str]:
    """Find the line the patch applies to.

    The packed corpus carries no line numbers, so absolute line numbers from the model are often off.
    Resolution order: (1) within +/-LINE_WINDOW of the predicted line, (2) inside the predicted
    function, (3) a unique match anywhere in the predicted file. A line qualifies only if the
    replacement differs from it purely by operator tokens.
    """
    lines = src.splitlines()
    fits = lambda ln: 1 <= ln <= len(lines) and is_operator_only_patch(lines[ln - 1], replacement)  # noqa: E731
    for ln in sorted(range(line - LINE_WINDOW, line + LINE_WINDOW + 1), key=lambda x: abs(x - line)):
        if fits(ln):
            return ln, "line_window"
    in_fn = [ln for s, e in _function_spans(src, function.strip()) for ln in range(s, e + 1) if fits(ln)]
    if len(in_fn) == 1:
        return in_fn[0], "function_anchor"
    anywhere = [ln for ln in range(1, len(lines) + 1) if fits(ln)]
    if len(anywhere) == 1:
        return anywhere[0], "file_unique_match"
    return None, "ambiguous" if (in_fn or anywhere) else "no_match"


def backtrace_prompt(symptoms: list[dict]) -> str:
    rows = []
    for i, s in enumerate(symptoms, 1):
        flags = []
        if s.get("pretty"):
            flags.append("pretty=True")
        if s.get("identify"):
            flags.append("identify=True")
        flag_s = f' [{", ".join(flags)}]' if flags else ""
        rows.append(f"S{i:02d}: {s['src']} -> {s['dst']}{flag_s}\n  SQL: {s['sql']}\n  BEFORE: {s['before']}\n  AFTER:  {s['after']}")
    return (
        "MODE: BACKTRACE (reverse causality). Ignore the candidate-prediction format above.\n"
        "Someone made an unknown ONE-LINE change to the sqlglot source shown above (the diff is hidden). "
        "After the change, the SQL transpilations below changed output (BEFORE = output at HEAD, AFTER = output "
        "with the change; 'EXCEPTION: ...' means it now raises). Every other behavior in the test suite is unchanged.\n"
        "Work backwards from the symptoms through generation, AST construction, parsing, tokenization and dialect "
        "dispatch to the single source line that was changed.\n"
        "Return JSON with: file (e.g. 'sqlglot/parser.py'), line (1-based line number in the source above), function, "
        "broken_line (what that line most likely reads now, after the change), replacement_line (the minimal fix, i.e. "
        "the original line), rationale (short), confidence (0-1).\n\n"
        "SYMPTOMS:\n" + "\n".join(rows)
    )


def backtrace_messages(symptoms: list[dict]) -> list[dict]:
    # First two messages are byte-identical to Arm A, so the 866K-token prefix is served from cache.
    return [
        {"role": "system", "content": arms.SYSTEM_PROMPT},
        arms.corpus_message(),
        {"role": "user", "content": backtrace_prompt(symptoms)},
    ]


def _load_bench_cases() -> list[dict]:
    p = config.BENCH_DIR / "cases_private.json"
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    priv = json.loads((config.GATE_DIR / "gate_private.json").read_text(encoding="utf-8"))
    return priv.get("mutants", [])


def _site_from_case(case: dict) -> tuple[oracle.MutationSite | None, str | None]:
    cid = case["id"]
    # Prefer the curated whitelist site if this is a gate mutant (M01..M08)
    site = next((s for s in oracle.list_safe_mutation_sites() if s.gate_mutant == cid), None)
    if site is not None:
        return site, site.default_new_op
    st = case.get("site")
    if isinstance(st, dict) and st.get("rel") and st.get("new_op"):
        rel = st["rel"]
        old_line = case.get("old_line", "")
        if not old_line and config.sqlglot_available():
            lines = (config.sqlglot_dir() / rel).read_text(encoding="utf-8").splitlines()
            if 1 <= st["line"] <= len(lines):
                old_line = lines[st["line"] - 1]
        return (
            oracle.MutationSite(
                id=cid,
                rel=rel,
                line=st["line"],
                c0=st["c0"],
                c1=st["c1"],
                kind=st["kind"],
                fn=st["fn"],
                old_op=st["old_op"],
                default_new_op=st["new_op"],
                allowed_ops=[st["new_op"]],
                old_line=old_line,
                subdir=rel.split("/")[1] if "/" in rel else "sqlglot",
            ),
            st["new_op"],
        )
    return None, None


def symptoms_for_case(case_id: str) -> tuple[dict, oracle.MutationSite | None, str | None, list[dict]]:
    """Load any of the 19 frozen benchmark cases (M01..M13, R01..R06) from cases_private.json."""
    cid = case_id.upper()
    cases = _load_bench_cases()
    case = next((x for x in cases if x["id"].upper() == cid), None)
    if case is None:
        raise KeyError(case_id)
    site, new_op = _site_from_case(case)
    syms = [
        {"case_idx": c["case_idx"], "src": c["src"], "dst": c["dst"], "sql": c["sql"], "pretty": c["pretty"],
         "identify": c["identify"], "before": c["current_output"], "after": c["new_output"]}
        for c in case["candidates"] if c["changes"]
    ]
    return case, site, new_op, syms[:MAX_SYMPTOMS]


def symptoms_for_gate_case(case_id: str) -> tuple[oracle.MutationSite, list[dict]]:
    """Backward-compatible helper for mutant cases (M01..M13)."""
    _, site, _, syms = symptoms_for_case(case_id)
    if site is None:
        raise KeyError(f"no single-line mutation site recorded for {case_id}")
    return site, syms


def symptoms_for_site(site_id: str, new_op: str | None = None) -> tuple[oracle.MutationSite, list[dict], str]:
    site = oracle.get_site(site_id)
    new_op = new_op or site.default_new_op
    res = oracle.run_oracle_for_swap(site_id, new_op, flip_limit=MAX_SYMPTOMS)
    syms = [
        {"case_idx": f["case_idx"], "src": f["src"], "dst": f["dst"], "sql": f["sql"], "pretty": f["pretty"],
         "identify": f["identify"], "before": f["before"], "after": f["after"]}
        for f in res["flipped"]
    ]
    return site, syms, new_op


def verify_patch(site: oracle.MutationSite, new_op: str, pred: dict) -> dict:
    """Apply the predicted patch on top of the broken tree and re-run the oracle."""
    head_src = (config.sqlglot_dir() / site.rel).read_text(encoding="utf-8")
    broken_src, head_line, broken_line = oracle.swapped_source(site, new_op, head_src)
    rel = str(pred.get("file", "")).strip().lstrip("./")
    try:
        line = int(pred.get("line") or 0)
    except (TypeError, ValueError):
        line = 0
    replacement = str(pred.get("replacement_line", ""))
    loc = {
        "file_match": rel == site.rel,
        "line_delta": abs(line - site.line) if rel == site.rel else None,
        "exact_line": rel == site.rel and line == site.line,
        "within_window": rel == site.rel and abs(line - site.line) <= LINE_WINDOW,
    }
    out = {"localization": loc, "status": "NO_MATCHING_LINE", "applied_at_line": None, "restored_all": False,
           "remaining_flips": None, "behaviors_checked": oracle.behaviors_count(), "oracle_ms": None,
           "restores_head_line": False}
    if rel not in set(arms.repo_index().lines):
        out["status"] = "UNKNOWN_FILE"
        return out
    target_src = broken_src if rel == site.rel else (config.sqlglot_dir() / rel).read_text(encoding="utf-8")
    lines = target_src.splitlines(keepends=True)
    hit, how = resolve_patch_line(target_src, line, str(pred.get("function", "")), replacement)
    loc["function_match"] = str(pred.get("function", "")).strip() == site.fn
    loc["resolution"] = how
    loc["resolved_line"] = hit
    loc["resolved_exact"] = rel == site.rel and hit == site.line
    if hit is None:
        out["status"] = "REJECTED_NON_OPERATOR_OR_NO_MATCH"
        return out
    cur = lines[hit - 1]
    indent = cur[: len(cur) - len(cur.lstrip())]
    lines[hit - 1] = indent + replacement.strip() + ("\n" if cur.endswith("\n") else "")
    patched = "".join(lines)
    edits = {site.rel: broken_src} if rel != site.rel else {}
    edits[rel] = patched
    try:
        outs, ms = oracle.run_with_edits(edits)
    except SyntaxError:
        out["status"] = "PATCH_SYNTAX_ERROR"
        return out
    remaining = oracle.flips_between(oracle.load_base_outputs(), outs)
    out.update(
        status="APPLIED",
        applied_at_line=hit,
        restored_all=not remaining,
        remaining_flips=len(remaining),
        oracle_ms=round(ms, 1),
        restores_head_line=(rel == site.rel and hit == site.line and lines[hit - 1].rstrip("\n") == head_line),
    )
    return out


def verify_revert_localization(case: dict, pred: dict) -> dict:
    """Grade localization for a multi-line historical revert (R01..R06).

    The operator-only safety filter intentionally does not execute arbitrary multi-line patches,
    so revert cases are graded on exact file, function, and line localization against the ground-truth diff.
    """
    rel = str(pred.get("file", "")).strip().lstrip("./")
    try:
        line = int(pred.get("line") or 0)
    except (TypeError, ValueError):
        line = 0
    target_rel = case["rel"]
    target_files = set(case.get("files") or [target_rel])
    target_line = int(case.get("line") or 0)
    target_fn = str(case.get("fn") or "")
    file_match = rel in target_files
    primary_file_match = rel == target_rel
    line_delta = abs(line - target_line) if primary_file_match and target_line else None
    loc = {
        "file_match": file_match,
        "line_delta": line_delta,
        "exact_line": primary_file_match and line == target_line,
        "within_window": primary_file_match and line_delta is not None and line_delta <= LINE_WINDOW,
        "function_match": bool(target_fn) and str(pred.get("function", "")).strip() == target_fn,
        "resolution": "revert_localization" if file_match else "no_match",
        "resolved_line": target_line if primary_file_match else None,
        "resolved_exact": primary_file_match and line == target_line,
    }
    return {
        "localization": loc,
        "status": "LOCALIZED_MULTI_LINE_REVERT" if file_match else "MISSED_LOCATION",
        "applied_at_line": None,
        "restored_all": False,
        "remaining_flips": None,
        "behaviors_checked": oracle.behaviors_count(),
        "oracle_ms": None,
        "restores_head_line": False,
    }


def run_backtrace(case_id: str, api_key: str | None = None, effort: str = "low", on_receipt=None) -> dict:
    """case_id: any of the 19 benchmark cases (M01..M13, R01..R06) or a live site id (S01..)."""
    t0 = time.perf_counter()
    cid = case_id.upper()
    case: dict | None = None
    if cid.startswith("S"):
        site, syms, new_op = symptoms_for_site(cid)
    else:
        case, site, new_op, syms = symptoms_for_case(cid)
    if not syms:
        raise ValueError(f"{cid}: the change flips no behaviors, nothing to trace back")
    client = SavantClient(api_key, session_id=config.ARM_A_SESSION_ID, on_receipt=on_receipt)
    res = client.chat(backtrace_messages(syms), SCHEMA, label=f"BT_{cid}", effort=effort, schema_name="backtrace")
    pred = res.json() if res.ok else None
    if site is not None and new_op is not None:
        head_src = (config.sqlglot_dir() / site.rel).read_text(encoding="utf-8")
        _, head_line, broken_line = oracle.swapped_source(site, new_op, head_src)
        truth = {
            "file": site.rel,
            "line": site.line,
            "function": site.fn,
            "broken_line": broken_line,
            "head_line": head_line,
        }
        verdict = verify_patch(site, new_op, pred) if pred else {"status": "NO_PREDICTION"}
    else:
        assert case is not None
        diff_lines = [ln for ln in (case.get("diff") or "").splitlines() if ln.startswith(("-", "+")) and not ln.startswith(("---", "+++"))]
        truth = {
            "file": case["rel"],
            "line": case["line"],
            "function": case.get("fn", ""),
            "broken_line": diff_lines[0] if diff_lines else "(multi-line historical revert)",
            "head_line": case.get("subject", "(historical fix commit)"),
        }
        verdict = verify_revert_localization(case, pred) if pred else {"status": "NO_PREDICTION"}
    return {
        "case_id": cid,
        "ok": bool(pred),
        "symptoms": syms,
        "prediction": pred,
        "truth": truth,
        "verification": verdict,
        "receipt": res.receipt,
        "receipts": res.attempts,
        "elapsed_ms": round((time.perf_counter() - t0) * 1000.0, 1),
    }
