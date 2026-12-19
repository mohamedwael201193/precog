"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Play,
  RotateCcw,
} from "lucide-react";
import { BenchmarkData, PrecogCandidate } from "@/lib/types";
import { fmtNum, fmtPct } from "@/lib/benchmark";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { DialectWheel } from "./DialectWheel";
import { ShearToggle } from "./ShearToggle";
import { ThermalReceipt } from "./ThermalReceipt";
import { JudgeTour, TOUR_STEPS } from "./JudgeTour";
import { HeroSimulationStage } from "./HeroSimulationStage";
import { GrepVsWholeCompilerSim } from "./GrepVsWholeCompilerSim";
import { IsometricCompilerMonolith } from "./IsometricCompilerMonolith";
import {
  GlyphExact,
  GlyphHit,
  GlyphMiss,
  GlyphNoPath,
} from "./StatusGlyphs";

type FilterMode = "all" | "deep" | "flips" | "decoys";


interface PrecogWorkbenchProps {
  data: BenchmarkData;
}

export function PrecogWorkbench({ data }: PrecogWorkbenchProps) {
  const defaultCase =
    data.cases.find((c) => c.id === "M02") ?? data.cases[0];

  const [activeCaseId, setActiveCaseId] = useState<string>(defaultCase.id);
  const [sheared, setSheared] = useState<boolean>(false);
  const [metricScope, setMetricScope] = useState<"case" | "aggregate">("aggregate");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [selectedDialect, setSelectedDialect] = useState<string | null>(null);
  const [expandedCandId, setExpandedCandId] = useState<string | null>(null);

  // Action Theatre state
  const [oracleRunning, setOracleRunning] = useState<boolean>(false);
  const [oracleStage, setOracleStage] = useState<number>(-1);
  const [oracleElapsed, setOracleElapsed] = useState<number>(0);
  const [oracleStamped, setOracleStamped] = useState<boolean>(false);
  const [receiptKey, setReceiptKey] = useState<number>(0);

  // 6-Step Judge Tour state
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [tourStep, setTourStep] = useState<number>(0);

  const timersRef = useRef<number[]>([]);

  const activeCase = useMemo(
    () => data.cases.find((c) => c.id === activeCaseId) ?? data.cases[0],
    [data.cases, activeCaseId]
  );

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const oracleStages = useMemo(
    () => [
      "1. Apply 1-line diff",
      `2. Execute ${fmtNum(data.corpus.oracle_cases)} SQL behaviors`,
      "3. Diff vs HEAD",
      "4. Stamp verdicts",
    ],
    [data.corpus.oracle_cases]
  );


  const handleSelectCase = (id: string) => {
    clearTimers();
    setActiveCaseId(id);
    setSelectedDialect(null);
    setExpandedCandId(null);
    setOracleRunning(false);
    setOracleStage(-1);
    setOracleElapsed(0);
    setOracleStamped(false);
    setReceiptKey((k) => k + 1);
  };

  const runOracleReplay = () => {
    clearTimers();
    setOracleRunning(true);
    setOracleStamped(false);
    setOracleStage(0);
    setOracleElapsed(0.2);

    const schedule: [number, () => void][] = [
      [350, () => { setOracleStage(1); setOracleElapsed(1.4); }],
      [850, () => { setOracleStage(2); setOracleElapsed(3.2); }],
      [1300, () => { setOracleStage(3); setOracleElapsed(data.corpus.oracle_runtime_s); }],
      [
        1650,
        () => {
          setOracleRunning(false);
          setOracleStamped(true);
          setReceiptKey((k) => k + 1);
        },
      ],
    ];
    for (const [ms, fn] of schedule) {
      timersRef.current.push(window.setTimeout(fn, ms));
    }
  };

  const applyTourStep = (idx: number) => {
    setTourStep(idx);
    const step = TOUR_STEPS[idx];
    if (!step) return;
    if (step.action.selectCaseId && step.action.selectCaseId !== activeCaseId) {
      handleSelectCase(step.action.selectCaseId);
    }
    if (step.action.setSheared !== undefined) {
      setSheared(step.action.setSheared);
    }
    if (step.action.triggerOracle) {
      runOracleReplay();
    }
    if (step.action.scrollToId) {
      const el = document.getElementById(step.action.scrollToId);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const filteredCandidates = useMemo(() => {
    return activeCase.candidates.filter((c) => {
      if (selectedDialect && c.dst !== selectedDialect && c.src !== selectedDialect) {
        return false;
      }
      if (filterMode === "deep") return c.is_deep;
      if (filterMode === "flips") return c.oracle_changed;
      if (filterMode === "decoys") return c.is_coverage_decoy;
      return true;
    });
  }, [activeCase.candidates, filterMode, selectedDialect]);

  const armA = data.arms.A;
  const armD = data.arms.D;

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const renderVerdictBadge = (c: PrecogCandidate) => {
    const pred = sheared ? c.arm_d : c.arm_a;

    if (!oracleStamped) {
      if (sheared && c.oracle_changed && !pred.pred_changed) {
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#71717A]">
            <GlyphNoPath className="w-3 h-3" />
            NO LEXICAL PATH
          </span>
        );
      }
      if (pred.pred_changed) {
        return (
          <span className="inline-flex items-center rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
            PREDICTED FLIP
          </span>
        );
      }
      return (
        <span className="inline-flex items-center rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#71717A]">
          PREDICTED SAFE
        </span>
      );
    }

    if (c.oracle_changed && pred.pred_changed) {
      return (
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#047857]">
            <GlyphHit className="w-3 h-3" />
            HIT
          </span>
          {pred.exact_match && (
            <span className="inline-flex items-center gap-0.5 rounded bg-[#047857] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
              <GlyphExact className="w-3 h-3" />
              EXACT
            </span>
          )}
        </div>
      );
    }
    if (c.oracle_changed && !pred.pred_changed) {
      return sheared ? (
        <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B91C1C]">
          <GlyphNoPath className="w-3 h-3" />
          MISS · NO LEXICAL PATH
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B91C1C]">
          <GlyphMiss className="w-3 h-3" />
          MISS
        </span>
      );
    }
    if (!c.oracle_changed && pred.pred_changed) {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B91C1C]">
          FALSE ALARM
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#71717A]">
        DECOY SAFE
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#09090B]">
      <Navbar floating oracleCases={data.corpus.oracle_cases} />

      {/* =====================================================================
          SECTION 1: INTERACTIVE HERO WITH LIVING MINI-SIMULATOR
         ===================================================================== */}
      <HeroSimulationStage
        oracleCases={data.corpus.oracle_cases}
        promptTokens={data.ribbon.prompt_tokens_full}
        cacheHitPct={armA.warm_cache_pct * 100}
        dialectCount={data.dialects.length}
        corpusFiles={data.corpus.files}
      />

      {/* =====================================================================
          SECTION 2: PROOF STRIP — 3 GLANCEABLE KPI CARDS (BRIGHT ALABASTER)
         ===================================================================== */}
      <section className="bg-[#FAF9F6] pt-8 pb-16 lg:pt-12 lg:pb-20">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                label: "F1 Score",
                value: fmtPct(armA.overall.f1),
                desc: `Aggregate F1 across ${fmtNum(data.corpus.oracle_cases)} oracle behaviors in a single 866K-token pass.`,
              },
              {
                label: "Exact SQL",
                value: `${armA.exact_non_exc_hits} / ${armA.exact_non_exc_total}`,
                desc: `Byte-identical predicted SQL outputs. 128K retrieval manages ${armD.exact_non_exc_hits}.`,
              },
              {
                label: "Prefix Cache",
                value: fmtPct(armA.warm_cache_pct),
                desc: `Warm cache over ${fmtNum(data.ribbon.prompt_tokens_full)} prompt tokens. The same prefix serves forward and reverse modes.`,
              },
            ].map((kpi, i) => (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.15 }}
                transition={{ duration: 0.5, delay: i * 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-xl border border-[#E4E4E7] bg-white p-6 shadow-[var(--pc-shadow-card)]"
              >
                <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
                  {kpi.label}
                </div>
                <div className="mt-2 font-sans text-[44px] sm:text-[48px] font-bold leading-none tracking-[-0.03em] text-[#09090B] pc-num">
                  {kpi.value}
                </div>
                <p className="mt-3 text-[15px] leading-relaxed text-[#71717A]">
                  {kpi.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: INTERACTIVE WORKBENCH (BRIGHT EDITORIAL INSTRUMENT SURFACE)
         ===================================================================== */}
      <section
        id="workbench"
        className="scroll-mt-20 bg-[#F5F3EE] border-y border-[#E4E4E7] py-16 lg:py-24"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
          <div className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-[700px]">
              <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
                The Workbench
              </div>
              <h2 className="mt-2 font-sans text-[28px] sm:text-[36px] lg:text-[40px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#09090B]">
                One edit, 31 dialects, every verdict on screen.
              </h2>
              <p className="mt-3 text-[15px] sm:text-base leading-[1.6] text-[#3F3F46]">
                Pick a 1-line mutation. See the predicted SQL changes across
                every affected dialect. Run the oracle to stamp ground truth.
                Toggle 128K to watch context starvation miss what whole-compiler
                reading catches.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <span className="rounded-full border border-[#E4E4E7] bg-white px-3.5 py-1.5 font-mono text-xs text-[#3F3F46] pc-num">
                {data.cases.length} DEEP Mutants · Zero API Key
              </span>
              <button
                type="button"
                onClick={() => {
                  setTourOpen(true);
                  applyTourStep(0);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#09090B] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
              >
                <Compass className="h-3.5 w-3.5 text-[#1D4ED8]" />
                6-Step Judge Tour
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[var(--pc-shadow-panel)] overflow-hidden">
            {/* Case Selector Rail */}
            <div className="border-b border-[#E4E4E7] bg-[#FAF9F6] px-4 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                {data.cases.map((c) => {
                  const isActive = c.id === activeCase.id;
                  const dLoss =
                    c.arm_a_summary.overall.tp > c.arm_d_summary.overall.tp;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectCase(c.id)}
                      className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs transition-all pc-num ${
                        isActive
                          ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                          : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#D4D4D8] hover:text-[#09090B]"
                      }`}
                    >
                      <span>{c.id}</span>
                      <span className="text-[11px] opacity-75 hidden sm:inline">
                        {c.file.split("/").pop()}:{c.line}
                      </span>
                      {dLoss && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]"
                          title="Whole Compiler outperforms 128K Grep"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1-Line Diff Strip + Shear Toggle Bar */}
            <div className="border-b border-[#E4E4E7] px-4 py-4 sm:px-6 space-y-3.5 bg-white">
              <div className="rounded-xl border border-[#E4E4E7] bg-[#F0EEEA] px-4 py-3 font-mono text-xs overflow-x-auto pc-num">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#71717A]">
                  <span>
                    {activeCase.file}:{activeCase.line}
                    {activeCase.symbol ? ` · def ${activeCase.symbol}()` : ""}
                  </span>
                  <span>
                    {activeCase.n_flips} oracle flips ({activeCase.n_deep_flips}{" "}
                    DEEP) · {activeCase.affected_dialects.length} dialects
                  </span>
                </div>
                <div className="text-[#B91C1C] font-medium whitespace-pre">
                  - {activeCase.diff_removed.trim()}
                </div>
                <div className="text-[#047857] font-medium whitespace-pre">
                  + {activeCase.diff_added.trim()}
                </div>
              </div>

              <ShearToggle
                sheared={sheared}
                onChange={setSheared}
                metricScope={metricScope}
                onScopeChange={setMetricScope}
                totalCases={data.cases.length}
              />
            </div>

            {/* Split Workspace: Astrolabe (Left) + Action Theatre (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Bright Architectural Astrolabe & Hop Chain */}
              <div className="lg:col-span-6 p-5 sm:p-6 lg:border-r border-b lg:border-b-0 border-[#E4E4E7] bg-white">
                <DialectWheel
                  data={data}
                  activeCase={activeCase}
                  sheared={sheared}
                  oracleStamped={oracleStamped}
                  metricScope={metricScope}
                  selectedDialect={selectedDialect}
                  onSelectDialect={setSelectedDialect}
                />

                {/* Causal Hop Chain */}
                <div className="mt-4 pt-4 border-t border-[#E4E4E7]">
                  <div className="text-xs font-medium text-[#71717A] mb-2">
                    Predicted causal hops
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    {activeCase.hops.map((hop, idx) => (
                      <React.Fragment key={`${hop.file}-${hop.line}-${idx}`}>
                        <span
                          className={`rounded-lg border px-2.5 py-1 ${
                            hop.is_dispatch
                              ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                              : "border-[#E4E4E7] bg-[#FAF9F6] text-[#09090B]"
                          }`}
                        >
                          {hop.label}
                        </span>
                        {idx < activeCase.hops.length - 1 && (
                          <span className="text-[#A1A1AA]">→</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Action Theatre & Stamped Candidates */}
              <div className="lg:col-span-6 p-5 sm:p-6 flex flex-col bg-[#FAF9F6]/60">
                {/* Oracle Trigger Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#E4E4E7]">
                  <button
                    type="button"
                    disabled={oracleRunning}
                    onClick={runOracleReplay}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-mono font-bold tracking-wide text-white hover:bg-[#1E40AF] disabled:opacity-60 transition-colors"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {oracleRunning
                      ? "EXECUTING ORACLE…"
                      : `RUN ORACLE (${fmtNum(data.corpus.oracle_cases)} SQL)`}
                  </button>

                  <div className="flex items-center gap-2 font-mono text-xs text-[#71717A] pc-num">
                    {oracleRunning || oracleStamped ? (
                      <span className="font-semibold text-[#047857]">
                        Recorded oracle · {oracleElapsed.toFixed(1)} s
                      </span>
                    ) : (
                      <span>{data.corpus.oracle_runtime_s} s deterministic replay</span>
                    )}
                    {oracleStamped && (
                      <button
                        type="button"
                        onClick={() => {
                          setOracleStamped(false);
                          setOracleStage(-1);
                          setOracleElapsed(0);
                        }}
                        aria-label="Reset oracle stamps"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#D4D4D8] hover:text-[#09090B]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 4-Stage Named Progress Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 py-3 border-b border-[#E4E4E7]">
                  {oracleStages.map((label, idx) => {
                    const done = oracleStamped || oracleStage > idx;
                    const active = oracleRunning && oracleStage === idx;
                    return (
                      <div
                        key={label}
                        className={`rounded-lg border px-2 py-1.5 font-mono text-[10.5px] transition-colors ${
                          done
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] font-semibold"
                            : active
                              ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                              : "border-[#E4E4E7] bg-[#F4F4F5] text-[#71717A]"
                        }`}
                      >
                        {label}
                      </div>
                    );
                  })}
                </div>

                {/* Filter Chips */}
                <div className="flex flex-wrap items-center gap-1.5 py-3">
                  {(
                    [
                      ["all", `All ${activeCase.candidates.length}`],
                      [
                        "deep",
                        `DEEP Only (${activeCase.candidates.filter((c) => c.is_deep).length})`,
                      ],
                      ["flips", `Flips Only (${activeCase.n_flips})`],
                      [
                        "decoys",
                        `Coverage Decoys (${activeCase.candidates.filter((c) => c.is_coverage_decoy).length})`,
                      ],
                    ] as [FilterMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFilterMode(mode)}
                      className={`min-h-[32px] rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
                        filterMode === mode
                          ? "border-[#09090B] bg-[#09090B] text-white font-semibold"
                          : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#D4D4D8] hover:text-[#09090B]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Scrollable Candidate Verdict Ledger */}
                <div className="flex-1 max-h-[460px] overflow-y-auto divide-y divide-[#E4E4E7] rounded-xl border border-[#E4E4E7] bg-white">
                  {filteredCandidates.map((cand, idx) => {
                    const isExpanded = expandedCandId === cand.id;
                    const activePred = sheared ? cand.arm_d : cand.arm_a;

                    return (
                      <motion.div
                        key={`${activeCase.id}-${cand.id}`}
                        initial={
                          oracleStamped
                            ? { opacity: 0.65, scale: 0.99 }
                            : false
                        }
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          duration: 0.24,
                          delay: oracleStamped ? Math.min(idx * 0.03, 0.45) : 0,
                        }}
                        className="px-2 py-2"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCandId(isExpanded ? null : cand.id)
                          }
                          className="w-full text-left flex items-start justify-between gap-2 hover:bg-[#FAF9F6] rounded-lg px-2 py-1.5 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                              <span className="font-bold text-[#09090B]">
                                {cand.id}
                              </span>
                              <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[#3F3F46]">
                                {cand.src} → {cand.dst}
                              </span>
                              {cand.is_deep && (
                                <span className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                  DEEP
                                </span>
                              )}
                              {cand.bm25_rank !== null &&
                                cand.bm25_rank !== undefined && (
                                  <span className="text-[10px] text-[#71717A]">
                                    BM25 #{cand.bm25_rank}
                                  </span>
                                )}
                            </div>
                            <div className="mt-1 truncate font-mono text-xs text-[#3F3F46]">
                              {cand.sql}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {renderVerdictBadge(cand)}
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-[#71717A]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-[#71717A]" />
                            )}
                          </div>
                        </button>

                        {/* Expandable SQL Byte-Diff Viewer */}
                        {isExpanded && (
                          <div className="mt-2 mx-1.5 rounded-xl border border-[#E4E4E7] bg-[#F5F3EE] p-3.5 font-mono text-[11.5px] space-y-2.5">
                            <div>
                              <div className="text-[10px] font-sans font-medium text-[#71717A] mb-1">
                                Input SQL ({cand.src} → {cand.dst})
                              </div>
                              <div className="rounded-lg bg-white border border-[#E4E4E7] px-3 py-2 text-[#09090B] break-all">
                                {cand.sql}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <div className="text-[10px] font-sans font-medium text-[#71717A] mb-1">
                                  HEAD Output (Before Edit)
                                </div>
                                <div className="rounded-lg bg-white border border-[#E4E4E7] px-3 py-2 text-[#3F3F46] break-all">
                                  {cand.head_output}
                                </div>
                              </div>

                              <div>
                                <div className="text-[10px] font-sans font-medium text-[#71717A] mb-1">
                                  Oracle Actual (After Edit)
                                </div>
                                <div
                                  className={`rounded-lg border px-3 py-2 break-all ${
                                    cand.oracle_changed
                                      ? "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                                      : "bg-white border-[#E4E4E7] text-[#3F3F46]"
                                  }`}
                                >
                                  {cand.oracle_changed
                                    ? cand.oracle_output ?? "(Exception)"
                                    : "Unchanged (matches HEAD)"}
                                </div>
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between text-[10px] font-sans font-medium text-[#71717A] mb-1">
                                <span>
                                  {sheared
                                    ? "128K Grep Predicted Output"
                                    : "Savant 1.4 (866K) Predicted Output"}
                                </span>
                                {activePred.exact_match && (
                                  <span className="font-mono font-bold text-[#047857]">
                                    BYTE-EQUAL TO ORACLE
                                  </span>
                                )}
                              </div>
                              <div
                                className={`rounded-lg border px-3 py-2 break-all ${
                                  activePred.exact_match
                                    ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                                    : activePred.pred_changed
                                      ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]"
                                      : "bg-white border-[#E4E4E7] text-[#71717A]"
                                }`}
                              >
                                {activePred.pred_changed
                                  ? activePred.pred_output ?? "(Predicted flip)"
                                  : "Predicted unchanged"}
                              </div>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 4: THE 6-LAYER PRISM + REVERSE MODE BACKTRACE (BRIGHT ALABASTER)
         ===================================================================== */}
      <section className="bg-[#FAF9F6] py-16 lg:py-24">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 space-y-10">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-[780px]"
          >
            <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
              The 6-Layer Prism
            </div>
            <h2 className="mt-2 font-sans text-[28px] sm:text-[36px] lg:text-[40px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#09090B]">
              One operator swap refracts through 31 dialects. 128K retrieval
              sees {(data.ribbon.baseline_share * 100).toFixed(1)}% of the
              prism.
            </h2>
            <p className="mt-3 text-[15px] sm:text-base leading-[1.6] text-[#3F3F46]">
              sqlglot&apos;s dynamic{" "}
              <code className="rounded bg-[#F0EEEA] border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[13px] text-[#09090B]">
                getattr(self, f&quot;&#123;key&#125;_sql&quot;)
              </code>{" "}
              dispatch means a change in{" "}
              <code className="rounded bg-[#F0EEEA] border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[13px] text-[#09090B]">
                optimizer/simplify.py
              </code>{" "}
              can alter SQL output in Spark, Snowflake, Presto, and 28 others.
              Lexical search centered on the diff file misses{" "}
              {((1 - data.ribbon.baseline_share) * 100).toFixed(1)}% of the
              compiler.
            </p>
          </motion.div>

          {/* Interactive Isometric 6-Wafer Compiler Stack (replaces static JPG) */}
          <IsometricCompilerMonolith
            promptTokensFull={data.ribbon.prompt_tokens_full}
            corpusFiles={data.corpus.files}
            oracleCases={data.corpus.oracle_cases}
          />

          {/* Interactive Grep vs Whole Compiler Side-by-Side Simulation */}
          <GrepVsWholeCompilerSim />

          {/* Absorbed Reverse-Mode BACKTRACE Sub-Panel (cohesive bright editorial card) */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl border border-[#E4E4E7] bg-white p-6 sm:p-8 lg:p-10 shadow-[var(--pc-shadow-panel)]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-6 space-y-4">
                <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
                  Reverse Mode · BACKTRACE
                </div>

                <h3 className="font-sans text-[26px] sm:text-[32px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#09090B]">
                  8 SQL outputs broke. 186 files. Zero stack trace. One cached
                  prefix finds the line.
                </h3>

                <p className="text-[15px] leading-[1.65] text-[#3F3F46]">
                  Give SubQ Savant 1.4 only the broken SQL symptom pairs—with
                  the diff completely hidden. Reusing the exact same 866K cached
                  compiler prefix, BACKTRACE walks backward through generator,
                  optimizer, and parser to pinpoint the exact{" "}
                  <code className="rounded bg-[#F0EEEA] border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[13px] font-semibold text-[#09090B]">
                    file:line
                  </code>{" "}
                  and verify a minimal operator patch against all{" "}
                  {fmtNum(data.corpus.oracle_cases)} oracle tests.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/live?mode=backtrace"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1D4ED8] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors"
                  >
                    Run BACKTRACE Live
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/judges"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#E4E4E7] bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:border-[#D4D4D8] hover:bg-[#FAF9F6] transition-colors"
                  >
                    Inspect Proof Ledger
                  </Link>
                </div>
              </div>

              {/* Right: Architectural Reverse-Causality Convergence Diagram */}
              <div className="lg:col-span-6">
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAF9F6] p-5">
                  <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-2.5 mb-3 font-mono text-[11px] text-[#71717A] pc-num">
                    <span className="font-semibold text-[#09090B]">
                      M13 BACKTRACE CONVERGENCE
                    </span>
                    <span className="text-[#047857] font-semibold">
                      99.8% CACHE HIT
                    </span>
                  </div>

                  <svg
                    viewBox="0 0 420 230"
                    className="w-full h-auto font-mono"
                    role="img"
                    aria-label="Architectural diagram showing real M02 failing SQL queries across duckdb to spark and snowflake to presto converging onto simplify.py line 389"
                  >
                    {[
                      { y: 26, label: "duckdb→spark · C01" },
                      { y: 62, label: "duckdb→spark · C03" },
                      { y: 98, label: "duckdb→spark · C05" },
                      { y: 134, label: "snowflake→presto · C06" },
                      { y: 170, label: "duckdb→spark · C08" },
                      { y: 206, label: "duckdb→spark · C20" },
                    ].map((node, i) => (
                      <g key={node.label}>
                        <path
                          d={`M 156 ${node.y} C 210 ${node.y}, 224 116, 284 116`}
                          fill="none"
                          stroke="#1D4ED8"
                          strokeWidth="1.25"
                          strokeOpacity="0.7"
                          className="pc-hairline-anim"
                        />
                        <rect
                          x="4"
                          y={node.y - 12}
                          width="152"
                          height="24"
                          rx="6"
                          fill="#FFFFFF"
                          stroke="#E4E4E7"
                        />
                        <circle cx="15" cy={node.y} r="3" fill="#B91C1C" />
                        <text
                          x="24"
                          y={node.y + 3.5}
                          fill="#09090B"
                          fontSize="8.8"
                          fontWeight="600"
                        >
                          {node.label}
                        </text>
                        {i === 2 && (
                          <text x="184" y="106" fill="#1D4ED8" fontSize="8.5" fontWeight="600">
                            866K PREFIX
                          </text>
                        )}
                      </g>
                    ))}

                    {/* Right: Converged Root Cause Monolith */}
                    <rect
                      x="284"
                      y="72"
                      width="132"
                      height="88"
                      rx="10"
                      fill="#09090B"
                    />
                    <text
                      x="350"
                      y="97"
                      textAnchor="middle"
                      fill="#A1A1AA"
                      fontSize="8.5"
                      fontWeight="600"
                    >
                      LOCALIZED LINE
                    </text>
                    <text
                      x="350"
                      y="118"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="11"
                      fontWeight="700"
                    >
                      simplify.py:389
                    </text>
                    <rect
                      x="298"
                      y="128"
                      width="104"
                      height="20"
                      rx="4"
                      fill="#ECFDF5"
                    />
                    <text
                      x="350"
                      y="141.5"
                      textAnchor="middle"
                      fill="#047857"
                      fontSize="8.8"
                      fontWeight="700"
                    >
                      {fmtNum(data.corpus.oracle_cases)} / {fmtNum(data.corpus.oracle_cases)} OK
                    </text>
                  </svg>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 5: THERMAL RECEIPT VERIFICATION STUDIO (BRIGHT PROOF ROOM)
         ===================================================================== */}
      <section
        id="receipt"
        className="scroll-mt-20 bg-[#F5F3EE] border-t border-[#E4E4E7] py-16 lg:py-24"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <ThermalReceipt
                activeCase={activeCase}
                corpusCommit={data.corpus.commit}
                corpusFiles={data.corpus.files}
                oracleCases={data.corpus.oracle_cases}
                oracleRuntimeS={data.corpus.oracle_runtime_s}
                extrudeKey={`${activeCase.id}-${receiptKey}`}
                onReprint={() => setReceiptKey((k) => k + 1)}
              />
            </div>

            <div className="lg:col-span-7 space-y-6 lg:pt-4">
              <div>
                <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
                  Verification Receipt
                </div>
                <h2 className="mt-2 font-sans text-[28px] sm:text-[36px] lg:text-[40px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#09090B]">
                  Falsifiable down to the byte.
                </h2>
                <p className="mt-3 max-w-[58ch] text-[15px] sm:text-base text-[#3F3F46] leading-[1.65]">
                  Every prediction is backed by a server-issued request ID,
                  exact prompt and cache token accounting, and a deterministic
                  SHA-256 hash. Download it, copy it, verify it.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-[var(--pc-shadow-card)]">
                  <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
                    One Pass
                  </div>
                  <div className="mt-2 font-sans text-[28px] font-bold leading-none text-[#09090B] pc-num">
                    {fmtPct(armA.warm_cache_pct)}
                  </div>
                  <p className="mt-2 text-sm text-[#71717A] leading-relaxed">
                    Warm prefix cache hit over all{" "}
                    {fmtNum(data.ribbon.prompt_tokens_full)} tokens of{" "}
                    <code className="font-mono text-xs text-[#09090B]">sqlglot</code>.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-[var(--pc-shadow-card)]">
                  <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#047857]">
                    Exact SQL
                  </div>
                  <div className="mt-2 font-sans text-[28px] font-bold leading-none text-[#09090B] pc-num">
                    {armA.exact_non_exc_hits} / {armA.exact_non_exc_total}
                  </div>
                  <p className="mt-2 text-sm text-[#71717A] leading-relaxed">
                    Byte-identical predicted SQL outputs vs{" "}
                    {armD.exact_non_exc_hits}/{armD.exact_non_exc_total} on 128K
                    Grep.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-[var(--pc-shadow-card)]">
                  <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#A16207]">
                    Zero Leakage
                  </div>
                  <div className="mt-2 font-sans text-[28px] font-bold leading-none text-[#09090B] pc-num">
                    {fmtNum(data.corpus.oracle_cases)}
                  </div>
                  <p className="mt-2 text-sm text-[#71717A] leading-relaxed">
                    Executable oracle behaviors in {data.corpus.oracle_runtime_s}{" "}
                    s;{" "}
                    <code className="font-mono text-xs text-[#09090B]">tests/</code>{" "}
                    strictly held out.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  href="/judges"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors"
                >
                  Open Judges Proof Ledger
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/docs"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#E4E4E7] bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:border-[#D4D4D8] hover:bg-[#FAF9F6] transition-colors"
                >
                  Read Docs &amp; Reproducibility
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 6: CLOSING CTA BAND (FULL-BLEED DISCIPLINED COBALT)
         ===================================================================== */}
      <section className="bg-[#1D4ED8] text-white py-16 lg:py-20">
        <div className="mx-auto max-w-[720px] px-4 sm:px-6 text-center">
          <h2 className="font-sans text-[30px] sm:text-[36px] font-bold leading-[1.15] tracking-[-0.02em] text-white">
            Run it on your own mutation.
          </h2>
          <p className="mt-3 text-[16px] sm:text-[17px] leading-relaxed text-white/85">
            Pick a file, change a line, and watch the whole compiler predict
            every output change in one pass. No API key required.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/live"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-[#F4F4F5] transition-colors"
            >
              Open Live Lab
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/docs"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/35 bg-transparent px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              Read the Docs
            </Link>
          </div>
        </div>
      </section>

      <Footer
        commit={data.corpus.commit}
        corpusSha={data.corpus.sha256}
      />

      <JudgeTour
        open={tourOpen}
        stepIndex={tourStep}
        oracleCases={data.corpus.oracle_cases}
        onOpenChange={setTourOpen}
        onStepChange={applyTourStep}
      />
    </div>
  );
}
