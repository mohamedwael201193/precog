"""The five prediction arms.

A case is a dict: {id, rel, line, fn, diff, candidates: [{id, src, dst, sql, current_output, pretty, identify}]}.
Every LLM arm returns {ok, predictions: [{id, changes, new_output}], receipt, receipts, ctx_meta}.

  A        Whole compiler: all 186 files (~866K tokens) in one call; the corpus prefix is byte-identical
           across cases so follow-ups hit the prefix cache.
  D        128K retrieval baseline: diff + mutated function + class header + grep hits (+/-40 lines)
           for the function name + BM25 top chunks, capped at 400K chars (~100K measured tokens).
  E        Agentic retrieval: the same model with `grep_repo` and `read_file` tools, at most 8 tool
           calls and 128K tokens of cumulative tool output.
  Blind    Diff and candidates only; zero repository tokens.
  Coverage Deterministic runtime-trace baseline: every candidate executes the mutated line, so it
           predicts "changes" for all of them.

The prompt text and retrieval parameters are identical to the frozen gate run.
"""

from __future__ import annotations

import ast
import json
import math
import re
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path

from . import config
from .corpus import TOKENS_PER_CHAR, list_files, load_corpus
from .savant import SavantClient

SCHEMA = {
    "type": "object",
    "properties": {
        "predictions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "string"},
                    "changes": {"type": "boolean"},
                    "new_output": {"type": ["string", "null"]},
                },
                "required": ["id", "changes", "new_output"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["predictions"],
    "additionalProperties": False,
}

SYSTEM_PROMPT = (
    "You are an expert Python compiler engineer executing sqlglot in your head. "
    "You will be given a one-line code mutation (unified diff) in sqlglot and 24 SQL transpilation test cases "
    "(id, src_dialect -> dst_dialect, input SQL, and current output at HEAD). "
    "Some cases change output or raise an exception after the mutation; others execute the mutated line or nearby code "
    "without changing output. "
    "Do NOT guess from surface keywords alone—mentally trace tokenization, parsing, AST construction, dialect dispatch, "
    "and SQL generation carefully. "
    "For every candidate C01..C24, predict:\n"
    '- "changes": true if the mutated code produces a different output string OR raises an exception, false if output is byte-identical.\n'
    '- "new_output": if changes is true, your exact predicted output string (byte-for-byte, or "EXCEPTION: <ExcType>" if it crashes); '
    "if changes is false, null.\n"
    "Return ONLY valid JSON matching the schema with all 24 candidate IDs."
)

ARM_INFO = {
    "A": {"name": "Whole compiler", "context": "all 186 files, ~866K tokens, 1 cached call"},
    "D": {"name": "128K grep + BM25", "context": "diff, mutated function, class header, grep +/-40 lines, BM25 chunks"},
    "E": {"name": "Agentic grep + read_file", "context": "same model with tools, <=8 calls, <=128K tokens of tool output"},
    "blind": {"name": "Blind", "context": "diff and candidates only, 0 repo tokens"},
    "coverage": {"name": "Coverage trace", "context": "deterministic: every candidate runs the mutated line"},
}


def n_candidates(case: dict) -> int:
    return len(case["candidates"])


def format_candidates(case: dict) -> str:
    lines = []
    for c in case["candidates"]:
        flags = []
        if c.get("pretty"):
            flags.append("pretty=True")
        if c.get("identify"):
            flags.append("identify=True")
        flag_s = f' [{", ".join(flags)}]' if flags else ""
        lines.append(f"{c['id']}: {c['src']} -> {c['dst']}{flag_s}\n  SQL: {c['sql']}\n  CURRENT: {c['current_output']}")
    return "\n".join(lines)


def build_question(case: dict) -> str:
    return (
        f"MUTANT {case['id']} ({case['rel']}:{case['line']} in `{case['fn']}`)\n"
        f"DIFF:\n```diff\n{case['diff']}\n```\n\n"
        f"CANDIDATES (24 total — predict all 24 IDs C01..C24):\n"
        f"{format_candidates(case)}\n\n"
        'Output JSON: {"predictions":[{"id":"C01","changes":bool,"new_output":str|null}, ...]}'
    )


def corpus_message() -> dict:
    corpus = load_corpus().text
    return {
        "role": "user",
        "content": f"COMPLETE SQLGLOT REPOSITORY (186 Python files, commit {config.SQLGLOT_SHORT}, tests/ held out):\n\n{corpus}",
    }


def _result(res, ctx_meta=None, receipts=None) -> dict:
    parsed = None
    if res.text:
        try:
            parsed = json.loads(res.text)
        except ValueError:
            parsed = None
    return {
        "ok": parsed is not None and res.ok,
        "predictions": (parsed or {}).get("predictions", []),
        "receipt": res.receipt,
        "receipts": receipts or res.attempts,
        "ctx_meta": ctx_meta or {},
    }


# --------------------------------------------------------------------------------------------
# Arm A
# --------------------------------------------------------------------------------------------


def arm_a_messages(case: dict) -> list[dict]:
    return [{"role": "system", "content": SYSTEM_PROMPT}, corpus_message(), {"role": "user", "content": build_question(case)}]


def run_arm_a(case: dict, api_key: str | None = None, effort: str = "low", on_receipt=None) -> dict:
    client = SavantClient(api_key, session_id=config.ARM_A_SESSION_ID, on_receipt=on_receipt)
    res = client.chat(arm_a_messages(case), SCHEMA, label=f"A_{case['id']}", effort=effort, schema_name="fills")
    return _result(res, {"corpus_sha256": load_corpus().sha256, "files": load_corpus().files})


# --------------------------------------------------------------------------------------------
# Arm D: retrieval index
# --------------------------------------------------------------------------------------------

TOKEN_RE = re.compile(r"[A-Za-z0-9_]+")
CHUNK_SIZE, CHUNK_STRIDE = 60, 45
K1, B = 1.5, 0.75
ARM_D_CHAR_BUDGET = 400_000


def tokenize(s: str) -> list[str]:
    return [t.lower() for t in TOKEN_RE.findall(s) if len(t) > 1]


class RepoIndex:
    def __init__(self, repo_dir: Path | None = None) -> None:
        repo_dir = Path(repo_dir or config.sqlglot_dir())
        self.lines: dict[str, list[str]] = {
            rel: (repo_dir / rel).read_text(encoding="utf-8").splitlines() for rel in list_files(repo_dir)
        }
        self.chunks: list[tuple[str, int, int, Counter, int]] = []
        self.df: Counter = Counter()
        for rel, lines in self.lines.items():
            n, start = len(lines), 0
            while start < n:
                end = min(n, start + CHUNK_SIZE)
                tf = Counter(tokenize("\n".join(lines[start:end])))
                self.chunks.append((rel, start + 1, end, tf, sum(tf.values())))
                for w in tf:
                    self.df[w] += 1
                if end == n:
                    break
                start += CHUNK_STRIDE
        self.avdl = sum(c[4] for c in self.chunks) / max(1, len(self.chunks))

    def class_and_fn_spans(self, rel: str, lineno: int) -> list[tuple[str, int, int, str]]:
        lines = self.lines[rel]
        tree = ast.parse("\n".join(lines))
        parent = {ch: node for node in ast.walk(tree) for ch in ast.iter_child_nodes(node)}
        best = None
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.lineno <= lineno <= node.end_lineno:
                if best is None or (node.end_lineno - node.lineno) < (best.end_lineno - best.lineno):
                    best = node
        if best:
            fs, fe = min([best.lineno] + [d.lineno for d in best.decorator_list]), best.end_lineno
        else:
            fs, fe = max(1, lineno - 30), min(len(lines), lineno + 30)
        spans = [(rel, fs, fe, "mutated_function")]
        cur = parent.get(best) if best else None
        while cur is not None:
            if isinstance(cur, ast.ClassDef):
                first = cur.end_lineno + 1
                for item in cur.body:
                    if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                        first = item.lineno
                        break
                ce = min(first - 1, cur.lineno + 39)
                if ce >= cur.lineno:
                    spans.insert(0, (rel, cur.lineno, ce, "class_header"))
                break
            cur = parent.get(cur)
        return spans

    def bm25_chunks(self, query_text: str) -> list[int]:
        qtf = Counter(tokenize(query_text))
        n = len(self.chunks)
        scores = []
        for idx, (_, _, _, tf, dl) in enumerate(self.chunks):
            sc = 0.0
            for w, qf in qtf.items():
                f = tf.get(w, 0)
                if not f:
                    continue
                idf = math.log((n - self.df[w] + 0.5) / (self.df[w] + 0.5) + 1.0)
                sc += math.log1p(qf) * idf * (f * (K1 + 1.0)) / (f + K1 * (1.0 - B + B * dl / self.avdl))
            if sc > 0:
                scores.append((sc, idx))
        scores.sort(reverse=True)
        return [i for _, i in scores]

    def grep(self, pattern: str, max_results: int = 40) -> tuple[list[str], int]:
        try:
            rx = re.compile(pattern[:200])
        except re.error:
            rx = re.compile(re.escape(pattern[:200]))
        hits, total = [], 0
        for rel, lines in self.lines.items():
            for i, line in enumerate(lines, 1):
                if rx.search(line):
                    total += 1
                    if len(hits) < max_results:
                        hits.append(f"{rel}:{i}: {line.strip()[:200]}")
        return hits, total

    def read(self, rel: str, start: int, end: int, max_lines: int = 400) -> str:
        if rel not in self.lines:
            return f"ERROR: no such file {rel!r}. Paths look like 'sqlglot/parser.py'."
        lines = self.lines[rel]
        start = max(1, int(start))
        end = min(len(lines), int(end), start + max_lines - 1)
        return f"# FILE: {rel} (lines {start}-{end} of {len(lines)})\n" + "\n".join(f"{i}: {lines[i - 1]}" for i in range(start, end + 1))


@lru_cache(maxsize=1)
def repo_index() -> RepoIndex:
    return RepoIndex()


def _subtract(covered: dict, rel: str, s: int, e: int) -> list[tuple[int, int]]:
    rem = [(s, e)]
    for es, ee in covered[rel]:
        nxt = []
        for rs, re_ in rem:
            if ee < rs or es > re_:
                nxt.append((rs, re_))
            else:
                if rs < es:
                    nxt.append((rs, es - 1))
                if ee < re_:
                    nxt.append((ee + 1, re_))
        rem = nxt
    if rem:
        merged = sorted(covered[rel] + rem)
        out = [merged[0]]
        for a, b in merged[1:]:
            if a <= out[-1][1] + 1:
                out[-1] = (out[-1][0], max(out[-1][1], b))
            else:
                out.append((a, b))
        covered[rel] = out
    return rem


def build_arm_d_context(case: dict, char_budget: int = ARM_D_CHAR_BUDGET) -> tuple[str, dict]:
    idx = repo_index()
    covered: dict = defaultdict(list)
    sections: list[str] = []
    used = 0

    def add_span(rel, s, e, tag) -> bool:
        nonlocal used
        lines = idx.lines[rel]
        for rs, re_ in _subtract(covered, rel, max(1, s), min(len(lines), e)):
            block = f"# FILE: {rel} (lines {rs}-{re_}) [{tag}]\n" + "\n".join(f"{i}: {lines[i - 1]}" for i in range(rs, re_ + 1))
            if used + len(block) > char_budget:
                left = char_budget - used
                if left > 400:
                    sections.append(block[:left])
                    used += left
                return False
            sections.append(block)
            used += len(block) + 2
        return True

    for rel, s, e, tag in idx.class_and_fn_spans(case["rel"], case["line"]):
        add_span(rel, s, e, tag)
    # Multi-hunk real reverts: give D the same per-hunk treatment (extra_sites is absent on single-site cases).
    fn_names = [case["fn"]]
    for site in case.get("extra_sites") or []:
        for rel, s, e, tag in idx.class_and_fn_spans(site["rel"], site["line"]):
            add_span(rel, s, e, tag)
        fn_names.append(site["fn"])
    fn_names = [f for f in dict.fromkeys(fn_names) if f and f != "<module>"]

    fn_re = re.compile(r"\b(?:" + "|".join(re.escape(f) for f in fn_names) + r")\b") if fn_names else re.compile(r"(?!x)x")
    by_file: dict = defaultdict(list)
    grep_count = 0
    for rel, lines in idx.lines.items():
        for i, line in enumerate(lines, 1):
            if fn_re.search(line):
                grep_count += 1
                by_file[rel].append((max(1, i - 40), min(len(lines), i + 40)))
    for rel in sorted(by_file):
        ivs = sorted(by_file[rel])
        merged = [ivs[0]]
        for a, b in ivs[1:]:
            if a <= merged[-1][1] + 1:
                merged[-1] = (merged[-1][0], max(merged[-1][1], b))
            else:
                merged.append((a, b))
        for s, e in merged:
            if not add_span(rel, s, e, f"grep:{case['fn']}"):
                break
        if used >= char_budget - 400:
            break

    query = " ".join(f"{c['src']} {c['dst']} {c['sql']} {c['current_output']}" for c in case["candidates"])
    bm25_added = 0
    for ci in idx.bm25_chunks(query):
        rel, cs, ce, _, _ = idx.chunks[ci]
        if not add_span(rel, cs, ce, "bm25"):
            break
        bm25_added += 1
        if used >= char_budget - 400:
            break
    meta = {"chars": used, "est_tokens": round(used * TOKENS_PER_CHAR), "grep_hits": grep_count, "bm25_chunks": bm25_added, "n_files": len(covered)}
    return "\n\n".join(sections), meta


def arm_d_messages(case: dict) -> tuple[list[dict], dict]:
    ctx, meta = build_arm_d_context(case)
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"RETRIEVED SQLGLOT EXCERPTS (capped at ~128K tokens: diff function/class, grep hits ±40 lines, BM25 top chunks):\n\n{ctx}"},
        {"role": "user", "content": build_question(case)},
    ], meta


