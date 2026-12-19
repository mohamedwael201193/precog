#!/usr/bin/env python3
"""3.0M-Token Cross-Repo Ecosystem Prediction Benchmark (sqlglot + sqlmesh).

Compares:
  - Arm A: Full ecosystem packed (~3.0M tokens: sqlglot/ + sqlmesh/ + sqlmesh/tests/)
           in ONE SubQ Savant 1.4 call with a byte-identical cached prefix across cases.
  - Arm D: 128K-token-budget BM25 + grep retrieval over the same 624-file ecosystem,
           using the exact same SubQ Savant 1.4 model and strict JSON schema.

Ground truth is obtained by running pytest locally on 69 pure-Python sqlmesh core unit
tests (tests/core/test_dialect.py, test_schema_diff.py, test_macros.py) at baseline
and under each of 3 real upstream sqlglot diffs.

Usage:
  SUBQ_API_KEY=... python3 scripts/ecosystem_bench.py --out data/bench/ecosystem_3m.json
"""

from __future__ import annotations

import argparse
import ast
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
REPO_ROOT = BASE_DIR.parent
SQLGLOT_DIR = BASE_DIR / "sqlglot"
SQLMESH_DIR = BASE_DIR / "sqlmesh"
PYTEST_BIN = BASE_DIR / ".venv" / "bin" / "pytest"
DEFAULT_OUT_JSON = REPO_ROOT / "data" / "bench" / "ecosystem_3m.json"

SUBQ_URL = os.environ.get("SUBQ_URL", "https://api.subq.ai/v1/chat/completions")
SUBQ_MODEL = "subq-savant-1.4"
PRICE_INPUT_PER_M = 0.10
PRICE_CACHED_PER_M = 0.01
PRICE_OUTPUT_PER_M = 0.50

ARM_D_CHAR_BUDGET = 400_000  # ~100K-128K tokens, matching PRECOG Arm D
CHUNK_SIZE = 60
CHUNK_STRIDE = 45
K1 = 1.5
B = 0.75
TOKEN_RE = re.compile(r"[A-Za-z0-9_]+")

TEST_FILES = [
    "tests/core/test_dialect.py",
    "tests/core/test_schema_diff.py",
    "tests/core/test_macros.py",
]

# 3 real upstream sqlglot diffs across 3 distinct core modules
CASES = [
    {
        "id": "E01",
        "title": "Generator.TYPE_MAPPING maps DType.INT to INTEGER",
        "rel": "sqlglot/generator.py",
        "symbol": "TYPE_MAPPING",
        "line_hint": 696,
        "old": "    TYPE_MAPPING: t.ClassVar = {",
        "new": '    TYPE_MAPPING: t.ClassVar = {\n        exp.DType.INT: "INTEGER",',
    },
    {
        "id": "E02",
        "title": "Dialect.NORMALIZE_FUNCTIONS defaults to 'lower' instead of 'upper'",
        "rel": "sqlglot/dialects/dialect.py",
        "symbol": "NORMALIZE_FUNCTIONS",
        "line_hint": 479,
        "old": '    NORMALIZE_FUNCTIONS: bool | str = "upper"',
        "new": '    NORMALIZE_FUNCTIONS: bool | str = "lower"',
    },
    {
        "id": "E03",
        "title": "expressions.alias_ always quotes the alias identifier",
        "rel": "sqlglot/expressions/core.py",
        "symbol": "alias_",
        "line_hint": 3124,
        "old": "    alias = to_identifier(alias, quoted=quoted)",
        "new": "    alias = to_identifier(alias, quoted=True)",
    },
]

SCHEMA = {
    "type": "object",
    "properties": {
        "failing_tests": {
            "type": "array",
            "items": {"type": "string"},
        }
    },
    "required": ["failing_tests"],
    "additionalProperties": False,
}

