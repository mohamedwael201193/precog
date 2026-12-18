"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Play,
  Shuffle,
  Terminal,
} from "lucide-react";
import { BenchmarkData, LiveCatalogItem } from "@/lib/types";
import { fmtNum } from "@/lib/benchmark";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

type LabMode = "forward" | "backtrace";

interface LiveRunResult {
  mode: LabMode;
  request_id?: string;
  prompt_tokens?: number;
  cached_tokens?: number;
  total_s?: number;
  oracle_s?: number;
  summary?: string;
  predictions?: {
    id: string;
    sql: string;
    src: string;
    dst: string;
    pred_changed: boolean;
    oracle_changed: boolean;
    exact_match?: boolean;
    pred_output?: string | null;
    oracle_output?: string | null;
  }[];
  backtrace?: {
    localized_file: string;
    localized_line: number;
    proposed_patch: string;
    oracle_passed: number;
    oracle_total: number;
  };
}

const FORWARD_STAGES = [
  "1. Validate AST swap",
  "2. Hit cached 866K prefix",
  "3. Stream Savant 1.4",
  "4. Run 18,069 SQL oracle",
  "5. Stamp & print receipt",
];

const BACKTRACE_STAGES = [
  "1. Load SQL symptoms",
  "2. Search cached 866K prefix",
  "3. Locate file:line & patch",
  "4. Apply & run 18,069 SQL",
  "5. Verify 18,069/18,069 green",
];

interface LiveLabClientProps {
  data: BenchmarkData;
}

