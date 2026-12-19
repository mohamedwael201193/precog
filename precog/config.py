"""Central paths, pinned constants, and secret loading.

Secrets are only ever read from the environment (or a local `.env`) and passed into request
headers. They are never logged, echoed, or written to disk.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("PRECOG_DATA_DIR", ROOT / "data"))
ORACLE_DIR = DATA_DIR / "oracle"
GATE_DIR = DATA_DIR / "gate"
BENCH_DIR = DATA_DIR / "bench"
BENCHMARK_PATH = DATA_DIR / "benchmark.json"
SITES_PATH = DATA_DIR / "mutation_sites.json"

SQLGLOT_REPO = "tobymao/sqlglot"
SQLGLOT_COMMIT = "092da63c78b32888f75e9f1cabc6673193370f35"
SQLGLOT_SHORT = SQLGLOT_COMMIT[:8]

EXPECTED_FILES = 186
EXPECTED_CORPUS_SHA256 = "966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627"
EXPECTED_CORPUS_BYTES = 3_437_940
EXPECTED_CORPUS_CHARS = 3_437_879
# Exact prompt_tokens reported by the API for the Arm A request (system + full corpus + question).
MEASURED_ARM_A_PROMPT_TOKENS = 865_882
EXPECTED_CASES = 18_328
EXPECTED_BEHAVIORS = 18_069  # cases that pass at the pinned commit

PYTHON = os.environ.get("PRECOG_PYTHON", sys.executable)

# SubQ Savant 1.4
SUBQ_URL = os.environ.get("SUBQ_URL", "https://api.subq.ai/v1/chat/completions")
SUBQ_MODEL = "subq-savant-1.4"
# List price per 1M tokens (USD); reasoning tokens bill as output.
PRICE_INPUT_PER_M = 0.10
PRICE_CACHED_PER_M = 0.01
PRICE_OUTPUT_PER_M = 0.50
ARM_A_SESSION_ID = f"precog-gate-A-{SQLGLOT_SHORT}"


def sqlglot_dir() -> Path:
    """Directory containing the pinned sqlglot checkout (the folder that holds `sqlglot/`)."""
    env = os.environ.get("PRECOG_SQLGLOT_DIR")
    if env:
        return Path(env)
    return DATA_DIR / "sqlglot_clone"


def sqlglot_available() -> bool:
    return (sqlglot_dir() / "sqlglot" / "__init__.py").is_file()


def _read_env_file(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    try:
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            out[k.strip()] = v.strip().strip("\"'")
    except OSError:
        pass
    return out


def server_api_key() -> str | None:
    """Server-side SubQ key: SUBQ_API_KEY / subq_api env vars, then a local .env file."""
    for name in ("SUBQ_API_KEY", "subq_api", "SUBQ_API"):
        v = (os.environ.get(name) or "").strip()
        if v:
            return v
    candidates = []
    if os.environ.get("PRECOG_ENV_FILE"):
        candidates.append(Path(os.environ["PRECOG_ENV_FILE"]))
    candidates += [ROOT / ".env", ROOT.parent / ".env"]
    for p in candidates:
        env = _read_env_file(p)
        for name in ("SUBQ_API_KEY", "subq_api", "SUBQ_API"):
            if env.get(name, "").strip():
                return env[name].strip()
    return None