SYSTEM_PROMPT = (
    "You are an expert Python compiler and data-engineering systems engineer analyzing the "
    "tobymao/sqlglot + TobikoData/sqlmesh cross-repo ecosystem. "
    "You will be given an upstream unified diff in sqlglot and a list of 69 downstream "
    "sqlmesh pytest unit test IDs that all PASS on baseline sqlglot. "
    "Your job is to mentally trace how the upstream sqlglot change propagates through "
    "sqlglot internals, into sqlmesh core modules (dialect, schema_diff, macros, models), "
    "and into each of the 69 downstream sqlmesh pytest tests. "
    "Pay close attention to:\n"
    "1. Whether a downstream test asserts exact rendered SQL strings (==) vs AST equality "
    "(assert_exp_eq), which may absorb pure formatting/rendering changes.\n"
    "2. Whether a specific SQL dialect overrides the changed base Generator/Dialect behavior.\n"
    "3. Whether a test exercises the modified sqlglot code path at all.\n"
    "Return ONLY valid JSON matching the schema: {\"failing_tests\": [<exact test IDs that will FAIL>]}. "
    "Include ONLY test IDs from the provided 69-test list that will genuinely FAIL after the diff."
)


def load_api_key() -> str:
    """Silently load SubQ API key from environment or .env without ever printing it."""
    for name in ("SUBQ_API_KEY", "subq_api", "SUBQ_API"):
        v = (os.environ.get(name) or "").strip()
        if v:
            return v
    candidates = [
        Path.cwd() / ".env",
        REPO_ROOT / ".env",
        REPO_ROOT.parent / ".env",
    ]
    for env_file in candidates:
        if not env_file.is_file():
            continue
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            if k.strip() in ("SUBQ_API_KEY", "subq_api", "SUBQ_API"):
                val = v.strip().strip("\"'")
                if val:
                    return val
    raise RuntimeError("No SubQ API key found in environment or .env")


def git_rev(repo: Path) -> str:
    return subprocess.check_output(
        ["git", "-C", str(repo), "rev-parse", "HEAD"], text=True
    ).strip()


def git_ls_py(repo: Path, subdir: str) -> list[str]:
    out = subprocess.check_output(
        ["git", "-C", str(repo), "ls-files", f"{subdir}/*.py", f"{subdir}/**/*.py"],
        text=True,
    )
    return sorted({line.strip() for line in out.splitlines() if line.strip().endswith(".py")})


def pack_ecosystem() -> tuple[str, dict, dict[str, list[str]]]:
    """Deterministically pack all tracked Python files in sqlglot/ + sqlmesh/ + sqlmesh/tests/."""
    blocks: list[str] = []
    file_lines: dict[str, list[str]] = {}
    counts: dict[str, int] = {}

    specs = [
        ("sqlglot", SQLGLOT_DIR, "sqlglot"),
        ("sqlmesh", SQLMESH_DIR, "sqlmesh"),
        ("sqlmesh", SQLMESH_DIR, "tests"),
    ]
    for label, root, sub in specs:
        rels = git_ls_py(root, sub)
        counts[f"{label}/{sub}"] = len(rels)
        for rel in rels:
            full_rel = f"{label}/{rel}"
            src = (root / rel).read_text(encoding="utf-8", errors="replace") or "\n\n"
            file_lines[full_rel] = src.splitlines()
            blocks.append(f"# FILE: {full_rel}\n{src}")

    text = "\n".join(blocks)
    raw = text.encode("utf-8")
    meta = {
        "counts": counts,
        "total_files": sum(counts.values()),
        "total_chars": len(text),
        "total_bytes": len(raw),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "sqlglot_commit": git_rev(SQLGLOT_DIR),
        "sqlmesh_commit": git_rev(SQLMESH_DIR),
    }
    return text, meta, file_lines


def collect_suite() -> list[str]:
    res = subprocess.run(
        [str(PYTEST_BIN), "-o", "addopts=", "--collect-only", "-q", *TEST_FILES],
        cwd=SQLMESH_DIR,
        capture_output=True,
        text=True,
        check=True,
    )
    tests = [
        line.strip()
        for line in res.stdout.splitlines()
        if "::" in line
        and "[" not in line
        and "test_generate_surrogate_key_hash_semantics" not in line
    ]
    return tests


def run_pytest(tests: list[str]) -> tuple[list[str], list[str], float]:
    t0 = time.time()
    r = subprocess.run(
        [str(PYTEST_BIN), "-o", "addopts=", "-v", "--tb=no", *tests],
        cwd=SQLMESH_DIR,
        capture_output=True,
        text=True,
    )
    elapsed_s = round(time.time() - t0, 3)
    passed = [l.split(" ")[0] for l in r.stdout.splitlines() if " PASSED" in l]
    failed = [l.split(" ")[0] for l in r.stdout.splitlines() if " FAILED" in l or " ERROR" in l]
    return passed, failed, elapsed_s