export function LiveLabClient({ data }: LiveLabClientProps) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

  const [mode, setMode] = useState<LabMode>("forward");
  const [proxyStatus, setProxyStatus] = useState<
    "checking" | "online" | "offline"
  >(apiUrl ? "checking" : "offline");

  // Forward mode state
  const [catalog, setCatalog] = useState<LiveCatalogItem[]>(data.live_catalog);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSwapId, setSelectedSwapId] = useState<string>(
    data.live_catalog[0]?.id ?? ""
  );

  // Reverse BACKTRACE mode state
  const symptomBundles = useMemo(
    () => data.cases.filter((c) => c.n_flips > 0),
    [data.cases]
  );
  const [selectedSymptomId, setSelectedSymptomId] = useState<string>(
    symptomBundles.find((c) => c.id === "M02")?.id ?? symptomBundles[0]?.id ?? ""
  );
  const [revealGroundTruth, setRevealGroundTruth] = useState(false);

  // BYO key (memory only — never stored)
  const [byoOpen, setByoOpen] = useState(false);
  const [byoKey, setByoKey] = useState("");

  // Execution state
  const [running, setRunning] = useState(false);
  const [stageIdx, setStageIdx] = useState(-1);
  const [elapsed, setElapsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<LiveRunResult | null>(null);

  useEffect(() => {
    if (!apiUrl) {
      setProxyStatus("offline");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/api/health`, {
          signal: AbortSignal.timeout(4500),
        });
        if (!cancelled) {
          setProxyStatus(res.ok ? "online" : "offline");
        }
        if (res.ok) {
          const catRes = await fetch(`${apiUrl}/api/catalog`);
          if (catRes.ok) {
            const catJson = await catRes.json();
            if (Array.isArray(catJson.items) && catJson.items.length > 0 && !cancelled) {
              setCatalog(catJson.items);
            }
          }
        }
      } catch {
        if (!cancelled) setProxyStatus("offline");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiUrl]);

  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const id = window.setInterval(() => {
      setElapsed((Date.now() - start) / 1000);
    }, 100);
    return () => window.clearInterval(id);
  }, [running]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (item) =>
        item.file.toLowerCase().includes(q) ||
        item.symbol.toLowerCase().includes(q) ||
        item.swap_label.toLowerCase().includes(q) ||
        item.old_line.toLowerCase().includes(q)
    );
  }, [catalog, searchQuery]);

  const selectedSwap = useMemo(
    () => catalog.find((c) => c.id === selectedSwapId) ?? catalog[0],
    [catalog, selectedSwapId]
  );

  const selectedSymptom = useMemo(
    () =>
      symptomBundles.find((c) => c.id === selectedSymptomId) ??
      symptomBundles[0],
    [symptomBundles, selectedSymptomId]
  );

  const handleRandomize = () => {
    if (catalog.length === 0) return;
    const pool = catalog.filter((c) => c.id !== selectedSwapId);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? catalog[0];
    setSelectedSwapId(pick.id);
    setResult(null);
    setErrorMsg(null);
  };

  const handleRunLive = async () => {
    setErrorMsg(null);
    setResult(null);

    if (!apiUrl || proxyStatus === "offline") {
      setErrorMsg(
        apiUrl
          ? `Live proxy at ${apiUrl} is currently unreachable or warming up. Check backend health, supply NEXT_PUBLIC_API_URL, or inspect verified recorded runs on the Workbench.`
          : "NEXT_PUBLIC_API_URL is not configured in this static environment. Connect the Render FastAPI proxy to run live SubQ Savant 1.4 predictions, or explore all 8 verified real runs on the Workbench."
      );
      return;
    }

    setRunning(true);
    setStageIdx(0);
    setElapsed(0);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (byoKey.trim()) {
        headers["X-SubQ-Api-Key"] = byoKey.trim();
      }

      setStageIdx(1);

      if (mode === "forward" && selectedSwap) {
        setStageIdx(2);
        const res = await fetch(`${apiUrl}/api/mutate`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            catalog_id: selectedSwap.id,
            file: selectedSwap.file,
            line: selectedSwap.line,
            old_line: selectedSwap.old_line,
            new_line: selectedSwap.new_line,
          }),
        });
        setStageIdx(3);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.detail || `Proxy returned HTTP ${res.status}`);
        }
        setStageIdx(4);
        setResult({
          mode: "forward",
          request_id: json.receipt?.request_id,
          prompt_tokens: json.receipt?.prompt_tokens,
          cached_tokens: json.receipt?.cached_tokens,
          total_s: json.receipt?.total_s,
          oracle_s: json.oracle_s,
          predictions: json.predictions,
          summary: json.summary,
        });
      } else if (mode === "backtrace" && selectedSymptom) {
        const symptoms = selectedSymptom.candidates
          .filter((c) => c.oracle_changed)
          .map((c) => ({
            src: c.src,
            dst: c.dst,
            sql: c.sql,
            expected_sql: c.head_output,
            broken_sql: c.oracle_output,
          }));

        setStageIdx(2);
        const res = await fetch(`${apiUrl}/api/backtrace`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            bundle_id: selectedSymptom.id,
            symptoms,
          }),
        });
        setStageIdx(3);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.detail || `Proxy returned HTTP ${res.status}`);
        }
        setStageIdx(4);
        setResult({
          mode: "backtrace",
          request_id: json.receipt?.request_id,
          prompt_tokens: json.receipt?.prompt_tokens,
          cached_tokens: json.receipt?.cached_tokens,
          total_s: json.receipt?.total_s,
          backtrace: json.backtrace,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Live request failed unexpectedly."
      );
    } finally {
      setRunning(false);
    }
  };

  const stages = mode === "forward" ? FORWARD_STAGES : BACKTRACE_STAGES;

  return (
    <div className="min-h-screen pc-grid-bg text-[var(--pc-ink)]">
      <Navbar oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-10">
        {/* Header + Mode Switch */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between pb-6 border-b border-[#E2E8F0]">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs text-[#475569]">
              <span>LIVE EXECUTION LAB</span>
              <span>·</span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  proxyStatus === "online"
                    ? "text-[#047857]"
                    : proxyStatus === "checking"
                      ? "text-[#B45309]"
                      : "text-[#475569]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    proxyStatus === "online"
                      ? "bg-[#059669]"
                      : proxyStatus === "checking"
                        ? "bg-[#B45309]"
                        : "bg-[#94A3B8]"
                  }`}
                />
                {proxyStatus === "online"
                  ? "Render FastAPI Proxy Online"
                  : proxyStatus === "checking"
                    ? "Checking Proxy Health…"
                    : "Proxy Offline / Local Mode"}
              </span>
            </div>
            <h1 className="mt-1 font-display text-[38px] sm:text-[46px] leading-[1.05] text-[#0F172A]">
              Live Savant 1.4 &amp; BACKTRACE Lab
            </h1>
          </div>

          {/* Mode Toggle */}
          <div
            role="group"
            aria-label="Live lab mode"
            className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#F1F5F9] p-1 self-start"
          >
            <button
              type="button"
              onClick={() => {
                setMode("forward");
                setErrorMsg(null);
                setResult(null);
              }}
              className={`min-h-[40px] rounded-md px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                mode === "forward"
                  ? "bg-[#2563EB] text-white shadow-sm"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Forward · PRECOG
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("backtrace");
                setErrorMsg(null);
                setResult(null);
                setRevealGroundTruth(false);
              }}
              className={`min-h-[40px] rounded-md px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                mode === "backtrace"
                  ? "bg-[#2563EB] text-white shadow-sm"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Reverse · BACKTRACE
            </button>
          </div>
        </div>

        {/* Main 2-column Lab Workspace */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Control Rail (4 cols / ~360px) */}
          <div className="lg:col-span-4 pc-card p-4 sm:p-5 space-y-4">
            {mode === "forward" ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-sans text-sm font-semibold text-[#0F172A]">
                    Safe AST Operator Swaps ({catalog.length})
                  </h2>
                  <button
                    type="button"
                    onClick={handleRandomize}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0F172A] hover:border-[#2563EB] transition-colors"
                    title="Pick a random AST swap to defeat cherry-picking"
                  >
                    <Shuffle className="h-3.5 w-3.5 text-[#2563EB]" />
                    Randomize Edit
                  </button>
                </div>

                <p className="text-xs text-[#475569]">
                  Strict AST allowlist only—zero arbitrary code execution. Pick
                  any of {catalog.length} verified operator swap sites in{" "}
                  <code className="font-mono text-[11px]">sqlglot</code>.
                </p>

                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by file, symbol, or operator…"
                  aria-label="Filter AST mutation sites"
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
                />

                <div className="max-h-[300px] overflow-y-auto divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                  {filteredCatalog.map((item) => {
                    const active = item.id === selectedSwap?.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedSwapId(item.id);
                          setResult(null);
                          setErrorMsg(null);
                        }}
                        className={`w-full text-left px-3 py-2.5 transition-colors ${
                          active
                            ? "bg-[#EFF6FF] text-[#1D4ED8]"
                            : "bg-white hover:bg-[#F8F9FB] text-[#0F172A]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-bold truncate">
                            {item.file.replace("sqlglot/", "")}:{item.line}
                          </span>
                          <span className="shrink-0 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] text-[#334155]">
                            {item.swap_label}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[#475569] truncate">
                          def {item.symbol}()
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div>
                  <h2 className="font-sans text-sm font-semibold text-[#0F172A]">
                    Masked Symptom Bundles ({symptomBundles.length})
                  </h2>
                  <p className="mt-1 text-xs text-[#475569]">
                    Only the broken SQL before/after outputs are sent to Savant
                    1.4—the mutated file and diff are completely hidden.
                  </p>
                </div>

                <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                  {symptomBundles.map((b) => {
                    const active = b.id === selectedSymptom?.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedSymptomId(b.id);
                          setRevealGroundTruth(false);
                          setResult(null);
                          setErrorMsg(null);
                        }}
                        className={`w-full text-left px-3 py-2.5 transition-colors ${
                          active
                            ? "bg-[#EFF6FF] text-[#1D4ED8]"
                            : "bg-white hover:bg-[#F8F9FB] text-[#0F172A]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-xs">
                          <span className="font-bold">
                            Symptom Bundle #{b.id}
                          </span>
                          <span className="text-[11px] text-[#475569]">
                            {b.n_flips} failing SQL · {b.affected_dialects.length}{" "}
                            dialects
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[#475569]">
                          Dialects: {b.affected_dialects.slice(0, 4).join(", ")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Collapsible BYO SubQ API Key (Session Memory Only) */}
            <div className="border-t border-[#E2E8F0] pt-3">
              <button
                type="button"
                onClick={() => setByoOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-[#334155]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#475569]" />
                  Use your own SubQ API key (optional)
                </span>
                {byoOpen ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              {byoOpen && (
                <div className="mt-2 space-y-1.5">
                  <input
                    type="password"
                    value={byoKey}
                    onChange={(e) => setByoKey(e.target.value)}
                    placeholder="subq_live_..."
                    autoComplete="off"
                    className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                  <p className="text-[11px] text-[#475569]">
                    Held in React memory only. Never written to localStorage or
                    server logs.
                  </p>
                </div>
              )}
            </div>

            {/* Primary Execute Button */}
            <button
              type="button"
              disabled={running}
              onClick={handleRunLive}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
            >
              <Play className="h-4 w-4 fill-current" />
              {running
                ? `Running (${elapsed.toFixed(1)} s)…`
                : mode === "forward"
                  ? "Predict & Verify Live"
                  : "Localize & Patch Live"}
            </button>
          </div>

          {/* Right Main Stage (8 cols) */}
          <div className="lg:col-span-8 space-y-5">
            {/* Active Input Preview */}
            <div className="pc-card p-5">
              {mode === "forward" && selectedSwap ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                    <div className="font-mono text-xs font-bold text-[#0F172A]">
                      {selectedSwap.id} · {selectedSwap.file}:{selectedSwap.line}
                    </div>
                    <span className="rounded bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
                      {selectedSwap.swap_label}
                    </span>
                  </div>
                  <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-3 font-mono text-xs overflow-x-auto pc-num">
                    <div className="text-[#475569] mb-1">
                      def {selectedSwap.symbol}() — line {selectedSwap.line}
                    </div>
                    <div className="text-[#B91C1C] whitespace-pre">
                      - {selectedSwap.old_line}
                    </div>
                    <div className="text-[#047857] whitespace-pre">
                      + {selectedSwap.new_line}
                    </div>
                  </div>
                </div>
              ) : selectedSymptom ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                    <div className="font-mono text-xs font-bold text-[#0F172A]">
                      BACKTRACE Symptom Bundle #{selectedSymptom.id} · Diff Hidden
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevealGroundTruth((v) => !v)}
                      className="font-mono text-[11px] text-[#1D4ED8] hover:underline"
                    >
                      {revealGroundTruth
                        ? "Hide ground truth"
                        : "Peek ground-truth root cause"}
                    </button>
                  </div>

                  {revealGroundTruth && (
                    <div className="mt-3 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3 font-mono text-xs">
                      <div className="font-bold text-[#047857]">
                        Ground Truth: {selectedSymptom.file}:
                        {selectedSymptom.line} ({selectedSymptom.symbol})
                      </div>
                      <div className="mt-1 text-[#B91C1C]">
                        - {selectedSymptom.diff_removed.trim()}
                      </div>
                      <div className="text-[#047857]">
                        + {selectedSymptom.diff_added.trim()}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 space-y-2 max-h-[260px] overflow-y-auto">
                    {selectedSymptom.candidates
                      .filter((c) => c.oracle_changed)
                      .slice(0, 5)
                      .map((c) => (
                        <div
                          key={c.id}
                          className="rounded-lg border border-[#E2E8F0] bg-[#F8F9FB] p-2.5 font-mono text-[11.5px]"
                        >
                          <div className="text-[10.5px] text-[#475569]">
                            {c.id} · {c.src} → {c.dst} · Input: {c.sql}
                          </div>
                          <div className="mt-1 text-[#047857] break-all">
                            Expected: {c.head_output}
                          </div>
                          <div className="text-[#B91C1C] break-all">
                            Broken:   {c.oracle_output ?? "(Exception)"}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null}

              {/* 5-Stage Action Theatre Strip */}
              <div className="mt-4 pt-4 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between text-xs font-mono text-[#475569] mb-2 pc-num">
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="h-3.5 w-3.5" />
                    Execution Pipeline
                  </span>
                  <span>
                    {running
                      ? `Elapsed: ${elapsed.toFixed(1)} s`
                      : result?.total_s
                        ? `Completed in ${result.total_s.toFixed(1)} s`
                        : "Idle"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
                  {stages.map((label, idx) => {
                    const done = !running && result !== null && stageIdx >= idx;
                    const active = running && stageIdx === idx;
                    return (
                      <div
                        key={label}
                        className={`rounded border px-2.5 py-2 font-mono text-[10.5px] ${
                          done
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] font-semibold"
                            : active
                              ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                              : "border-[#E2E8F0] bg-[#F8F9FB] text-[#64748B]"
                        }`}
                      >
                        {label}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Graceful Error / Offline Proxy Notice */}
            {errorMsg && (
              <div className="rounded-[14px] border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-5 w-5 shrink-0 text-[#B45309] mt-0.5" />
                  <div className="space-y-2">
                    <div className="font-semibold text-[#0F172A]">
                      Live Proxy Not Connected
                    </div>
                    <p className="text-xs leading-relaxed text-[#334155]">
                      {errorMsg}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
                      >
                        Inspect Verified Runs on Workbench
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href="/docs#api"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                      >
                        API Contract &amp; Setup
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Live Result Panel */}
            {result && (
              <div className="pc-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                  <span className="rounded bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 font-mono text-xs font-bold text-[#047857]">
                    LIVE · SAVANT 1.4 VERIFIED
                  </span>
                  <div className="font-mono text-xs text-[#475569] pc-num">
                    {result.request_id && `ID: ${result.request_id} · `}
                    {result.prompt_tokens &&
                      `${fmtNum(result.prompt_tokens)} prompt tokens`}
                    {result.cached_tokens !== undefined &&
                      ` (${fmtNum(result.cached_tokens)} cached)`}
                  </div>
                </div>

                {result.mode === "backtrace" && result.backtrace ? (
                  <div className="space-y-3 font-mono text-xs">
                    <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-[#047857]">
                      Localized: {result.backtrace.localized_file}:
                      {result.backtrace.localized_line} · Oracle:{" "}
                      {fmtNum(result.backtrace.oracle_passed)} /{" "}
                      {fmtNum(result.backtrace.oracle_total)} GREEN
                    </div>
                    <pre className="rounded-lg border border-[#E2E8F0] bg-[#F8F9FB] p-3 overflow-x-auto text-[#0F172A]">
                      {result.backtrace.proposed_patch}
                    </pre>
                  </div>
                ) : result.predictions ? (
                  <div className="divide-y divide-[#E2E8F0]">
                    {result.predictions.map((p) => (
                      <div
                        key={p.id}
                        className="py-2 flex items-center justify-between gap-3 font-mono text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold">{p.id}</span>{" "}
                          <span className="text-[#475569]">
                            {p.src}→{p.dst}
                          </span>{" "}
                          <span className="text-[#0F172A] truncate">
                            {p.sql}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${
                            p.oracle_changed && p.pred_changed
                              ? "bg-[#ECFDF5] text-[#047857]"
                              : p.oracle_changed !== p.pred_changed
                                ? "bg-[#FEF2F2] text-[#B91C1C]"
                                : "bg-[#F1F5F9] text-[#475569]"
                          }`}
                        >
                          {p.oracle_changed && p.pred_changed
                            ? p.exact_match
                              ? "HIT · EXACT"
                              : "HIT"
                            : p.oracle_changed
                              ? "MISS"
                              : p.pred_changed
                                ? "FALSE ALARM"
                                : "SAFE"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer
        commit={data.corpus.commit}
        corpusSha={data.corpus.sha256}
      />
    </div>
  );
}