def run_arm_d(case: dict, api_key: str | None = None, effort: str = "low", on_receipt=None) -> dict:
    msgs, meta = arm_d_messages(case)
    client = SavantClient(api_key, on_receipt=on_receipt)
    res = client.chat(msgs, SCHEMA, label=f"D_{case['id']}", effort=effort, schema_name="fills")
    return _result(res, meta)


# --------------------------------------------------------------------------------------------
# Arm Blind
# --------------------------------------------------------------------------------------------


def blind_messages(case: dict) -> list[dict]:
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": "NO REPOSITORY SOURCE IS PROVIDED. Rely only on the diff and your knowledge.\n\n" + build_question(case)},
    ]


def run_arm_blind(case: dict, api_key: str | None = None, effort: str = "low", on_receipt=None) -> dict:
    client = SavantClient(api_key, on_receipt=on_receipt)
    res = client.chat(blind_messages(case), SCHEMA, label=f"blind_{case['id']}", effort=effort, schema_name="fills")
    return _result(res, {"repo_tokens": 0})


# --------------------------------------------------------------------------------------------
# Arm Coverage
# --------------------------------------------------------------------------------------------


def run_arm_coverage(case: dict) -> dict:
    return {
        "ok": True,
        "predictions": [{"id": c["id"], "changes": True, "new_output": None} for c in case["candidates"]],
        "receipt": {"label": f"cov_{case['id']}", "total_s": 0.0, "prompt_tokens": 0, "cached_tokens": 0, "est_cost_usd": 0.0},
        "receipts": [],
        "ctx_meta": {"deterministic": True},
    }