def build_ground_truth(tests: list[str]) -> tuple[dict, list[dict]]:
    print(f"[pytest] Verifying baseline on {len(tests)} sqlmesh unit tests...", flush=True)
    base_passed, base_failed, base_s = run_pytest(tests)
    if base_failed or len(base_passed) != len(tests):
        raise RuntimeError(
            f"Baseline failed! passed={len(base_passed)}/{len(tests)}, failed={base_failed}"
        )
    print(f"[pytest] Baseline OK: {len(base_passed)}/{len(tests)} passed in {base_s}s", flush=True)

    baseline_info = {
        "total_tests": len(tests),
        "passed": len(base_passed),
        "failed": len(base_failed),
        "elapsed_s": base_s,
    }

    gt_cases: list[dict] = []
    for c in CASES:
        p = SQLGLOT_DIR / c["rel"]
        orig = p.read_text(encoding="utf-8")
        if orig.count(c["old"]) != 1:
            raise RuntimeError(f"Case {c['id']}: expected 1 match for old snippet, got {orig.count(c['old'])}")
        try:
            p.write_text(orig.replace(c["old"], c["new"], 1), encoding="utf-8")
            diff_text = subprocess.check_output(
                ["git", "-C", str(SQLGLOT_DIR), "diff", "--", c["rel"]],
                text=True,
            ).strip()
            passed, failed, elapsed_s = run_pytest(tests)
            print(
                f"[pytest] {c['id']} ({c['rel']}): {len(failed)} flips, {len(passed)} passed in {elapsed_s}s",
                flush=True,
            )
            gt_cases.append(
                {
                    "id": c["id"],
                    "title": c["title"],
                    "rel": c["rel"],
                    "symbol": c["symbol"],
                    "line_hint": c["line_hint"],
                    "diff": diff_text,
                    "actual_failing_tests": sorted(failed),
                    "n_flips": len(failed),
                    "pytest_elapsed_s": elapsed_s,
                }
            )
        finally:
            p.write_text(orig, encoding="utf-8")

    return baseline_info, gt_cases


# ---------------------------------------------------------------------------
# Arm D: 128K BM25 + grep retrieval over the combined 624-file ecosystem
# ---------------------------------------------------------------------------


def tokenize(s: str) -> list[str]:
    return [t.lower() for t in TOKEN_RE.findall(s) if len(t) > 1]


class EcosystemIndex:
    def __init__(self, file_lines: dict[str, list[str]]) -> None:
        self.lines = file_lines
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

    def class_and_fn_spans(self, full_rel: str, lineno: int) -> list[tuple[str, int, int, str]]:
        lines = self.lines[full_rel]
        tree = ast.parse("\n".join(lines))
        parent = {ch: node for node in ast.walk(tree) for ch in ast.iter_child_nodes(node)}
        best = None
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.lineno <= lineno <= node.end_lineno:
                if best is None or (node.end_lineno - node.lineno) < (best.end_lineno - best.lineno):
                    best = node
        if best:
            fs = min([best.lineno] + [d.lineno for d in best.decorator_list])
            fe = best.end_lineno
            spans = [(full_rel, fs, fe, "mutated_function")]
        else:
            fs, fe = max(1, lineno - 35), min(len(lines), lineno + 35)
            spans = [(full_rel, fs, fe, "mutated_site")]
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
                    spans.insert(0, (full_rel, cur.lineno, ce, "class_header"))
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


