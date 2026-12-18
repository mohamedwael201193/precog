"""PRECOG HTTP API.

Serves the frozen benchmark and proxies live runs:
  * the deterministic oracle runs in an isolated temp copy of sqlglot (only whitelisted AST operator swaps),
  * live model calls use the server key (rate limited per IP) or a caller-supplied key, which is used for
    that single request only and never logged or stored.
"""

from __future__ import annotations

import json
import os
import sys
import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fastapi import FastAPI, HTTPException, Request  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import FileResponse  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402

from precog import __version__, config, corpus, oracle  # noqa: E402

LIVE_LIMIT_PER_HOUR = int(os.environ.get("PRECOG_LIVE_LIMIT_PER_HOUR", "15"))
GLOBAL_LIVE_LIMIT_PER_HOUR = int(os.environ.get("PRECOG_GLOBAL_LIVE_LIMIT_PER_HOUR", "60"))
ORACLE_LIMIT_PER_HOUR = int(os.environ.get("PRECOG_ORACLE_LIMIT_PER_HOUR", "120"))
DEFAULT_CORS_ORIGINS = "https://precog-savant.vercel.app,http://localhost:3000"



def _warm() -> None:
    try:
        _benchmark()
        oracle.load_cases()
        oracle.load_base_outputs()
        if config.sqlglot_available():
            _corpus_meta()
    except Exception:  # noqa: BLE001 - warmup is best effort
        pass


@asynccontextmanager
async def lifespan(_app):
    threading.Thread(target=_warm, daemon=True).start()
    yield