# --------------------------------------------------------------------------------------------
# Arm E: agentic grep + read_file
# --------------------------------------------------------------------------------------------

ARM_E_MAX_TOOL_CALLS = 8
ARM_E_MAX_CONTEXT_TOKENS = 128_000

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "grep_repo",
            "description": "Regex search over every line of the 186 sqlglot source files. Returns up to max_results 'path:line: text' hits.",
            "parameters": {
                "type": "object",
                "properties": {
                    "pattern": {"type": "string", "description": "Python regular expression"},
                    "max_results": {"type": "integer", "description": "1-80, default 40"},
                },
                "required": ["pattern"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "Read a line range (max 400 lines) of a sqlglot source file, e.g. path='sqlglot/parser.py'.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string"},
                    "start_line": {"type": "integer"},
                    "end_line": {"type": "integer"},
                },
                "required": ["path", "start_line", "end_line"],
            },
        },
    },
]

ARM_E_SYSTEM = SYSTEM_PROMPT + (
    "\n\nYou do NOT see the repository up front. You may call `grep_repo` and `read_file` to inspect sqlglot "
    f"(at most {ARM_E_MAX_TOOL_CALLS} tool calls in total, at most {ARM_E_MAX_CONTEXT_TOKENS // 1000}K tokens of tool output). "
    "When you have enough evidence, stop calling tools and answer."
)