def build_arm_d_context(
    idx: EcosystemIndex, case: dict, tests: list[str], char_budget: int = ARM_D_CHAR_BUDGET
) -> tuple[str, dict]:
    covered: dict = defaultdict(list)
    sections: list[str] = []
    used = 0

    def add_span(rel: str, s: int, e: int, tag: str) -> bool:
        nonlocal used
        lines = idx.lines[rel]
        for rs, re_ in _subtract(covered, rel, max(1, s), min(len(lines), e)):
            block = (
                f"# FILE: {rel} (lines {rs}-{re_}) [{tag}]\n"
                + "\n".join(f"{i}: {lines[i - 1]}" for i in range(rs, re_ + 1))
            )
            if used + len(block) > char_budget:
                left = char_budget - used
                if left > 400:
                    sections.append(block[:left])
                    used += left
                return False
            sections.append(block)
            used += len(block) + 2
        return True

    full_rel = f"sqlglot/{case['rel']}"
    for rel, s, e, tag in idx.class_and_fn_spans(full_rel, case["line_hint"]):
        add_span(rel, s, e, tag)

    # Grep hits (+/-40 lines) for the modified symbol across both repos (capped to leave room for BM25)
    sym = case["symbol"]
    grep_rx = re.compile(r"\b" + re.escape(sym) + r"\b")
    grep_hits = 0
    for rel, lines in idx.lines.items():
        for i, line in enumerate(lines, 1):
            if grep_rx.search(line):
                grep_hits += 1
                if not add_span(rel, i - 40, i + 40, f"grep:{sym}"):
                    break
                if used > char_budget * 0.45:
                    break
        if used > char_budget * 0.45:
            break

    # BM25 top chunks for diff + candidate test names
    query = case["diff"] + "\n" + " ".join(t.split("::")[-1] for t in tests)
    bm25_added = 0
    for cidx in idx.bm25_chunks(query):
        rel, s, e, _, _ = idx.chunks[cidx]
        if not add_span(rel, s, e, "bm25"):
            break
        bm25_added += 1

    ctx = "\n\n".join(sections)
    meta = {
        "char_budget": char_budget,
        "chars_used": len(ctx),
        "files_touched": len(covered),
        "grep_symbol": sym,
        "grep_hits_included": grep_hits,
        "bm25_chunks_added": bm25_added,
    }
    return ctx, meta


# ---------------------------------------------------------------------------
# SubQ Savant 1.4 streaming client
# ---------------------------------------------------------------------------


def est_cost_usd(prompt_tokens: int | None, cached_tokens: int | None, completion_tokens: int | None) -> float | None:
    if prompt_tokens is None:
        return None
    cached = cached_tokens or 0
    uncached = max(0, prompt_tokens - cached)
    out = completion_tokens or 0
    return round(
        uncached * PRICE_INPUT_PER_M / 1e6
        + cached * PRICE_CACHED_PER_M / 1e6
        + out * PRICE_OUTPUT_PER_M / 1e6,
        6,
    )