app = FastAPI(
    title="PRECOG",
    version=__version__,
    description="Whole-compiler change-impact prediction, graded by a deterministic oracle.",
    lifespan=lifespan,
)
origins = [
    o.strip()
    for o in os.environ.get("PRECOG_CORS_ORIGINS", DEFAULT_CORS_ORIGINS).split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


# ------------------------------------------------------------------------------------------
# Cached state
# ------------------------------------------------------------------------------------------

_state_lock = threading.Lock()
_state: dict = {}


def _benchmark() -> dict:
    with _state_lock:
        mtime = config.BENCHMARK_PATH.stat().st_mtime
        if _state.get("bm_mtime") != mtime:
            _state["bm"] = json.loads(config.BENCHMARK_PATH.read_text(encoding="utf-8"))
            _state["bm_mtime"] = mtime
        return _state["bm"]


def _corpus_meta() -> dict:
    with _state_lock:
        if "corpus" not in _state:
            if config.sqlglot_available():
                p = corpus.pack()
                _state["corpus"] = {"files": p.files, "sha256": p.sha256, "verified": p.sha256 == config.EXPECTED_CORPUS_SHA256, "source": "packed"}
            else:
                _state["corpus"] = {"files": config.EXPECTED_FILES, "sha256": config.EXPECTED_CORPUS_SHA256, "verified": False, "source": "pinned (sqlglot checkout missing)"}
        return _state["corpus"]


class RateLimiter:
    def __init__(self, limit: int, window_s: float = 3600.0) -> None:
        self.limit, self.window = limit, window_s
        self.hits: dict[str, deque] = defaultdict(deque)
        self.lock = threading.Lock()

    def check(self, key: str) -> tuple[bool, int, float]:
        now = time.time()
        with self.lock:
            q = self.hits[key]
            while q and now - q[0] > self.window:
                q.popleft()
            if len(q) >= self.limit:
                return False, 0, self.window - (now - q[0])
            q.append(now)
            return True, self.limit - len(q), 0.0


live_limiter = RateLimiter(LIVE_LIMIT_PER_HOUR)
global_live_limiter = RateLimiter(GLOBAL_LIVE_LIMIT_PER_HOUR)
oracle_limiter = RateLimiter(ORACLE_LIMIT_PER_HOUR)


def client_ip(request: Request) -> str:
    """Extract client IP robustly against spoofed leftmost X-Forwarded-For values."""
    for hdr in ("cf-connecting-ip", "true-client-ip"):
        val = request.headers.get(hdr)
        if val and val.strip():
            return val.strip()
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        hops = [p.strip() for p in fwd.split(",") if p.strip()]
        if hops:
            # Rightmost hop is appended by the trusted edge proxy (e.g. Render),
            # preventing trivial client spoofing of the leftmost header entry.
            return hops[-1]
    return request.client.host if request.client else "unknown"


def resolve_key(request: Request, api_key: str | None) -> tuple[str, str]:
    """Return (key, source). BYO keys bypass the shared-key rate limit."""
    if api_key:
        key = api_key.strip()
        if not (16 <= len(key) <= 400) or any(ch.isspace() for ch in key):
            raise HTTPException(400, "api_key looks malformed")
        return key, "byo"
    key = config.server_api_key()
    if not key:
        raise HTTPException(503, "no server key configured; pass your own api_key")
    g_ok, _, g_retry = global_live_limiter.check("__global__")
    if not g_ok:
        raise HTTPException(429, f"global shared-key hourly cap ({GLOBAL_LIVE_LIMIT_PER_HOUR}/hour) reached; retry in {int(g_retry)} s or pass your own api_key")
    ok, remaining, retry = live_limiter.check(client_ip(request))
    if not ok:
        raise HTTPException(429, f"shared-key limit of {LIVE_LIMIT_PER_HOUR}/hour reached; retry in {int(retry)} s or pass your own api_key")
    return key, f"server (remaining this hour: {remaining})"


def require_oracle() -> None:
    if not config.sqlglot_available():
        raise HTTPException(503, "sqlglot checkout not present on this server")


# ------------------------------------------------------------------------------------------
# Read-only endpoints
# ------------------------------------------------------------------------------------------


@app.get("/health")
def health() -> dict:
    cm = _corpus_meta()
    return {
        "status": "ok",
        "version": __version__,
        "corpus_files": cm["files"],
        "corpus_sha256": cm["sha256"],
        "corpus_verified": cm["verified"],
        "behaviors": oracle.behaviors_count(),
        "sqlglot_commit": config.SQLGLOT_COMMIT,
        "oracle_ready": config.sqlglot_available(),
        "mutation_sites": len(oracle.list_safe_mutation_sites()),
        "live_key_configured": bool(config.server_api_key()),
        "model": config.SUBQ_MODEL,
    }


@app.get("/api/benchmark")
def benchmark():
    return FileResponse(config.BENCHMARK_PATH, media_type="application/json")


def _case_summary(c: dict) -> dict:
    return {
        "id": c["id"],
        "kind": c.get("kind"),
        "rel": c.get("rel"),
        "subdir": c.get("subdir"),
        "line": c.get("line"),
        "fn": c.get("fn"),
        "diff": c.get("diff"),
        "site_id": c.get("site_id"),
        "n_candidates": c.get("n_candidates"),
        "n_flips": c.get("n_flips"),
        "n_deep_flips": c.get("n_deep_flips"),
        "arms": {
            arm: {k: v[k] for k in ("overall", "exact_hits", "exact_total") if k in v} | {"ok": v.get("ok", False)}
            for arm, v in c.get("arms", {}).items()
            if isinstance(v, dict)
        },
    }


@app.get("/api/cases")
def cases() -> dict:
    bm = _benchmark()
    return {"stage": bm["stage"], "count": len(bm["cases"]), "cases": [_case_summary(c) for c in bm["cases"]]}


@app.get("/api/cases/{case_id}")
def case_detail(case_id: str) -> dict:
    for c in _benchmark()["cases"]:
        if c["id"].lower() == case_id.lower():
            return c
    raise HTTPException(404, f"unknown case {case_id}")


@app.get("/api/mutation-sites")
def mutation_sites() -> dict:
    sites = [s.public() for s in oracle.list_safe_mutation_sites()]
    return {"count": len(sites), "families": oracle.FAMILIES, "sites": sites}


# ------------------------------------------------------------------------------------------
# Live endpoints
# ------------------------------------------------------------------------------------------


class OracleRequest(BaseModel):
    site_id: str = Field(..., max_length=8)
    new_op: str | None = Field(None, max_length=8)


class PredictRequest(OracleRequest):
    arm: Literal["A", "D"] = "A"
    api_key: str | None = Field(None, max_length=400)


class BacktraceRequest(BaseModel):
    case_id: str = Field(..., max_length=12)
    api_key: str | None = Field(None, max_length=400)


def _site_or_404(site_id: str) -> oracle.MutationSite:
    try:
        return oracle.get_site(site_id)
    except KeyError:
        raise HTTPException(404, f"unknown site {site_id}") from None


@app.post("/api/oracle/run")
def oracle_run(req: OracleRequest, request: Request) -> dict:
    require_oracle()
    _site_or_404(req.site_id)
    ok, _, retry = oracle_limiter.check(client_ip(request))
    if not ok:
        raise HTTPException(429, f"oracle limit reached; retry in {int(retry)} s")
    try:
        res = oracle.run_oracle_for_swap(req.site_id, req.new_op)
    except oracle.UnsafeSwapError as e:
        raise HTTPException(400, str(e)) from None
    out = oracle.public_oracle_result(res)
    out.pop("flipped_idx", None)
    return out


@app.post("/api/live/predict")
def live_predict(req: PredictRequest, request: Request) -> dict:
    from precog import live

    require_oracle()
    site = _site_or_404(req.site_id)
    new_op = req.new_op or site.default_new_op
    if new_op not in site.allowed_ops:
        raise HTTPException(400, f"operator {new_op!r} not allowed at {site.id}; allowed: {site.allowed_ops}")
    key, source = resolve_key(request, req.api_key)
    try:
        res = live.live_predict(req.site_id, new_op, req.arm, api_key=key)
    except oracle.UnsafeSwapError as e:
        raise HTTPException(400, str(e)) from None
    res["key_source"] = source.split(" ")[0]
    res["rate_limit"] = source if source.startswith("server") else None
    return res


@app.post("/api/live/backtrace")
def live_backtrace(req: BacktraceRequest, request: Request) -> dict:
    from precog import backtrace

    require_oracle()
    cid = req.case_id.upper()
    gate_ids = {c["id"] for c in _benchmark()["cases"]}
    site_ids = {s.id for s in oracle.list_safe_mutation_sites()}
    if cid not in gate_ids and cid not in site_ids:
        raise HTTPException(404, f"unknown case {req.case_id}")
    key, source = resolve_key(request, req.api_key)
    try:
        res = backtrace.run_backtrace(cid, api_key=key)
    except (KeyError, ValueError) as e:
        raise HTTPException(400, str(e)) from None
    res["key_source"] = source.split(" ")[0]
    return res

