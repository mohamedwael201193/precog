"use client";

import React, { useMemo, useRef, useState } from "react";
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
import {
  GlyphExact,
  GlyphHit,
  GlyphMiss,
  GlyphNoPath,
} from "./StatusGlyphs";

type FilterMode = "all" | "deep" | "flips" | "decoys";

const ORACLE_STAGES = [
  "1. Apply 1-line diff",
  "2. Execute 18,069 SQL cases",
  "3. Diff vs HEAD",
  "4. Stamp verdicts",
];

interface PrecogWorkbenchProps {
  data: BenchmarkData;
}

export function PrecogWorkbench({ data }: PrecogWorkbenchProps) {
  // Default active case: M02 (simplify.py:389) where Arm A is 8/8 HIT & EXACT and Arm D is 0/8
  const defaultCase =
    data.cases.find((c) => c.id === "M02") ?? data.cases[0];

  const [activeCaseId, setActiveCaseId] = useState<string>(defaultCase.id);
  const [sheared, setSheared] = useState<boolean>(false);
  const [metricScope, setMetricScope] = useState<"case" | "aggregate">("case");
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

  const handleSelectCase = (id: string) => {
    clearTimers();
    setActiveCaseId(id);
    setSelectedDialect(null);
    setExpandedCandId(null);
    setOracleRunning(false);
    setOracleStage(-1);
    setOracleElapsed(0);
    setOracleStamped(false);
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
      [1300, () => { setOracleStage(3); setOracleElapsed(4.9); }],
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
  const f1DeltaPts = ((armA.overall.f1 - armD.overall.f1) * 100).toFixed(1);
  const deepRecallDeltaPts = ((armA.deep.recall - armD.deep.recall) * 100).toFixed(1);

  const renderVerdictBadge = (c: PrecogCandidate) => {
    const pred = sheared ? c.arm_d : c.arm_a;

    if (!oracleStamped) {
      if (sheared && c.oracle_changed && !pred.pred_changed) {
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#475569]">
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
        <span className="inline-flex items-center rounded border border-[#E2E8F0] bg-[#F8F9FB] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B]">
          PREDICTED SAFE
        </span>
      );
    }

    // Oracle stamped verdicts
    if (c.oracle_changed && pred.pred_changed) {
      return (
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#047857]">
            <GlyphHit className="w-3 h-3" />
            HIT
          </span>
          {pred.exact_match && (
            <span className="inline-flex items-center gap-0.5 rounded bg-[#059669] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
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
        <span className="inline-flex items-center gap-1 rounded border border-[#DC2626] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B91C1C]">
          FALSE ALARM
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded border border-[#E2E8F0] bg-[#F8F9FB] px-1.5 py-0.5 font-mono text-[10px] text-[#475569]">
        DECOY SAFE
      </span>
    );
  };

  return (
    <div className="min-h-screen pc-grid-bg text-[var(--pc-ink)]">
      <Navbar oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* SCREEN 1: ABOVE-THE-FOLD LIVING INSTRUMENT EDITORIAL HERO */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center py-8 lg:py-12">
          {/* Left Editorial Rail (44% / 5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-medium text-[#1D4ED8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
              Whole-compiler verification on SubQ Savant 1.4
            </div>

            <h1 className="font-display text-[44px] sm:text-[54px] lg:text-[62px] leading-[1.03] tracking-[-0.025em] text-[#0F172A]">
              Compile nothing.
              <br />
              <span className="italic text-[#1D4ED8]">Predict everything.</span>
            </h1>

            <p className="max-w-[54ch] text-[16px] sm:text-[17px] leading-[1.55] text-[#334155]">
              One pass over all {data.corpus.files} files of{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[14px] text-[#0F172A]">
                sqlglot
              </code>{" "}
              predicts which of {fmtNum(data.corpus.oracle_cases)} SQL behaviors
              break — before a single test executes.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#workbench"
                onClick={(e) => {
                  e.preventDefault();
                  document
                    .getElementById("workbench")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
              >
                Try Interactive Workbench
                <ArrowRight className="h-4 w-4" />
              </a>

              <Link
                href="/live"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:border-[#2563EB] transition-colors"
              >
                Run Live on Savant 1.4
              </Link>

              <button
                type="button"
                onClick={() => {
                  setTourOpen(true);
                  applyTourStep(0);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors"
              >
                <Compass className="h-4 w-4" />
                6-Step Judge Tour
              </button>
            </div>

            {/* Live Measured Proof Strip (Zero Fake Numbers) */}
            <div className="pt-2 border-t border-[#E2E8F0]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[#334155] pc-num">
                <span className="font-semibold text-[#0F172A]">
                  {fmtPct(armA.overall.f1)} F1
                </span>
                <span className="text-[#CBD5E1]">·</span>
                <span>{fmtPct(armA.deep.recall)} DEEP Recall</span>
                <span className="text-[#CBD5E1]">·</span>
                <span className="text-[#047857] font-semibold">
                  +{deepRecallDeltaPts} pts DEEP vs 128K Grep
                </span>
                <span className="text-[#CBD5E1]">·</span>
                <span>
                  {armA.exact_non_exc_hits}/{armA.exact_non_exc_total} Exact SQL Output
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#475569]">
                {data.dataset_label} · Recorded real Savant 1.4 receipts
              </div>
            </div>
          </div>

          {/* Right Column: Living Dialect Wheel (56% / 7 cols) */}
          <div className="lg:col-span-7">
            <div className="pc-card p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="rounded bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 font-bold text-[#1D4ED8]">
                    {activeCase.id}
                  </span>
                  <span className="text-[#334155] truncate max-w-[240px] sm:max-w-none">
                    {activeCase.file}:{activeCase.line}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#475569]">
                  {activeCase.source_tag}
                </span>
              </div>

              <DialectWheel
                data={data}
                activeCase={activeCase}
                sheared={sheared}
                oracleStamped={oracleStamped}
                metricScope={metricScope}
                compact
                selectedDialect={selectedDialect}
                onSelectDialect={setSelectedDialect}
              />
            </div>
          </div>
        </section>

        {/* SCREEN 2: PROOF STRIP (4 CRISP TABULAR KPIS) */}
        <section
          aria-label="Measured Phase 1.5b Gate Summary"
          className="my-4 rounded-[14px] border border-[#E2E8F0] bg-white px-5 py-5 shadow-sm"
        >
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-5 items-center">
            <div>
              <div className="font-mono text-[11px] text-[#475569]">
                Whole-Compiler F1
              </div>
              <div className="mt-0.5 font-sans text-2xl sm:text-3xl font-bold text-[#0F172A] pc-num">
                {fmtPct(armA.overall.f1)}
              </div>
              <div className="font-mono text-[11px] text-[#047857] pc-num">
                +{f1DeltaPts} pts vs 128K · Recorded
              </div>
            </div>

            <div className="lg:border-l lg:border-[#E2E8F0] lg:pl-5">
              <div className="font-mono text-[11px] text-[#475569]">
                Exact Byte-Equal SQL
              </div>
              <div className="mt-0.5 font-sans text-2xl sm:text-3xl font-bold text-[#0F172A] pc-num">
                {armA.exact_non_exc_hits} / {armA.exact_non_exc_total}
              </div>
              <div className="font-mono text-[11px] text-[#475569] pc-num">
                vs {armD.exact_non_exc_hits}/{armD.exact_non_exc_total} (128K Grep)
              </div>
            </div>

            <div className="lg:border-l lg:border-[#E2E8F0] lg:pl-5">
              <div className="font-mono text-[11px] text-[#475569]">
                Warm Prefix Cache Hit
              </div>
              <div className="mt-0.5 font-sans text-2xl sm:text-3xl font-bold text-[#0F172A] pc-num">
                {fmtPct(armA.warm_cache_pct)}
              </div>
              <div className="font-mono text-[11px] text-[#475569] pc-num">
                864,640 / 866K tokens · Recorded
              </div>
            </div>

            <div className="lg:border-l lg:border-[#E2E8F0] lg:pl-5">
              <div className="font-mono text-[11px] text-[#475569]">
                Deterministic Oracle
              </div>
              <div className="mt-0.5 font-sans text-2xl sm:text-3xl font-bold text-[#0F172A] pc-num">
                {data.corpus.oracle_runtime_s} s
              </div>
              <div className="font-mono text-[11px] text-[#475569] pc-num">
                {fmtNum(data.corpus.oracle_cases)} SQL · Verified
              </div>
            </div>

            <div className="col-span-2 lg:col-span-1 lg:border-l lg:border-[#E2E8F0] lg:pl-5 flex lg:justify-end">
              <Link
                href="/judges"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#0F172A] bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors"
              >
                Verify on Judges Ledger
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* SCREEN 3: INTERACTIVE WORKBENCH, SHEAR TOGGLE & ACTION THEATRE */}
        <section id="workbench" className="scroll-mt-20 py-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-sans text-[28px] sm:text-[34px] font-semibold tracking-[-0.02em] leading-tight text-[#0F172A]">
                Interactive Compiler Workbench &amp; Oracle Theatre
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Select any real DEEP mutant, inspect the 1-line diff, run the
                18,069-SQL oracle, and shear the context window to 128K.
              </p>
            </div>
            <span className="rounded-full border border-[#E2E8F0] bg-white px-3 py-1 font-mono text-xs text-[#334155]">
              {data.cases.length} Real DEEP Mutants · Zero API Key Required
            </span>
          </div>

          {/* Single elevated white workspace frame (zero nested cards!) */}
          <div className="pc-card overflow-hidden">
            {/* Case Selector Pill Rail */}
            <div className="border-b border-[#E2E8F0] bg-[#F8F9FB] px-4 py-3 sm:px-6">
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
                      className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors pc-num ${
                        isActive
                          ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                          : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#CBD5E1]"
                      }`}
                    >
                      <span>{c.id}</span>
                      <span className="text-[11px] opacity-80 hidden sm:inline">
                        {c.file.split("/").pop()}:{c.line}
                      </span>
                      {dLoss && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#2563EB]"
                          title="Whole Compiler outperforms 128K Grep"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1-Line Diff Strip + Shear Toggle Bar */}
            <div className="border-b border-[#E2E8F0] px-4 py-3.5 sm:px-6 space-y-3">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] px-3.5 py-2.5 font-mono text-xs overflow-x-auto pc-num">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
                  <span>
                    {activeCase.file}:{activeCase.line}
                    {activeCase.symbol ? ` · def ${activeCase.symbol}()` : ""}
                  </span>
                  <span>
                    {activeCase.n_flips} oracle flips ({activeCase.n_deep_flips}{" "}
                    DEEP) · {activeCase.affected_dialects.length} dialects
                  </span>
                </div>
                <div className="text-[#B91C1C] whitespace-pre">
                  - {activeCase.diff_removed.trim()}
                </div>
                <div className="text-[#047857] whitespace-pre">
                  + {activeCase.diff_added.trim()}
                </div>
              </div>

              <ShearToggle
                sheared={sheared}
                onChange={setSheared}
                metricScope={metricScope}
                onScopeChange={setMetricScope}
              />
            </div>

            {/* Split Workspace: Wheel (Left 55%) + Action Theatre & Candidates (Right 45%) */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Dialect Wheel & Hop Chain */}
              <div className="lg:col-span-6 p-4 sm:p-6 lg:border-r border-b lg:border-b-0 border-[#E2E8F0]">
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
                <div className="mt-4 pt-3 border-t border-[#E2E8F0]">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#475569] mb-2">
                    Predicted Causal Hops
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    {activeCase.hops.map((hop, idx) => (
                      <React.Fragment key={`${hop.file}-${hop.line}-${idx}`}>
                        <span
                          className={`rounded border px-2 py-1 ${
                            hop.is_dispatch
                              ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                              : "border-[#E2E8F0] bg-[#F8F9FB] text-[#0F172A]"
                          }`}
                        >
                          {hop.label}
                        </span>
                        {idx < activeCase.hops.length - 1 && (
                          <span className="text-[#94A3B8]">→</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Action Theatre & 24 Stamped Candidates */}
              <div className="lg:col-span-6 p-4 sm:p-6 flex flex-col">
                {/* Oracle Trigger Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                  <button
                    type="button"
                    disabled={oracleRunning}
                    onClick={runOracleReplay}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-mono font-bold tracking-wide text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {oracleRunning
                      ? "EXECUTING ORACLE…"
                      : `RUN ORACLE (${fmtNum(data.corpus.oracle_cases)} SQL)`}
                  </button>

                  <div className="flex items-center gap-2 font-mono text-xs text-[#475569] pc-num">
                    {oracleRunning || oracleStamped ? (
                      <span>
                        Recorded oracle · {oracleElapsed.toFixed(1)} s
                      </span>
                    ) : (
                      <span>4.9 s deterministic replay</span>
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
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#E2E8F0] hover:border-[#CBD5E1]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 4-Stage Named Progress Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 py-3 border-b border-[#E2E8F0]">
                  {ORACLE_STAGES.map((label, idx) => {
                    const done = oracleStamped || oracleStage > idx;
                    const active = oracleRunning && oracleStage === idx;
                    return (
                      <div
                        key={label}
                        className={`rounded border px-2 py-1.5 font-mono text-[10.5px] transition-colors ${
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
                        `Coverage Decoys (${activeCase.candidates.length - activeCase.n_flips})`,
                      ],
                    ] as [FilterMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFilterMode(mode)}
                      className={`min-h-[34px] rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
                        filterMode === mode
                          ? "border-[#0F172A] bg-[#0F172A] text-white font-semibold"
                          : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Scrollable Candidate Verdict Ledger */}
                <div className="flex-1 max-h-[440px] overflow-y-auto divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                  {filteredCandidates.map((cand, idx) => {
                    const isExpanded = expandedCandId === cand.id;
                    const activePred = sheared ? cand.arm_d : cand.arm_a;

                    return (
                      <motion.div
                        key={`${activeCase.id}-${cand.id}`}
                        initial={
                          oracleStamped
                            ? { opacity: 0.7, scale: 0.98 }
                            : false
                        }
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          duration: 0.25,
                          delay: oracleStamped ? Math.min(idx * 0.03, 0.5) : 0,
                        }}
                        className="py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCandId(isExpanded ? null : cand.id)
                          }
                          className="w-full text-left flex items-start justify-between gap-2 hover:bg-[#F8F9FB] rounded px-1.5 py-1 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                              <span className="font-bold text-[#0F172A]">
                                {cand.id}
                              </span>
                              <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[#334155]">
                                {cand.src} → {cand.dst}
                              </span>
                              {cand.is_deep && (
                                <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                  DEEP
                                </span>
                              )}
                              {cand.bm25_rank !== null &&
                                cand.bm25_rank !== undefined && (
                                  <span className="text-[10px] text-[#64748B]">
                                    BM25 #{cand.bm25_rank}
                                  </span>
                                )}
                            </div>
                            <div className="mt-1 truncate font-mono text-xs text-[#334155]">
                              {cand.sql}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {renderVerdictBadge(cand)}
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-[#64748B]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-[#64748B]" />
                            )}
                          </div>
                        </button>

                        {/* Expandable Side-by-Side SQL Byte-Diff Viewer */}
                        {isExpanded && (
                          <div className="mt-2 mx-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8F9FB] p-3 font-mono text-[11.5px] space-y-2.5">
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-[#475569] mb-0.5">
                                Input SQL ({cand.src} → {cand.dst})
                              </div>
                              <div className="rounded bg-white border border-[#E2E8F0] px-2.5 py-1.5 text-[#0F172A] break-all">
                                {cand.sql}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <div className="text-[10px] uppercase tracking-wider text-[#475569] mb-0.5">
                                  HEAD Output (Before Edit)
                                </div>
                                <div className="rounded bg-white border border-[#E2E8F0] px-2.5 py-1.5 text-[#334155] break-all">
                                  {cand.head_output}
                                </div>
                              </div>

                              <div>
                                <div className="text-[10px] uppercase tracking-wider text-[#475569] mb-0.5">
                                  Oracle Actual (After Edit)
                                </div>
                                <div
                                  className={`rounded border px-2.5 py-1.5 break-all ${
                                    cand.oracle_changed
                                      ? "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                                      : "bg-white border-[#E2E8F0] text-[#334155]"
                                  }`}
                                >
                                  {cand.oracle_changed
                                    ? cand.oracle_output ?? "(Exception)"
                                    : "Unchanged (matches HEAD)"}
                                </div>
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#475569] mb-0.5">
                                <span>
                                  {sheared
                                    ? "128K Grep Predicted Output"
                                    : "Savant 1.4 (866K) Predicted Output"}
                                </span>
                                {activePred.exact_match && (
                                  <span className="font-bold text-[#047857]">
                                    BYTE-EQUAL TO ORACLE
                                  </span>
                                )}
                              </div>
                              <div
                                className={`rounded border px-2.5 py-1.5 break-all ${
                                  activePred.exact_match
                                    ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                                    : activePred.pred_changed
                                      ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]"
                                      : "bg-white border-[#E2E8F0] text-[#64748B]"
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
        </section>

        {/* SCREEN 4: TACTILE THERMAL VERIFICATION RECEIPT */}
        <section id="receipt" className="scroll-mt-20 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <ThermalReceipt
                activeCase={activeCase}
                corpusCommit={data.corpus.commit}
                corpusFiles={data.corpus.files}
                oracleCases={data.corpus.oracle_cases}
                oracleRuntimeS={data.corpus.oracle_runtime_s}
                extrudeKey={`${activeCase.id}-${receiptKey}`}
              />
            </div>

            <div className="lg:col-span-7 space-y-6 lg:pt-4">
              <div>
                <h2 className="font-sans text-[28px] sm:text-[34px] font-semibold tracking-[-0.02em] leading-tight text-[#0F172A]">
                  Falsifiable down to the byte.
                </h2>
                <p className="mt-2 max-w-[58ch] text-sm sm:text-base text-[#334155]">
                  Every prediction on this page is backed by a real SubQ Savant
                  1.4 request ID, prompt/cache token accounting, and a
                  deterministic SHA-256 hash over the frozen gate.
                </p>
              </div>

              <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
                <div className="py-4">
                  <div className="font-mono text-xs font-semibold text-[#1D4ED8]">
                    01 · ONE REQUEST, ZERO RUNTIME EXECUTION
                  </div>
                  <p className="mt-1 text-sm text-[#334155]">
                    All 186 files of{" "}
                    <code className="font-mono text-xs">sqlglot</code> sit in a
                    single static prefix ({fmtNum(data.ribbon.prompt_tokens_full)}{" "}
                    tokens). Follow-up edits hit{" "}
                    <strong className="font-semibold text-[#0F172A]">
                      {fmtPct(armA.warm_cache_pct)} prefix cache
                    </strong>{" "}
                    with zero retrieval glue or test execution.
                  </p>
                </div>

                <div className="py-4">
                  <div className="font-mono text-xs font-semibold text-[#047857]">
                    02 · EXACT BYTE-EQUAL SQL PREDICTION
                  </div>
                  <p className="mt-1 text-sm text-[#334155]">
                    Savant 1.4 does not merely flag risk—it mentally executes
                    parser, optimizer, and dialect generator to predict exact
                    downstream SQL strings ({armA.exact_non_exc_hits}/
                    {armA.exact_non_exc_total} non-exception flips byte-equal).
                  </p>
                </div>

                <div className="py-4">
                  <div className="font-mono text-xs font-semibold text-[#B91C1C]">
                    03 · HONEST ABOUT EVERY MISS &amp; TIE
                  </div>
                  <p className="mt-1 text-sm text-[#334155]">
                    No cherry-picking: our one miss on{" "}
                    <code className="font-mono text-xs">M06 C23</code> and all
                    F1 ties against 128K Grep are published in full on the{" "}
                    <Link
                      href="/judges"
                      className="font-semibold text-[#1D4ED8] underline underline-offset-2"
                    >
                      Dark Judges Proof Ledger
                    </Link>
                    .
                  </p>
                </div>
              </div>

              {/* Closing Doors */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/live"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
                >
                  Try your own AST edit on /live
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/judges"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:border-[#2563EB] transition-colors"
                >
                  Inspect 5-arm proof ledger
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer
        commit={data.corpus.commit}
        corpusSha={data.corpus.sha256}
      />

      <JudgeTour
        open={tourOpen}
        stepIndex={tourStep}
        onOpenChange={setTourOpen}
        onStepChange={applyTourStep}
      />
    </div>
  );
}