def execute_tool(name: str, args: dict) -> str:
    idx = repo_index()
    if name == "grep_repo":
        mr = max(1, min(80, int(args.get("max_results") or 40)))
        hits, total = idx.grep(str(args.get("pattern", "")), mr)
        return f"{total} matching lines" + (f" (showing {len(hits)})" if total > len(hits) else "") + ":\n" + "\n".join(hits)
    if name == "read_file":
        return idx.read(str(args.get("path", "")), args.get("start_line", 1), args.get("end_line", 200))
    return f"ERROR: unknown tool {name!r}"


def _sum_receipts(receipts: list[dict], label: str) -> dict:
    keys = ("prompt_tokens", "cached_tokens", "completion_tokens", "reasoning_tokens")
    agg = {k: sum((r.get(k) or 0) for r in receipts) for k in keys}
    agg.update(
        label=label,
        rounds=len(receipts),
        request_ids=[r.get("request_id") for r in receipts],
        request_id=receipts[-1].get("request_id") if receipts else None,
        total_s=round(sum((r.get("total_s") or 0) for r in receipts), 3),
        ttft_s=receipts[0].get("ttft_s") if receipts else None,
        est_cost_usd=round(sum((r.get("est_cost_usd") or 0) for r in receipts), 6),
        done_seen=all(r.get("done_seen") for r in receipts) if receipts else False,
        http_status=receipts[-1].get("http_status") if receipts else None,
        finish_reason=receipts[-1].get("finish_reason") if receipts else None,
    )
    return agg


