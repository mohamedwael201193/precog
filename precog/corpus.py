"""Deterministic whole-compiler packer for tobymao/sqlglot.

Format (byte-stable, SHA-256 pinned): every `sqlglot/**/*.py` file in sorted path order becomes
`# FILE: <rel>\\n<source>`; blocks are joined with a single newline. Empty modules are written as a
two-line blank placeholder so every header is followed by a visible gap. The `tests/` tree is never
read: the oracle's ground truth comes from those tests, so they are strictly held out of the prompt.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path

from . import config

# Calibrated from the measured Arm A request: 865,882 prompt tokens over the exact characters sent
# (system prompt + corpus message + question for mutant M01). Used only for per-file estimates.
TOKENS_PER_CHAR = 0.251549


def list_files(repo_dir: Path | None = None) -> list[str]:
    repo_dir = Path(repo_dir or config.sqlglot_dir())
    pkg = repo_dir / "sqlglot"
    files = sorted(p for p in pkg.rglob("*.py") if p.is_file())
    rels = [p.relative_to(repo_dir).as_posix() for p in files]
    # Defensive: nothing outside the package (and never tests/) may enter the prompt.
    assert all(r.startswith("sqlglot/") and "/tests/" not in r for r in rels)
    return rels


def subdir_of(rel: str) -> str:
    parts = rel.split("/")
    return "sqlglot" if len(parts) == 2 else parts[1]


@dataclass
class PackResult:
    text: str
    sha256: str
    files: int
    chars: int
    bytes: int
    file_ribbon: list[dict] = field(default_factory=list)

    def meta(self) -> dict:
        return {
            "repo": config.SQLGLOT_REPO,
            "commit": config.SQLGLOT_COMMIT,
            "files": self.files,
            "chars": self.chars,
            "bytes": self.bytes,
            "sha256": self.sha256,
            "tests_held_out": True,
            "verified": self.sha256 == config.EXPECTED_CORPUS_SHA256,
        }


def pack(repo_dir: Path | None = None) -> PackResult:
    repo_dir = Path(repo_dir or config.sqlglot_dir())
    rels = list_files(repo_dir)
    blocks: list[str] = []
    ribbon: list[dict] = []
    offset = 0
    for i, rel in enumerate(rels):
        src = (repo_dir / rel).read_text(encoding="utf-8") or "\n\n"
        block = f"# FILE: {rel}\n{src}"
        if i:
            offset += 1  # joining newline
        ribbon.append(
            {
                "path": rel,
                "subdir": subdir_of(rel),
                "chars": len(block),
                "est_tokens": round(len(block) * TOKENS_PER_CHAR),
                "offset_start": offset,
                "offset_end": offset + len(block),
            }
        )
        offset += len(block)
        blocks.append(block)
    text = "\n".join(blocks)
    raw = text.encode("utf-8")
    return PackResult(
        text=text,
        sha256=hashlib.sha256(raw).hexdigest(),
        files=len(rels),
        chars=len(text),
        bytes=len(raw),
        file_ribbon=ribbon,
    )


def subdir_stats(ribbon: list[dict]) -> list[dict]:
    agg: dict[str, dict] = {}
    for f in ribbon:
        a = agg.setdefault(f["subdir"], {"subdir": f["subdir"], "files": 0, "chars": 0, "est_tokens": 0})
        a["files"] += 1
        a["chars"] += f["chars"]
        a["est_tokens"] += f["est_tokens"]
    return sorted(agg.values(), key=lambda a: -a["chars"])


_CACHE: PackResult | None = None


def load_corpus() -> PackResult:
    """Pack once per process and verify the pinned SHA-256."""
    global _CACHE
    if _CACHE is None:
        res = pack()
        if res.sha256 != config.EXPECTED_CORPUS_SHA256:
            raise RuntimeError(
                f"corpus SHA-256 mismatch: got {res.sha256}, expected {config.EXPECTED_CORPUS_SHA256}. "
                f"Check out sqlglot at {config.SQLGLOT_COMMIT}."
            )
        _CACHE = res
    return _CACHE


def write_pack(out_dir: Path, repo_dir: Path | None = None) -> PackResult:
    res = pack(repo_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "corpus.txt").write_bytes(res.text.encode("utf-8"))
    (out_dir / "corpus_meta.json").write_text(json.dumps(res.meta(), indent=2))
    (out_dir / "file_ribbon.json").write_text(json.dumps(res.file_ribbon, indent=1))
    return res