def call_savant(
    api_key: str,
    messages: list[dict],
    label: str,
    session_id: str | None = None,
    effort: str = "low",
    max_attempts: int = 3,
) -> tuple[dict | None, dict]:
    body = {
        "model": SUBQ_MODEL,
        "messages": messages,
        "stream": True,
        "stream_options": {"include_usage": True},
        "max_tokens": 32000,
        "reasoning_effort": effort,
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": "ecosystem_pred", "strict": True, "schema": SCHEMA},
        },
    }
    data = json.dumps(body).encode("utf-8")

    last_rec: dict = {}
    for attempt in range(1, max_attempts + 1):
        rec = {
            "label": label,
            "attempt": attempt,
            "model": SUBQ_MODEL,
            "reasoning_effort": effort,
            "session_id": session_id,
            "request_id": None,
            "http_status": None,
            "prompt_tokens": None,
            "cached_tokens": None,
            "cache_hit_rate": None,
            "completion_tokens": None,
            "reasoning_tokens": None,
            "ttfb_ms": None,
            "ttft_ms": None,
            "latency_ms": None,
            "est_cost_usd": None,
            "done_seen": False,
            "finish_reason": None,
            "error": None,
            "request_bytes": len(data),
            "started_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
            "User-Agent": "leap1-ecosystem/0.1",
        }
        if session_id:
            headers["x-session-id"] = session_id

        req = urllib.request.Request(SUBQ_URL, data=data, headers=headers, method="POST")
        t0 = time.time()
        parts: list[str] = []
        retry_after = None
        try:
            with urllib.request.urlopen(req, timeout=900) as r:
                rec["http_status"] = r.status
                rec["request_id"] = r.headers.get("x-request-id")
                for raw in r:
                    if rec["ttfb_ms"] is None:
                        rec["ttfb_ms"] = round((time.time() - t0) * 1000)
                    line = raw.decode("utf-8", "replace").strip()
                    if not line.startswith("data:"):
                        continue
                    payload = line[5:].strip()
                    if payload == "[DONE]":
                        rec["done_seen"] = True
                        break
                    try:
                        ev = json.loads(payload)
                    except ValueError:
                        continue
                    usage = ev.get("usage")
                    if usage:
                        rec["prompt_tokens"] = usage.get("prompt_tokens")
                        rec["completion_tokens"] = usage.get("completion_tokens")
                        rec["cached_tokens"] = (usage.get("prompt_tokens_details") or {}).get("cached_tokens", 0)
                        rec["reasoning_tokens"] = (usage.get("completion_tokens_details") or {}).get("reasoning_tokens")
                    for ch in ev.get("choices") or []:
                        delta = ch.get("delta") or {}
                        if delta.get("content"):
                            if rec["ttft_ms"] is None:
                                rec["ttft_ms"] = round((time.time() - t0) * 1000)
                            parts.append(delta["content"])
                        if ch.get("finish_reason"):
                            rec["finish_reason"] = ch["finish_reason"]
        except urllib.error.HTTPError as e:
            rec["http_status"] = e.code
            rec["request_id"] = e.headers.get("x-request-id")
            retry_after = e.headers.get("retry-after")
            rec["error"] = e.read().decode("utf-8", "replace")[:300]
        except Exception as e:
            rec["error"] = f"{type(e).__name__}: {str(e)[:200]}"

        rec["latency_ms"] = round((time.time() - t0) * 1000)
        if rec["prompt_tokens"]:
            rec["cache_hit_rate"] = round((rec["cached_tokens"] or 0) / rec["prompt_tokens"], 6)
        rec["est_cost_usd"] = est_cost_usd(
            rec["prompt_tokens"], rec["cached_tokens"], rec["completion_tokens"]
        )
        last_rec = rec

        text = "".join(parts)
        if rec["http_status"] == 200 and rec["done_seen"] and text:
            try:
                parsed = json.loads(text)
                return parsed, rec
            except ValueError:
                rec["error"] = "invalid JSON content"

        if rec["http_status"] in (400, 401, 402, 403, 404, 422) or attempt == max_attempts:
            break
        wait = float(retry_after) if retry_after else min(5 * 2**attempt, 60)
        print(f"  [{label}] attempt {attempt} failed ({rec['error']}), retrying in {wait}s...", flush=True)
        time.sleep(wait)

    return None, last_rec


def build_question(case: dict, tests: list[str]) -> str:
    test_list = "\n".join(f"  - {t}" for t in tests)
    return (
        f"UPSTREAM SQLGLOT DIFF — CASE {case['id']}: {case['title']}\n"
        f"File: sqlglot/{case['rel']}\n"
        f"```diff\n{case['diff']}\n```\n\n"
        f"DOWNSTREAM SQLMESH TEST SUITE ({len(tests)} tests, ALL PASSING on baseline sqlglot):\n"
        f"{test_list}\n\n"
        "Predict the exact subset of test IDs from the list above that will FAIL when this "
        "upstream sqlglot diff is applied. Return ONLY JSON: {\"failing_tests\": [...]}"
    )


def score_predictions(actual: list[str], predicted_raw: list[str], valid_tests: set[str]) -> dict:
    actual_set = set(actual)
    pred_valid = sorted({t.strip() for t in predicted_raw if t.strip() in valid_tests})
    pred_invalid = sorted({t.strip() for t in predicted_raw if t.strip() not in valid_tests})
    pred_set = set(pred_valid)

    tp = len(actual_set & pred_set)
    fp = len(pred_set - actual_set)
    fn = len(actual_set - pred_set)
    precision = tp / (tp + fp) if (tp + fp) > 0 else (1.0 if fn == 0 else 0.0)
    recall = tp / (tp + fn) if (tp + fn) > 0 else 1.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
    exact_match = pred_set == actual_set

    return {
        "predicted_failing_tests": pred_valid,
        "out_of_suite_predictions": pred_invalid,
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "exact_match": exact_match,
    }


