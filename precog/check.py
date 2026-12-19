"""Repo-agnostic `precog check` CLI for whole-repo behavioral regression prediction.

Usage:
    python3 -m precog check --repo <path> --diff <file|git-ref> [--out-test <path>] [--max-corpus-bytes <bytes>] [--json]

Features:
- Packs any git repository into SubQ Savant 1.4 context, respecting .gitignore and skipping
  binaries, lockfiles, and oversized generated files.
- Predicts concrete behavioral regressions with cited file paths, line numbers, and symbols.
- Runs a deterministic citation verifier against the local repository checkout so every
  cited file, line number, and symbol is transparently verified or flagged.
- Generates a pytest regression test scaffold documenting each predicted regression.
- Accepts an injected client object for offline unit testing without network calls.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Protocol

DEFAULT_SUBQ_URL = os.environ.get("SUBQ_URL", "https://api.subq.ai/v1/chat/completions")
DEFAULT_MODEL = "subq-savant-1.4"
DEFAULT_MAX_FILE_BYTES = 200_000
DEFAULT_MAX_CORPUS_BYTES = 12_800_000
TOKENS_PER_CHAR_EST = 0.25

PRICE_INPUT_PER_M = 0.10
PRICE_CACHED_PER_M = 0.01
PRICE_OUTPUT_PER_M = 0.50

SKIP_FILENAMES = {
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "cargo.lock",
    "poetry.lock",
    "uv.lock",
    "gemfile.lock",
    "composer.lock",
    "pipfile.lock",
    "go.sum",
    "flake.lock",
    "bun.lockb",
    ".ds_store",
}

SKIP_EXTENSIONS = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".svg", ".bmp", ".tiff",
    ".pdf", ".zip", ".tar", ".gz", ".bz2", ".xz", ".7z", ".whl", ".jar",
    ".so", ".dylib", ".dll", ".exe", ".o", ".a", ".pyc", ".pyo", ".class",
    ".woff", ".woff2", ".ttf", ".otf", ".eot",
    ".mp3", ".mp4", ".wav", ".avi", ".mov", ".webm",
    ".sqlite", ".sqlite3", ".db", ".parquet", ".feather", ".pickle", ".pkl",
    ".lock", ".map",
}

SKIP_DIRS = {
    ".git", "__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache",
    "node_modules", ".venv", "venv", "dist", "build", ".tox", ".next",
}

REGRESSION_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": ["has_behavioral_change", "summary", "regressions"],
    "properties": {
        "has_behavioral_change": {"type": "boolean"},
        "summary": {"type": "string"},
        "regressions": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": [
                    "id",
                    "severity",
                    "title",
                    "description",
                    "file",
                    "line",
                    "symbol",
                    "example_input",
                    "before_behavior",
                    "after_behavior",
                ],
                "properties": {
                    "id": {"type": "string"},
                    "severity": {"type": "string", "enum": ["high", "medium", "low"]},
                    "title": {"type": "string"},
                    "description": {"type": "string"},
                    "file": {"type": "string"},
                    "line": {"type": "integer"},
                    "symbol": {"type": "string"},
                    "example_input": {"type": "string"},
                    "before_behavior": {"type": "string"},
                    "after_behavior": {"type": "string"},
                },
            },
        },
    },
}

SYSTEM_PROMPT = (
    "You are Precog, a deterministic behavioral regression analyzer. "
    "You are given the full source code of a repository and a unified diff. "
    "Predict concrete behavioral changes and regressions caused by the diff, "
    "including downstream callers and cross-file interactions. "
    "Cite exact repository-relative file paths, 1-indexed line numbers, and exact symbol names "
    "(function, method, class, or attribute) that exist in the provided repository. "
    "If the diff is purely documentation, formatting, comments, or static typing with zero runtime "
    "behavior change, set has_behavioral_change=false and regressions=[]."
)


def est_cost_usd(
    prompt_tokens: int | None,
    cached_tokens: int | None,
    completion_tokens: int | None,
) -> float | None:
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


def _read_env_file(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    try:
        for raw in path.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            out[k.strip()] = v.strip().strip("\"'")
    except OSError:
        pass
    return out


def resolve_api_key(explicit: str | None = None) -> str | None:
    if explicit and explicit.strip():
        return explicit.strip()
    for name in ("SUBQ_API_KEY", "subq_api", "SUBQ_API"):
        val = (os.environ.get(name) or "").strip()
        if val:
            return val
    candidates = []
    if os.environ.get("PRECOG_ENV_FILE"):
        candidates.append(Path(os.environ["PRECOG_ENV_FILE"]))
    cwd = Path.cwd()
    candidates += [cwd / ".env", cwd.parent / ".env"]
    for p in candidates:
        env = _read_env_file(p)
        for name in ("SUBQ_API_KEY", "subq_api", "SUBQ_API"):
            if env.get(name, "").strip():
                return env[name].strip()
    return None


@dataclass
class PackedRepo:
    text: str
    files: list[str]
    skipped_files: int
    total_bytes: int
    total_chars: int
    estimated_tokens: int
    sha256: str
    truncated: bool = False


def _is_binary_bytes(sample: bytes) -> bool:
    return b"\x00" in sample


def _should_skip_rel(rel: str) -> bool:
    p = Path(rel)
    if any(part in SKIP_DIRS for part in p.parts):
        return True
    name_lower = p.name.lower()
    if name_lower in SKIP_FILENAMES:
        return True
    if name_lower.endswith(".min.js") or name_lower.endswith(".min.css"):
        return True
    if p.suffix.lower() in SKIP_EXTENSIONS:
        return True
    return False


def _list_repo_files(repo: Path) -> list[str]:
    """List repository files respecting .gitignore when git is available."""
    git_dir = repo / ".git"
    if git_dir.exists():
        proc = subprocess.run(
            ["git", "-C", str(repo), "ls-files", "--cached", "--others", "--exclude-standard"],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0:
            files = [ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
            return sorted(set(files))
    out: list[str] = []
    for root, dirs, filenames in os.walk(repo):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for fn in sorted(filenames):
            full = Path(root) / fn
            rel = full.relative_to(repo).as_posix()
            out.append(rel)
    return out


def pack_repository(
    repo_path: str | Path,
    max_file_bytes: int = DEFAULT_MAX_FILE_BYTES,
    max_corpus_bytes: int = DEFAULT_MAX_CORPUS_BYTES,
    include_line_numbers: bool = False,
) -> PackedRepo:
    """Pack a repository into a deterministic text corpus with token estimate."""
    repo = Path(repo_path).resolve()
    if not repo.is_dir():
        raise FileNotFoundError(f"Repository path does not exist or is not a directory: {repo}")

    candidates = _list_repo_files(repo)
    chunks: list[str] = []
    included: list[str] = []
    skipped = 0
    total_bytes = 0
    truncated = False

    for rel in candidates:
        if _should_skip_rel(rel):
            skipped += 1
            continue
        full = (repo / rel).resolve()
        try:
            full.relative_to(repo)
        except ValueError:
            skipped += 1
            continue
        if not full.is_file():
            skipped += 1
            continue
        try:
            size = full.stat().st_size
        except OSError:
            skipped += 1
            continue
        if size == 0 or size > max_file_bytes:
            skipped += 1
            continue
        try:
            raw = full.read_bytes()
        except OSError:
            skipped += 1
            continue
        if _is_binary_bytes(raw[:8192]):
            skipped += 1
            continue
        text = raw.decode("utf-8", errors="replace")
        if include_line_numbers:
            lines = text.splitlines()
            body = "\n".join(f"{i}: {ln}" for i, ln in enumerate(lines, start=1))
        else:
            body = text
        block = f"\n=== FILE: {rel} ===\n{body}\n"
        block_bytes = len(block.encode("utf-8"))
        if total_bytes + block_bytes > max_corpus_bytes:
            truncated = True
            skipped += 1
            continue
        chunks.append(block)
        included.append(rel)
        total_bytes += block_bytes

    corpus = "".join(chunks)
    total_chars = len(corpus)
    sha = hashlib.sha256(corpus.encode("utf-8")).hexdigest()
    est_tokens = round(total_chars * TOKENS_PER_CHAR_EST)
    return PackedRepo(
        text=corpus,
        files=included,
        skipped_files=skipped,
        total_bytes=total_bytes,
        total_chars=total_chars,
        estimated_tokens=est_tokens,
        sha256=sha,
        truncated=truncated,
    )


def load_diff(repo_path: str | Path, diff_arg: str) -> str:
    """Load unified diff from either a file path or a git ref / commit range."""
    maybe_file = Path(diff_arg)
    if maybe_file.is_file():
        return maybe_file.read_text(encoding="utf-8", errors="replace")
    repo = Path(repo_path).resolve()
    proc = subprocess.run(
        ["git", "-C", str(repo), "diff", diff_arg],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise ValueError(f"Could not read diff from file or git ref {diff_arg!r}: {proc.stderr.strip()}")
    if not proc.stdout.strip():
        # Try git show for a single commit SHA
        show = subprocess.run(
            ["git", "-C", str(repo), "show", "--format=", diff_arg],
            capture_output=True,
            text=True,
            check=False,
        )
        if show.returncode == 0 and show.stdout.strip():
            return show.stdout
    return proc.stdout


@dataclass
class CitationResult:
    regression_id: str
    file: str
    line: int
    symbol: str
    file_exists: bool
    line_valid: bool
    symbol_found: bool
    symbol_near_line: bool
    verified: bool
    line_preview: str | None = None
    reason: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "regression_id": self.regression_id,
            "file": self.file,
            "line": self.line,
            "symbol": self.symbol,
            "file_exists": self.file_exists,
            "line_valid": self.line_valid,
            "symbol_found": self.symbol_found,
            "symbol_near_line": self.symbol_near_line,
            "verified": self.verified,
            "line_preview": self.line_preview,
            "reason": self.reason,
        }


def verify_citations(
    repo_path: str | Path,
    regressions: list[dict[str, Any]],
    proximity_window: int = 25,
) -> dict[str, Any]:
    """Deterministically verify every cited file, line number, and symbol against --repo."""
    repo = Path(repo_path).resolve()
    results: list[CitationResult] = []
    for idx, reg in enumerate(regressions, start=1):
        rid = str(reg.get("id") or f"REG-{idx:02d}")
        rel = str(reg.get("file") or "").strip().replace("\\", "/")
        try:
            line = int(reg.get("line") or 0)
        except (TypeError, ValueError):
            line = 0
        symbol = str(reg.get("symbol") or "").strip()

        if not rel:
            results.append(CitationResult(rid, rel, line, symbol, False, False, False, False, False, None, "empty file path"))
            continue

        full = (repo / rel).resolve()
        try:
            full.relative_to(repo)
        except ValueError:
            results.append(CitationResult(rid, rel, line, symbol, False, False, False, False, False, None, "path escapes repository root"))
            continue

        if not full.is_file():
            results.append(CitationResult(rid, rel, line, symbol, False, False, False, False, False, None, "file not found"))
            continue

        try:
            lines = full.read_text(encoding="utf-8", errors="replace").splitlines()
        except OSError as exc:
            results.append(CitationResult(rid, rel, line, symbol, False, False, False, False, False, None, f"unreadable file: {exc}"))
            continue

        line_valid = 1 <= line <= len(lines)
        preview = lines[line - 1].strip()[:160] if line_valid else None

        # Symbol matching: use leaf token for dotted symbols (e.g. "Class.method" -> "method")
        sym_leaf = symbol.split(".")[-1].strip() if symbol else ""
        sym_leaf = sym_leaf.rstrip("()")
        if not sym_leaf:
            symbol_found = False
            symbol_near = False
        else:
            pat = re.compile(rf"\b{re.escape(sym_leaf)}\b")
            full_text = "\n".join(lines)
            symbol_found = bool(pat.search(full_text))
            if line_valid and symbol_found:
                lo = max(0, line - 1 - proximity_window)
                hi = min(len(lines), line + proximity_window)
                window_text = "\n".join(lines[lo:hi])
                symbol_near = bool(pat.search(window_text))
            else:
                symbol_near = False

        verified = line_valid and (symbol_found if sym_leaf else True)
        reasons = []
        if not line_valid:
            reasons.append(f"line {line} out of range (1..{len(lines)})")
        if sym_leaf and not symbol_found:
            reasons.append(f"symbol {sym_leaf!r} not found in {rel}")
        elif sym_leaf and symbol_found and not symbol_near:
            reasons.append(f"symbol {sym_leaf!r} found in file but not within ±{proximity_window} lines of line {line}")

        results.append(
            CitationResult(
                regression_id=rid,
                file=rel,
                line=line,
                symbol=symbol,
                file_exists=True,
                line_valid=line_valid,
                symbol_found=symbol_found,
                symbol_near_line=symbol_near,
                verified=verified,
                line_preview=preview,
                reason="; ".join(reasons) if reasons else None,
            )
        )

    total = len(results)
    verified_count = sum(1 for r in results if r.verified)
    unverified_count = total - verified_count
    return {
        "total_citations": total,
        "verified_citations": verified_count,
        "unverified_citations": unverified_count,
        "verification_rate": round(verified_count / total, 4) if total else 1.0,
        "details": [r.to_dict() for r in results],
    }


def _safe_ident(raw: str, fallback: str = "case") -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_]+", "_", raw.strip().lower()).strip("_")
    if not cleaned or cleaned[0].isdigit():
        cleaned = f"{fallback}_{cleaned}" if cleaned else fallback
    return cleaned[:48]


def generate_pytest_file(
    regressions: list[dict[str, Any]],
    verification: dict[str, Any],
    repo_name: str,
    diff_source: str,
) -> str:
    """Generate a pytest regression test scaffold from predicted regressions."""
    ver_by_id = {d["regression_id"]: d for d in verification.get("details", [])}
    lines = [
        '"""Auto-generated behavioral regression test scaffold by precog check.',
        "",
        f"Repository: {repo_name}",
        f"Diff source: {diff_source}",
        f"Verified citations: {verification.get('verified_citations', 0)}/{verification.get('total_citations', 0)}",
        '"""',
        "from __future__ import annotations",
        "",
        "import pytest",
        "",
    ]

    if not regressions:
        lines += [
            "def test_no_predicted_behavioral_regressions() -> None:",
            '    """Precog reported no behavioral regressions for this diff."""',
            "    assert True",
            "",
        ]
        return "\n".join(lines)

    for idx, reg in enumerate(regressions, start=1):
        rid = str(reg.get("id") or f"REG-{idx:02d}")
        title = str(reg.get("title") or "Behavioral regression").replace('"""', "'")
        desc = str(reg.get("description") or "").replace('"""', "'")
        severity = str(reg.get("severity") or "medium")
        rel = str(reg.get("file") or "")
        line_no = reg.get("line", 0)
        symbol = str(reg.get("symbol") or "")
        ex_in = str(reg.get("example_input") or "")
        before = str(reg.get("before_behavior") or "")
        after = str(reg.get("after_behavior") or "")
        ver = ver_by_id.get(rid, {})
        status = "VERIFIED" if ver.get("verified") else f"UNVERIFIED ({ver.get('reason', 'not checked')})"
        fn_name = f"test_{_safe_ident(rid, 'reg')}_{_safe_ident(title, 'case')}"
        lines += [
            f"def {fn_name}() -> None:",
            f'    """[{severity.upper()}] {title}',
            "",
            f"    Citation: {rel}:{line_no} ({symbol}) [{status}]",
            f"    Detail: {desc}",
            f"    Example input: {ex_in!r}",
            f"    Before: {before!r}",
            f"    After:  {after!r}",
            '    """',
            f"    example_input = {ex_in!r}",
            f"    before_behavior = {before!r}",
            f"    after_behavior = {after!r}",
            f"    citation_verified = {bool(ver.get('verified'))!r}",
            "    _ = (example_input, before_behavior, after_behavior, citation_verified)",
            "    pytest.xfail(",
            '        "Predicted behavioral change scaffold — replace with concrete assertion "',
            '        "for your repo\'s test harness"',
            "    )",
            "",
        ]
    return "\n".join(lines)


