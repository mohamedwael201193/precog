"""Streaming client for SubQ Savant 1.4 with full per-request receipts.

Every call streams (`stream=True`, `stream_options.include_usage`), requests strict JSON-schema
output, uses `reasoning_effort="low"` and `max_tokens=32000`, omits `temperature`, and sends a
stable `x-session-id` so repeated whole-compiler prompts hit the prefix cache. A call only counts as
complete when the terminal `[DONE]` event was seen.

The API key is only placed in the Authorization header. It is never logged or stored in receipts.
"""

from __future__ import annotations

import json
import threading
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Callable

from . import config

USER_AGENT = "precog/0.1"


def est_cost_usd(prompt_tokens: int | None, cached_tokens: int | None, completion_tokens: int | None) -> float | None:
    """List-price estimate: uncached input $0.10/M, cached input $0.01/M, output (incl. reasoning) $0.50/M."""
    if prompt_tokens is None:
        return None
    cached = cached_tokens or 0
    uncached = max(0, prompt_tokens - cached)
    out = completion_tokens or 0
    return round(
        uncached * config.PRICE_INPUT_PER_M / 1e6 + cached * config.PRICE_CACHED_PER_M / 1e6 + out * config.PRICE_OUTPUT_PER_M / 1e6,
        6,
    )