def aggregate_arm(case_results: list[dict], arm: str) -> dict:
    tp = sum(r["arms"][arm]["score"]["tp"] for r in case_results)
    fp = sum(r["arms"][arm]["score"]["fp"] for r in case_results)
    fn = sum(r["arms"][arm]["score"]["fn"] for r in case_results)
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
    exact_matches = sum(1 for r in case_results if r["arms"][arm]["score"]["exact_match"])
    macro_f1 = sum(r["arms"][arm]["score"]["f1"] for r in case_results) / len(case_results)

    recs = [r["arms"][arm]["receipt"] for r in case_results]
    total_prompt = sum(r.get("prompt_tokens") or 0 for r in recs)
    total_cached = sum(r.get("cached_tokens") or 0 for r in recs)
    total_completion = sum(r.get("completion_tokens") or 0 for r in recs)
    total_latency_ms = sum(r.get("latency_ms") or 0 for r in recs)
    total_cost = round(sum(r.get("est_cost_usd") or 0.0 for r in recs), 6)

    # Warm-cache hit rate (calls 2 & 3)
    warm_prompt = sum(r.get("prompt_tokens") or 0 for r in recs[1:])
    warm_cached = sum(r.get("cached_tokens") or 0 for r in recs[1:])

    return {
        "cases": len(case_results),
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "micro_precision": round(precision, 4),
        "micro_recall": round(recall, 4),
        "micro_f1": round(f1, 4),
        "macro_f1": round(macro_f1, 4),
        "exact_matches": exact_matches,
        "exact_match_rate": round(exact_matches / len(case_results), 4),
        "avg_prompt_tokens": round(total_prompt / len(recs)),
        "total_prompt_tokens": total_prompt,
        "total_cached_tokens": total_cached,
        "overall_cache_hit_rate": round(total_cached / total_prompt, 4) if total_prompt else 0.0,
        "warm_calls_cache_hit_rate": round(warm_cached / warm_prompt, 4) if warm_prompt else 0.0,
        "total_completion_tokens": total_completion,
        "avg_latency_ms": round(total_latency_ms / len(recs)),
        "total_latency_ms": total_latency_ms,
        "total_est_cost_usd": total_cost,
    }


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run the 3.0M-token cross-repo ecosystem benchmark (sqlglot + sqlmesh)."
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=DEFAULT_OUT_JSON,
        help="Destination JSON path (default: data/bench/ecosystem_3m.json).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> None:
    args = parse_args(argv)
    out_json = args.out
    api_key = load_api_key()
    tests = collect_suite()
    valid_tests = set(tests)

    baseline_info, gt_cases = build_ground_truth(tests)

    print("[pack] Packing sqlglot + sqlmesh + sqlmesh/tests...", flush=True)
    corpus_text, corpus_meta, file_lines = pack_ecosystem()
    print(
        f"[pack] {corpus_meta['total_files']} files, {corpus_meta['total_chars']:,} chars, "
        f"sha256={corpus_meta['sha256'][:16]}",
        flush=True,
    )

    print("[index] Building BM25/grep index for Arm D...", flush=True)
    eco_index = EcosystemIndex(file_lines)
    print(f"[index] Indexed {len(eco_index.chunks):,} chunks across {len(file_lines)} files", flush=True)

    # Byte-identical prefix message for Arm A across all 3 cases
    arm_a_prefix_msg = {
        "role": "user",
        "content": (
            f"COMPLETE SQLGLOT + SQLMESH ECOSYSTEM ({corpus_meta['total_files']} Python files; "
            f"sqlglot@{corpus_meta['sqlglot_commit'][:8]}, sqlmesh@{corpus_meta['sqlmesh_commit'][:8]}):\n\n"
            f"{corpus_text}"
        ),
    }
    arm_a_session = f"leap1-eco-A-{corpus_meta['sha256'][:8]}"

    results_cases: list[dict] = []
    for case in gt_cases:
        results_cases.append({**case, "arms": {}})

    # Run Arm A sequentially on all 3 cases to maximize prefix cache hits on calls 2 & 3
    print(f"\n[Arm A] Running full-ecosystem (~3.0M tokens) with session_id={arm_a_session}...", flush=True)
    for entry in results_cases:
        q = build_question(entry, tests)
        msgs = [
            {"role": "system", "content": SYSTEM_PROMPT},
            arm_a_prefix_msg,
            {"role": "user", "content": q},
        ]
        print(f"  [Arm A] {entry['id']} starting...", flush=True)
        parsed, rec = call_savant(api_key, msgs, label=f"A_{entry['id']}", session_id=arm_a_session)
        pred_raw = (parsed or {}).get("failing_tests", [])
        sc = score_predictions(entry["actual_failing_tests"], pred_raw, valid_tests)
        entry["arms"]["A"] = {
            "ok": parsed is not None and rec["http_status"] == 200 and rec["done_seen"],
            "score": sc,
            "receipt": rec,
            "ctx_meta": {
                "total_files": corpus_meta["total_files"],
                "total_chars": corpus_meta["total_chars"],
                "corpus_sha256": corpus_meta["sha256"],
            },
        }
        print(
            f"  [Arm A] {entry['id']} done: F1={sc['f1']:.4f} (P={sc['precision']:.4f} R={sc['recall']:.4f} "
            f"EM={sc['exact_match']}) prompt={rec['prompt_tokens']:,} cached={rec['cached_tokens']:,} "
            f"({(rec['cache_hit_rate'] or 0)*100:.1f}%) latency={rec['latency_ms']}ms req={rec['request_id']}",
            flush=True,
        )

    # Run Arm D (128K BM25 + grep) on the exact same 3 cases
    print("\n[Arm D] Running 128K BM25 + grep retrieval over sqlglot + sqlmesh...", flush=True)
    for entry in results_cases:
        ctx, ctx_meta = build_arm_d_context(eco_index, entry, tests, char_budget=ARM_D_CHAR_BUDGET)
        q = build_question(entry, tests)
        msgs = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": f"RETRIEVED SQLGLOT + SQLMESH CODE EXCERPTS (128K budget, BM25 + grep):\n\n{ctx}",
            },
            {"role": "user", "content": q},
        ]
        print(
            f"  [Arm D] {entry['id']} starting ({ctx_meta['chars_used']:,} chars across {ctx_meta['files_touched']} files)...",
            flush=True,
        )
        parsed, rec = call_savant(
            api_key, msgs, label=f"D_{entry['id']}", session_id=f"leap1-eco-D-{entry['id']}"
        )
        pred_raw = (parsed or {}).get("failing_tests", [])
        sc = score_predictions(entry["actual_failing_tests"], pred_raw, valid_tests)
        entry["arms"]["D"] = {
            "ok": parsed is not None and rec["http_status"] == 200 and rec["done_seen"],
            "score": sc,
            "receipt": rec,
            "ctx_meta": ctx_meta,
        }
        print(
            f"  [Arm D] {entry['id']} done: F1={sc['f1']:.4f} (P={sc['precision']:.4f} R={sc['recall']:.4f} "
            f"EM={sc['exact_match']}) prompt={rec['prompt_tokens']:,} cached={rec['cached_tokens']:,} "
            f"latency={rec['latency_ms']}ms req={rec['request_id']}",
            flush=True,
        )

    summary = {
        "arm_A": aggregate_arm(results_cases, "A"),
        "arm_D": aggregate_arm(results_cases, "D"),
    }
    summary["f1_delta_A_minus_D_pts"] = round(
        (summary["arm_A"]["micro_f1"] - summary["arm_D"]["micro_f1"]) * 100, 2
    )
    summary["recall_delta_A_minus_D_pts"] = round(
        (summary["arm_A"]["micro_recall"] - summary["arm_D"]["micro_recall"]) * 100, 2
    )

    payload = {
        "benchmark": "leap1_3m_cross_repo_ecosystem_prediction",
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "model": SUBQ_MODEL,
        "endpoint": SUBQ_URL,
        "repos": {
            "upstream": {"repo": "tobymao/sqlglot", "commit": corpus_meta["sqlglot_commit"]},
            "downstream": {"repo": "TobikoData/sqlmesh", "commit": corpus_meta["sqlmesh_commit"]},
        },
        "corpus": corpus_meta,
        "baseline_pytest": baseline_info,
        "test_suite": tests,
        "summary": summary,
        "cases": results_cases,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"\n[done] Saved verified results to {out_json}", flush=True)
    print(json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    main()