class ChatClientProtocol(Protocol):
    def predict(self, messages: list[dict[str, str]], schema: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
        ...


class SavantPredictClient:
    """Streaming HTTP client for SubQ Savant 1.4."""

    def __init__(
        self,
        api_key: str | None = None,
        url: str = DEFAULT_SUBQ_URL,
        model: str = DEFAULT_MODEL,
        session_id: str | None = None,
        effort: str = "low",
        timeout: float = 900.0,
    ) -> None:
        key = resolve_api_key(api_key)
        if not key:
            raise RuntimeError("No SubQ API key configured (set SUBQ_API_KEY or subq_api).")
        self._key = key
        self.url = url
        self.model = model
        self.session_id = session_id
        self.effort = effort
        self.timeout = timeout

    def predict(
        self,
        messages: list[dict[str, str]],
        schema: dict[str, Any],
    ) -> tuple[dict[str, Any], dict[str, Any]]:
        body = {
            "model": self.model,
            "messages": messages,
            "stream": True,
            "stream_options": {"include_usage": True},
            "max_tokens": 32000,
            "reasoning_effort": self.effort,
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "precog_check", "strict": True, "schema": schema},
            },
        }
        data = json.dumps(body).encode("utf-8")
        headers = {
            "Authorization": f"Bearer {self._key}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
            "User-Agent": "precog-check/0.1",
        }
        if self.session_id:
            headers["x-session-id"] = self.session_id

        last_err: Exception | None = None
        for attempt in range(1, 3):
            rec: dict[str, Any] = {
                "model": self.model,
                "request_id": None,
                "http_status": None,
                "prompt_tokens": None,
                "cached_tokens": None,
                "completion_tokens": None,
                "reasoning_tokens": None,
                "finish_reason": None,
                "ttft_s": None,
                "total_s": None,
                "est_cost_usd": None,
                "done_seen": False,
                "attempt": attempt,
            }
            parts: list[str] = []
            t0 = time.time()
            req = urllib.request.Request(self.url, data=data, headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                rec["http_status"] = resp.status
                rec["request_id"] = resp.headers.get("x-request-id")
                for raw in resp:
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
                        rec["cached_tokens"] = (usage.get("prompt_tokens_details") or {}).get("cached_tokens")
                        rec["reasoning_tokens"] = (usage.get("completion_tokens_details") or {}).get("reasoning_tokens")
                    for ch in ev.get("choices") or []:
                        delta = ch.get("delta") or {}
                        if delta.get("content"):
                            if rec["ttft_s"] is None:
                                rec["ttft_s"] = round(time.time() - t0, 3)
                            parts.append(delta["content"])
                        if ch.get("finish_reason"):
                            rec["finish_reason"] = ch["finish_reason"]
            rec["total_s"] = round(time.time() - t0, 3)
            rec["est_cost_usd"] = est_cost_usd(
                rec["prompt_tokens"], rec["cached_tokens"], rec["completion_tokens"]
            )
            text = "".join(parts).strip()
            if rec["done_seen"] and text:
                parsed = json.loads(text)
                return parsed, rec
            last_err = RuntimeError(
                f"Incomplete/empty response (attempt={attempt}, done={rec['done_seen']}, "
                f"finish_reason={rec['finish_reason']}, completion_tokens={rec['completion_tokens']}, "
                f"reasoning_tokens={rec['reasoning_tokens']})"
            )
            if attempt < 2:
                time.sleep(3)
        raise last_err  # type: ignore[misc]


def build_messages(packed: PackedRepo, diff_text: str) -> list[dict[str, str]]:
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": (
                f"FULL REPOSITORY ({len(packed.files)} files, ~{packed.estimated_tokens} tokens, sha256={packed.sha256[:12]}):\n"
                f"{packed.text}\n\n"
                f"=== UNIFIED DIFF ===\n{diff_text}\n\n"
                "Analyze all behavioral changes and potential regressions introduced by this diff. "
                "For every item, cite an exact repo-relative file path, 1-indexed line number, and symbol name."
            ),
        },
    ]