def run_arm_e(case: dict, api_key: str | None = None, effort: str = "low", on_receipt=None) -> dict:
    client = SavantClient(api_key, session_id=f"precog-E-{case['id']}", on_receipt=on_receipt)
    msgs: list[dict] = [{"role": "system", "content": ARM_E_SYSTEM}, {"role": "user", "content": build_question(case)}]
    receipts: list[dict] = []
    trace: list[dict] = []
    calls_used = 0
    ctx_tokens = 0
    final = None
    # Tool rounds run without response_format (a strict schema suppresses tool use); the answer
    # round enforces the schema with tool_choice="none".
    for rnd in range(ARM_E_MAX_TOOL_CALLS + 1):
        if calls_used >= ARM_E_MAX_TOOL_CALLS or ctx_tokens >= ARM_E_MAX_CONTEXT_TOKENS:
            break
        res = client.chat(msgs, None, label=f"E_{case['id']}_r{rnd}", effort=effort, tools=TOOLS, tool_choice="auto")
        receipts.extend(res.attempts)
        if not res.ok:
            final = res
            break
        if not res.tool_calls:
            try:
                if "predictions" in json.loads(res.text or ""):
                    final = res
            except ValueError:
                pass
            break
        msgs.append(
            {
                "role": "assistant",
                "content": res.text,
                "tool_calls": [
                    {"id": tc["id"] or f"call_{rnd}_{i}", "type": "function", "function": {"name": tc["name"], "arguments": tc["arguments"] or "{}"}}
                    for i, tc in enumerate(res.tool_calls)
                ],
            }
        )
        for i, tc in enumerate(res.tool_calls):
            call_id = tc["id"] or f"call_{rnd}_{i}"
            if calls_used >= ARM_E_MAX_TOOL_CALLS or ctx_tokens >= ARM_E_MAX_CONTEXT_TOKENS:
                out = "ERROR: tool budget exhausted. Answer now with the JSON predictions."
            else:
                try:
                    args = json.loads(tc["arguments"] or "{}")
                except ValueError:
                    args = {}
                out = execute_tool(tc["name"], args)
                room_chars = int((ARM_E_MAX_CONTEXT_TOKENS - ctx_tokens) / TOKENS_PER_CHAR)
                out = out[: max(0, room_chars)]
                calls_used += 1
                ctx_tokens += round(len(out) * TOKENS_PER_CHAR)
                trace.append({"tool": tc["name"], "args": args, "out_chars": len(out)})
            msgs.append({"role": "tool", "tool_call_id": call_id, "content": out})
    if final is None and (not receipts or receipts[-1].get("http_status") == 200):
        msgs.append({"role": "user", "content": "Now answer with the JSON predictions for all 24 candidates."})
        final = client.chat(msgs, SCHEMA, label=f"E_{case['id']}_final", effort=effort, tools=TOOLS, tool_choice="none", schema_name="fills")
        receipts.extend(final.attempts)
    if final is None:
        final = res
    meta = {"tool_calls": calls_used, "tool_context_tokens": ctx_tokens, "trace": trace}
    out = _result(final, meta, receipts)
    out["receipt"] = _sum_receipts(receipts, f"E_{case['id']}")
    return out


RUNNERS = {"A": run_arm_a, "D": run_arm_d, "E": run_arm_e, "blind": run_arm_blind}


def run_arm(arm: str, case: dict, api_key: str | None = None, effort: str = "low", on_receipt=None) -> dict:
    if arm == "coverage":
        return run_arm_coverage(case)
    return RUNNERS[arm](case, api_key=api_key, effort=effort, on_receipt=on_receipt)