def new_receipt(label: str, attempt: int, effort: str, request_bytes: int, session_id: str | None) -> dict:
    return {
        "label": label,
        "attempt": attempt,
        "model": config.SUBQ_MODEL,
        "reasoning_effort": effort,
        "session_id": session_id,
        "request_id": None,
        "http_status": None,
        "prompt_tokens": None,
        "cached_tokens": None,
        "completion_tokens": None,
        "reasoning_tokens": None,
        "ttfb_s": None,
        "ttft_s": None,
        "total_s": None,
        "est_cost_usd": None,
        "done_seen": False,
        "finish_reason": None,
        "error": None,
        "request_bytes": request_bytes,
        "started_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


@dataclass
class ChatResult:
    text: str | None
    receipt: dict
    tool_calls: list[dict] = field(default_factory=list)
    attempts: list[dict] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return bool(self.receipt.get("done_seen")) and self.receipt.get("http_status") == 200

    def json(self):
        return json.loads(self.text) if self.text else None


class SavantClient:
    def __init__(
        self,
        api_key: str | None = None,
        session_id: str | None = None,
        url: str | None = None,
        model: str | None = None,
        on_receipt: Callable[[dict], None] | None = None,
        timeout: float = 1500.0,
    ) -> None:
        self._key = (api_key or config.server_api_key() or "").strip()
        if not self._key:
            raise RuntimeError("no SubQ API key configured (set SUBQ_API_KEY or pass api_key)")
        self.session_id = session_id
        self.url = url or config.SUBQ_URL
        self.model = model or config.SUBQ_MODEL
        self.on_receipt = on_receipt
        self.timeout = timeout
        self._lock = threading.Lock()

    def _body(self, messages, schema, effort, tools, schema_name, tool_choice) -> dict:
        body = {
            "model": self.model,
            "messages": messages,
            "stream": True,
            "stream_options": {"include_usage": True},
            "max_tokens": 32000,
            "reasoning_effort": effort,
        }
        if schema is not None:
            body["response_format"] = {
                "type": "json_schema",
                "json_schema": {"name": schema_name, "strict": True, "schema": schema},
            }
        if tools:
            body["tools"] = tools
            body["tool_choice"] = tool_choice
        return body

    def _stream_once(self, data: bytes, rec: dict) -> tuple[str | None, list[dict], str | None]:
        headers = {
            "Authorization": f"Bearer {self._key}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
            "User-Agent": USER_AGENT,
        }
        if self.session_id:
            headers["x-session-id"] = self.session_id
        req = urllib.request.Request(self.url, data=data, headers=headers, method="POST")
        t0 = time.time()
        parts: list[str] = []
        calls: dict[int, dict] = {}
        retry_after = None
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                rec["http_status"] = r.status
                rec["request_id"] = r.headers.get("x-request-id")
                for raw in r:
                    if rec["ttfb_s"] is None:
                        rec["ttfb_s"] = round(time.time() - t0, 3)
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
                        for tc in delta.get("tool_calls") or []:
                            if rec["ttft_s"] is None:
                                rec["ttft_s"] = round(time.time() - t0, 3)
                            slot = calls.setdefault(tc.get("index", 0), {"id": None, "name": "", "arguments": ""})
                            if tc.get("id"):
                                slot["id"] = tc["id"]
                            fn = tc.get("function") or {}
                            if fn.get("name"):
                                slot["name"] += fn["name"]
                            if fn.get("arguments"):
                                slot["arguments"] += fn["arguments"]
                        if ch.get("finish_reason"):
                            rec["finish_reason"] = ch["finish_reason"]
        except urllib.error.HTTPError as e:
            rec["http_status"] = e.code
            rec["request_id"] = e.headers.get("x-request-id")
            retry_after = e.headers.get("retry-after")
            rec["error"] = e.read().decode("utf-8", "replace")[:300]
        except ValueError as e:
            # Header/URL validation errors can echo request headers; never copy their text.
            rec["error"] = f"{type(e).__name__}: invalid request"
        except Exception as e:  # noqa: BLE001 - network failures become receipts
            rec["error"] = f"{type(e).__name__}: {str(e)[:200]}"
        rec["total_s"] = round(time.time() - t0, 3)
        rec["est_cost_usd"] = est_cost_usd(rec["prompt_tokens"], rec["cached_tokens"], rec["completion_tokens"])
        tool_calls = [calls[i] for i in sorted(calls)]
        return ("".join(parts) or None), tool_calls, retry_after

    def chat(
        self,
        messages: list[dict],
        schema: dict | None,
        label: str,
        effort: str = "low",
        tools: list[dict] | None = None,
        max_attempts: int = 4,
        schema_name: str = "precog",
        tool_choice: str = "auto",
    ) -> ChatResult:
        data = json.dumps(self._body(messages, schema, effort, tools, schema_name, tool_choice)).encode("utf-8")
        attempts: list[dict] = []
        text, tool_calls, rec = None, [], {}
        for attempt in range(1, max_attempts + 1):
            rec = new_receipt(label, attempt, effort, len(data), self.session_id)
            text, tool_calls, retry_after = self._stream_once(data, rec)
            ok = rec["http_status"] == 200 and rec["done_seen"] and (text or tool_calls)
            if rec["http_status"] == 200 and not (text or tool_calls) and not rec["error"]:
                rec["error"] = (
                    "finish_reason=length: reasoning used the whole max_tokens budget before any content"
                    if rec["finish_reason"] == "length" else "empty content"
                )
            if ok and schema is not None and text and not tool_calls:
                try:
                    json.loads(text)
                except ValueError:
                    ok = False
                    rec["error"] = "invalid JSON content"
            attempts.append(rec)
            if self.on_receipt:
                with self._lock:
                    self.on_receipt(rec)
            if ok:
                return ChatResult(text, rec, tool_calls, attempts)
            if rec["http_status"] in (400, 401, 402, 403, 404, 422) or attempt == max_attempts:
                break
            wait = float(retry_after) if retry_after else min(5 * 2**attempt, 60)
            time.sleep(wait)
        return ChatResult(None, rec, [], attempts)


def receipt_problems(rec: dict) -> list[str]:
    """Offline integrity check for one frozen receipt."""
    problems = []
    if rec.get("http_status") != 200:
        problems.append(f"http_status={rec.get('http_status')}")
    if not rec.get("done_seen"):
        problems.append("stream [DONE] not seen")
    rid = rec.get("request_id")
    if not rid or not str(rid).startswith("req_"):
        problems.append("missing x-request-id")
    for k in ("prompt_tokens", "completion_tokens"):
        if not isinstance(rec.get(k), int) or rec[k] <= 0:
            problems.append(f"bad {k}")
    if isinstance(rec.get("cached_tokens"), int) and isinstance(rec.get("prompt_tokens"), int):
        if rec["cached_tokens"] > rec["prompt_tokens"]:
            problems.append("cached_tokens > prompt_tokens")
    if rec.get("finish_reason") not in ("stop", "tool_calls"):
        problems.append(f"finish_reason={rec.get('finish_reason')}")
    return problems