def run_check(
    repo_path: str | Path,
    diff_arg: str,
    out_test: str | Path | None = None,
    client: ChatClientProtocol | None = None,
    max_file_bytes: int = DEFAULT_MAX_FILE_BYTES,
    max_corpus_bytes: int = DEFAULT_MAX_CORPUS_BYTES,
) -> dict[str, Any]:
    """Run end-to-end repository packing, prediction, citation verification, and test generation."""
    repo = Path(repo_path).resolve()
    packed = pack_repository(repo, max_file_bytes=max_file_bytes, max_corpus_bytes=max_corpus_bytes)
    diff_text = load_diff(repo, diff_arg)
    if not diff_text.strip():
        return {
            "repo": str(repo),
            "diff_source": diff_arg,
            "packed": {
                "files": len(packed.files),
                "skipped_files": packed.skipped_files,
                "total_bytes": packed.total_bytes,
                "estimated_tokens": packed.estimated_tokens,
                "sha256": packed.sha256,
                "truncated": packed.truncated,
            },
            "has_behavioral_change": False,
            "summary": "Empty diff — no changes to analyze.",
            "regressions": [],
            "verification": {"total_citations": 0, "verified_citations": 0, "unverified_citations": 0, "verification_rate": 1.0, "details": []},
            "receipt": None,
            "generated_test_path": None,
        }

    messages = build_messages(packed, diff_text)
    if client is None:
        session_id = f"precog-check-{packed.sha256[:12]}"
        client = SavantPredictClient(session_id=session_id)

    prediction, receipt = client.predict(messages, REGRESSION_SCHEMA)
    regressions = list(prediction.get("regressions") or [])
    verification = verify_citations(repo, regressions)

    written_test_path: str | None = None
    if out_test is not None:
        test_path = Path(out_test)
        test_path.parent.mkdir(parents=True, exist_ok=True)
        code = generate_pytest_file(regressions, verification, repo.name, diff_arg)
        test_path.write_text(code, encoding="utf-8")
        written_test_path = str(test_path)

    return {
        "repo": str(repo),
        "diff_source": diff_arg,
        "packed": {
            "files": len(packed.files),
            "skipped_files": packed.skipped_files,
            "total_bytes": packed.total_bytes,
            "estimated_tokens": packed.estimated_tokens,
            "sha256": packed.sha256,
            "truncated": packed.truncated,
        },
        "has_behavioral_change": bool(prediction.get("has_behavioral_change")),
        "summary": str(prediction.get("summary") or ""),
        "regressions": regressions,
        "verification": verification,
        "receipt": receipt,
        "generated_test_path": written_test_path,
    }


def _format_human(result: dict[str, Any]) -> str:
    pk = result["packed"]
    ver = result["verification"]
    rec = result.get("receipt") or {}
    lines = [
        f"precog check — {result['repo']}",
        f"  diff:      {result['diff_source']}",
        f"  corpus:    {pk['files']} files, {pk['skipped_files']} skipped, ~{pk['estimated_tokens']:,} tokens (sha256={pk['sha256'][:12]})",
        f"  impact:    {'BEHAVIORAL CHANGE' if result['has_behavioral_change'] else 'NO BEHAVIORAL CHANGE'}",
        f"  summary:   {result['summary']}",
        f"  citations: {ver['verified_citations']}/{ver['total_citations']} verified ({ver['verification_rate']*100:.1f}%)",
    ]
    if rec.get("prompt_tokens") is not None:
        lines.append(
            f"  receipt:   req={rec.get('request_id')} prompt={rec.get('prompt_tokens')} "
            f"cached={rec.get('cached_tokens')} latency={rec.get('total_s')}s cost=${rec.get('est_cost_usd')}"
        )
    for reg in result["regressions"]:
        lines.append(f"  - [{reg['severity'].upper()}] {reg['id']}: {reg['title']} ({reg['file']}:{reg['line']} {reg['symbol']})")
    if result.get("generated_test_path"):
        lines.append(f"  test file: {result['generated_test_path']}")
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="precog check", description="Predict behavioral regressions across a full repository.")
    p.add_argument("--repo", required=True, help="Path to git repository root.")
    p.add_argument("--diff", required=True, help="Path to unified diff file or git ref/range (e.g. HEAD~1..HEAD).")
    p.add_argument("--out-test", default=None, help="Optional output path for generated pytest regression test scaffold.")
    p.add_argument(
        "--max-corpus-bytes",
        type=int,
        default=DEFAULT_MAX_CORPUS_BYTES,
        help=f"Maximum packed corpus size in bytes (default: {DEFAULT_MAX_CORPUS_BYTES}, ~3.2M tokens).",
    )
    p.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON output.")
    p.add_argument("--no-fail", action="store_true", help="Always exit 0 even when high-severity regressions are found.")
    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        result = run_check(
            args.repo,
            args.diff,
            out_test=args.out_test,
            max_corpus_bytes=args.max_corpus_bytes,
        )
    except Exception as exc:  # noqa: BLE001
        if args.as_json:
            print(json.dumps({"error": str(exc)}))
        else:
            print(f"precog check error: {exc}", file=sys.stderr)
        return 2

    if args.as_json:
        print(json.dumps(result, indent=2, ensure_ascii=False))
    else:
        print(_format_human(result))

    if args.no_fail:
        return 0
    has_high = any(r.get("severity") == "high" for r in result["regressions"])
    return 1 if has_high else 0


if __name__ == "__main__":
    raise SystemExit(main())
