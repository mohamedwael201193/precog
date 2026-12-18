"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  Activity,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Disc,
  FlaskConical,
  Layers,
  Play,
  Receipt,
  RotateCcw,
  Scissors,
  Sparkles,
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
  BlurText,
  CountUp,
  RadialArcGauge,
  SpotlightCard,
  StarlightCanvas,
} from "./KineticPrimitives";
import {
  GlyphExact,
  GlyphHit,
  GlyphMiss,
  GlyphNoPath,
} from "./StatusGlyphs";

type FilterMode = "all" | "deep" | "flips" | "decoys";

const WAFER_SPEC = [
  {
    id: "01",
    name: "Tokenizer & Core",
    groupIds: ["tokenizer_core.py", "core/"],
    desc: "Lexer, token tables, schema & diff core",
  },
  {
    id: "02",
    name: "Parser",
    groupIds: ["parser.py", "parsers/"],
    desc: "Recursive descent & 35 dialect parsers",
  },
  {
    id: "03",
    name: "AST Expressions",
    groupIds: ["expressions/"],
    desc: "Typed expression node hierarchy",
  },
  {
    id: "04",
    name: "Optimizer",
    groupIds: ["optimizer/", "transforms.py"],
    desc: "Simplify, qualify, pushdown & transforms",
  },
  {
    id: "05",
    name: "Generator",
    groupIds: ["generator.py", "generators/"],
    desc: "Dynamic getattr(self, f\"{key}_sql\") emitters",
  },
  {
    id: "06",
    name: "Dialects & Typing",
    groupIds: ["dialects/", "typing/", "executor/"],
    desc: "31 SQL dialects, type annotations & executor",
  },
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

  // Hero parallax
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);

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

  // Exact per-layer wafer token breakdown derived directly from corpus ribbon groups
  const pipelineLayers = useMemo(() => {
    const byId = new Map(data.ribbon.groups.map((g) => [g.id, g]));
    const totalChars = Math.max(1, data.ribbon.total_chars);
    const totalTokens = data.ribbon.prompt_tokens_full;
    return WAFER_SPEC.map((spec) => {
      let chars = 0;
      let files = 0;
      for (const gid of spec.groupIds) {
        const g = byId.get(gid);
        if (g) {
          chars += g.chars;
          files += g.files;
        }
      }
      const tokens = Math.round((chars / totalChars) * totalTokens);
      return {
        ...spec,
        files,
        tokens: `${Math.round(tokens / 1000)}K`,
      };
    });
  }, [data.ribbon]);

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
  const f1DeltaPts = ((armA.overall.f1 - armD.overall.f1) * 100).toFixed(1);
  const deepRecallDeltaPts = ((armA.deep.recall - armD.deep.recall) * 100).toFixed(1);

  const heroGaugeF1 = sheared
    ? armD.overall.f1 * 100
    : armA.overall.f1 * 100;

  const heroExactHits = sheared
    ? armD.exact_non_exc_hits
    : armA.exact_non_exc_hits;

  const heroExactTotal = armA.exact_non_exc_total;

  // Sparkline points derived from per-case non-exception exact rate (matching header metric)
  const sparkPoints = useMemo(() => {
    const pts = data.cases.map((c, idx) => {
      const nonExc = c.candidates.filter(
        (cand) => cand.oracle_changed && !cand.oracle_is_exception
      );
      const ratio =
        nonExc.length > 0
          ? nonExc.filter((cand) =>
              sheared ? cand.arm_d.exact_match : cand.arm_a.exact_match
            ).length / nonExc.length
          : sheared
            ? c.arm_d_summary.overall.f1
            : c.arm_a_summary.overall.f1;
      const x = (idx / Math.max(1, data.cases.length - 1)) * 180;
      const y = 34 - ratio * 28;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return pts.join(" ");
  }, [data.cases, sheared]);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const renderVerdictBadge = (c: PrecogCandidate) => {
    const pred = sheared ? c.arm_d : c.arm_a;

    if (!oracleStamped) {
      if (sheared && c.oracle_changed && !pred.pred_changed) {
        return (
          <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#94A3B8]">
            <GlyphNoPath className="w-3 h-3" />
            NO LEXICAL PATH
          </span>
        );
      }
      if (pred.pred_changed) {
        return (
          <span className="inline-flex items-center rounded border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#93C5FD]">
            PREDICTED FLIP
          </span>
        );
      }
      return (
        <span className="inline-flex items-center rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B]">
          PREDICTED SAFE
        </span>
      );
    }

    if (c.oracle_changed && pred.pred_changed) {
      return (
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center gap-1 rounded border border-[#10B981]/40 bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#34D399]">
            <GlyphHit className="w-3 h-3" />
            HIT
          </span>
          {pred.exact_match && (
            <span className="inline-flex items-center gap-0.5 rounded bg-[#10B981] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#030508]">
              <GlyphExact className="w-3 h-3" />
              EXACT
            </span>
          )}
        </div>
      );
    }
    if (c.oracle_changed && !pred.pred_changed) {
      return sheared ? (
        <span className="inline-flex items-center gap-1 rounded border border-[#EF4444]/40 bg-[#EF4444]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FCA5A5]">
          <GlyphNoPath className="w-3 h-3" />
          MISS · NO LEXICAL PATH
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded border border-[#EF4444]/40 bg-[#EF4444]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FCA5A5]">
          <GlyphMiss className="w-3 h-3" />
          MISS
        </span>
      );
    }
    if (!c.oracle_changed && pred.pred_changed) {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-[#EF4444]/50 bg-[#EF4444]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FCA5A5]">
          FALSE ALARM
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8]">
        DECOY SAFE
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#05070B] text-[#F8FAFC]">
      <Navbar floating oracleCases={data.corpus.oracle_cases} />

      {/* =====================================================================
          SECTION 1: CINEMATIC FULL-BLEED HERO + LIVING EMBEDDED APP WINDOW
         ===================================================================== */}
      <section
        ref={heroRef}
        className="relative overflow-hidden pt-28 pb-16 sm:pt-32 lg:pt-36 lg:pb-24"
      >
        {/* Full-bleed atmospheric studio photography with parallax */}
        <motion.div
          style={{ y: bgY }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -top-12 h-[115%] w-full"
        >
          <img
            src="/images/hero-observatory.jpg"
            alt=""
            className="h-full w-full object-cover object-center opacity-90"
          />
          {/* Top readability scrim + deep obsidian melt at bottom */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#05070B]/70 via-[#05070B]/35 to-[#05070B]" />
          <div className="absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#05070B] via-[#05070B]/92 to-transparent" />
        </motion.div>

        {/* Subtle fine cobalt/starlight particle drift */}
        <StarlightCanvas className="opacity-80" />

        <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
          {/* Centered Monumental Editorial Centerpiece */}
          <div className="mx-auto max-w-[920px] text-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="inline-flex items-center gap-2 rounded-full border border-[#60A5FA]/35 bg-[#0B101B]/75 px-3 sm:px-4 py-1.5 backdrop-blur-xl shadow-[0_0_30px_rgba(59,130,246,0.28)]"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#60A5FA]" />
              <span className="font-mono text-[10px] sm:text-[11px] font-medium tracking-wide text-[#DBEAFE] whitespace-nowrap">
                866K Tokens · 1 Pass · Whole Compiler
              </span>
            </motion.div>

            <h1 className="mt-6 font-display text-[52px] sm:text-[68px] lg:text-[84px] leading-[0.98] tracking-[-0.025em] text-white drop-shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
              <BlurText text="Compile nothing." delayOffset={0.05} />
              <br />
              <span className="italic pc-shiny-text">
                <BlurText text="Predict everything." delayOffset={0.22} />
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.35 }}
              className="mx-auto mt-5 max-w-[660px] text-[15px] sm:text-[17px] leading-[1.6] text-[#DBEAFE]/85"
            >
              SubQ Savant reads all {data.corpus.files} files of{" "}
              <code className="rounded-md border border-white/15 bg-[#0B101B]/70 px-1.5 py-0.5 font-mono text-[14px] text-white">
                sqlglot
              </code>{" "}
              in one context window and predicts exact SQL output changes before
              a single test executes.
            </motion.p>

            {/* Tactile Pill CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.45 }}
              className="mt-7 flex flex-wrap items-center justify-center gap-3"
            >
              <button
                type="button"
                onClick={() => scrollTo("workbench")}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#05070B] shadow-[0_12px_36px_rgba(255,255,255,0.22)] hover:bg-[#EFF6FF] transition-all"
              >
                Launch Interactive Workbench
                <ArrowRight className="h-4 w-4" />
              </button>

              <Link
                href="/live"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#60A5FA]/45 bg-[#3B82F6]/25 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-xl shadow-[0_0_32px_rgba(59,130,246,0.35)] hover:bg-[#3B82F6]/40 transition-all"
              >
                Run Live on Savant 1.4
                <ArrowRight className="h-4 w-4" />
              </Link>

              <button
                type="button"
                onClick={() => {
                  setTourOpen(true);
                  applyTourStep(0);
                }}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full border border-[#60A5FA]/40 bg-[#0B101B]/85 px-5 py-2.5 text-sm font-semibold text-[#DBEAFE] backdrop-blur-xl shadow-[0_6px_24px_rgba(0,0,0,0.45)] hover:border-[#60A5FA] hover:text-white transition-all"
              >
                <Compass className="h-4 w-4 text-[#60A5FA]" />
                6-Step Judge Tour
              </button>
            </motion.div>
          </div>

          {/* =================================================================
              EMBEDDED LIVING INSTRUMENT WINDOW
             ================================================================= */}
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.52, ease: [0.16, 1, 0.3, 1] }}
            className="mt-12 lg:mt-16 rounded-2xl border border-white/[0.13] bg-[#0B101B]/92 backdrop-blur-2xl shadow-[0_32px_90px_-16px_rgba(0,0,0,0.95),0_0_90px_-24px_rgba(59,130,246,0.32)] overflow-hidden"
          >
            {/* Precision Instrument Window Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#070B14]/90 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                <span className="ml-2 font-mono text-[11px] text-[#94A3B8]">
                  precog://sqlglot@{data.corpus.commit.slice(0, 8)} ·{" "}
                  <span className="text-[#60A5FA]">{activeCase.id}</span> (
                  {activeCase.file.replace("sqlglot/", "")}:{activeCase.line})
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#94A3B8] pc-num">
                <span className="rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-0.5 text-[#34D399]">
                  {fmtPct(armA.warm_cache_pct)} Warm Prefix Cache
                </span>
                <span className="hidden sm:inline text-white/20">|</span>
                <span className="hidden sm:inline">
                  {data.dataset_label}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Compact Left Navigation Rail */}
              <aside className="hidden lg:flex lg:col-span-2 flex-col justify-between border-r border-white/[0.08] bg-[#070B14]/60 p-3.5">
                <div className="space-y-1">
                  <div className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-widest text-[#64748B]">
                    Instrument
                  </div>
                  {[
                    { icon: Activity, label: "Overview", active: true, onClick: () => scrollTo("workbench") },
                    { icon: Disc, label: "Dialect Wheel", active: false, onClick: () => scrollTo("workbench") },
                    { icon: Layers, label: "Oracle Runs", active: false, onClick: () => { runOracleReplay(); scrollTo("workbench"); } },
                    { icon: Receipt, label: "Thermal Receipt", active: false, onClick: () => scrollTo("receipt") },
                    { icon: Scissors, label: "128K Shear", active: sheared, onClick: () => setSheared((v) => !v) },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                        item.active
                          ? "bg-[#3B82F6]/20 text-white border border-[#3B82F6]/35"
                          : "text-[#94A3B8] hover:bg-white/[0.05] hover:text-white border border-transparent"
                      }`}
                    >
                      <item.icon className="h-3.5 w-3.5 text-[#60A5FA]" />
                      <span>{item.label}</span>
                    </button>
                  ))}

                  <Link
                    href="/live"
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#94A3B8] hover:bg-white/[0.05] hover:text-white transition-colors"
                  >
                    <FlaskConical className="h-3.5 w-3.5 text-[#34D399]" />
                    <span>Live Lab</span>
                  </Link>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#0B101B] p-2.5 font-mono text-[10px] text-[#94A3B8] space-y-1 pc-num">
                  <div className="text-[#CBD5E1] font-semibold">CORPUS PIN</div>
                  <div>{data.corpus.files} files · 3.43M chars</div>
                  <div className="text-[#34D399]">0 tests/ in prompt</div>
                </div>
              </aside>

              {/* Main Embedded Dashboard Interior */}
              <div className="lg:col-span-10 p-4 sm:p-5 lg:p-6 space-y-5">
                {/* Top Action Bar: Case Switcher + RUN ORACLE + Shear Toggle */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {data.cases.map((c) => {
                      const active = c.id === activeCase.id;
                      const dLoss =
                        c.arm_a_summary.overall.tp > c.arm_d_summary.overall.tp;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectCase(c.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-all pc-num ${
                            active
                              ? "border-[#3B82F6] bg-[#3B82F6]/20 text-white font-bold shadow-[0_0_16px_rgba(59,130,246,0.3)]"
                              : "border-white/10 bg-[#070B14] text-[#94A3B8] hover:border-white/25 hover:text-white"
                          }`}
                        >
                          <span>{c.id}</span>
                          {dLoss && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]"
                              title="Whole Compiler beats 128K Grep"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <ShearToggle
                      sheared={sheared}
                      onChange={setSheared}
                      compact
                    />
                    <button
                      type="button"
                      disabled={oracleRunning}
                      onClick={() => {
                        runOracleReplay();
                        scrollTo("workbench");
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#3B82F6] px-4 py-1.5 font-mono text-[11px] font-bold tracking-wide text-white shadow-[0_0_24px_rgba(59,130,246,0.45)] hover:bg-[#2563EB] disabled:opacity-60 transition-all"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      {oracleRunning
                        ? "EXECUTING ORACLE…"
                        : `RUN ORACLE (${fmtNum(data.corpus.oracle_cases)} SQL)`}
                    </button>
                  </div>
                </div>

                {/* 3 Live Instrument Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                  {/* Card 1: Animated Radial Semicircle Gauge */}
                  <SpotlightCard className="p-4 flex flex-col justify-between bg-[#070B14]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
                        {sheared ? "128K Grep F1" : "Whole-Compiler F1"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          sheared
                            ? "bg-[#EF4444]/15 text-[#FCA5A5] border border-[#EF4444]/30"
                            : "bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/30"
                        }`}
                      >
                        {sheared ? `-${f1DeltaPts} pts` : `+${f1DeltaPts} pts vs 128K`}
                      </span>
                    </div>

                    <div className="my-2 flex justify-center">
                      <RadialArcGauge
                        value={heroGaugeF1}
                        sheared={sheared}
                        label={sheared ? "SHEARED TO 128K" : "866K · 1 PASS"}
                        sublabel={`DEEP Recall: ${fmtPct(
                          sheared ? armD.deep.recall : armA.deep.recall
                        )} (${sheared ? `-${deepRecallDeltaPts} pts vs 866K` : `+${deepRecallDeltaPts} pts`})`}
                      />
                    </div>
                  </SpotlightCard>

                  {/* Card 2: Exact Byte-Equal SQL Counter + Emerald Sparkline */}
                  <SpotlightCard className="p-4 flex flex-col justify-between bg-[#070B14]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
                        Exact Byte-Equal SQL (Non-Exc)
                      </span>
                      <Link
                        href="/judges"
                        className="font-mono text-[10.5px] text-[#60A5FA] hover:underline"
                      >
                        Ledger ↗
                      </Link>
                    </div>

                    <div className="my-3">
                      <div className="flex items-baseline gap-2">
                        <CountUp
                          value={heroExactHits}
                          className={`font-sans text-[42px] font-bold tracking-tight leading-none ${
                            sheared ? "text-[#FCA5A5]" : "text-white"
                          }`}
                        />
                        <span className="font-mono text-lg text-[#64748B] pc-num">
                          / {heroExactTotal}
                        </span>
                      </div>
                      <div className="mt-1.5 font-mono text-[11px] text-[#94A3B8] pc-num">
                        {sheared ? (
                          <span className="text-[#F87171]">
                            128K Grep drops to {armD.exact_non_exc_hits}/{heroExactTotal} exact SQL
                          </span>
                        ) : (
                          <span>
                            vs{" "}
                            <span className="text-[#F87171] font-semibold">
                              {armD.exact_non_exc_hits}/{heroExactTotal}
                            </span>{" "}
                            on 128K Grep
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Per-case Exact SQL Sparkline */}
                    <div className="pt-2 border-t border-white/[0.08]">
                      <div className="flex items-center justify-between text-[10px] font-mono text-[#64748B] mb-1">
                        <span>M01 → M08 exact rate</span>
                        <span className={sheared ? "text-[#F87171]" : "text-[#34D399]"}>
                          {((heroExactHits / Math.max(1, heroExactTotal)) * 100).toFixed(1)}%
                        </span>
                      </div>
                      <svg viewBox="0 0 180 40" className="w-full h-9 overflow-visible">
                        <polyline
                          fill="none"
                          stroke={sheared ? "#EF4444" : "#10B981"}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={sparkPoints}
                        />
                      </svg>
                    </div>
                  </SpotlightCard>

                  {/* Card 3: LIVE THERMAL RECEIPT PRINTER SLOT */}
                  <div className="rounded-2xl border border-white/[0.09] bg-[#070B14] p-3.5 flex flex-col justify-between">
                    <ThermalReceipt
                      compact
                      activeCase={activeCase}
                      corpusCommit={data.corpus.commit}
                      corpusFiles={data.corpus.files}
                      oracleCases={data.corpus.oracle_cases}
                      oracleRuntimeS={data.corpus.oracle_runtime_s}
                      extrudeKey={`${activeCase.id}-${receiptKey}`}
                      onReprint={() => setReceiptKey((k) => k + 1)}
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 2: COMPILER MONOLITH & OPTICAL REFRACTION SHOWCASE
         ===================================================================== */}
      <section className="relative py-16 lg:py-24 border-t border-white/[0.07] pc-grid-bg">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
          <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-xs text-[#60A5FA] uppercase tracking-widest">
                <Cpu className="h-3.5 w-3.5" />
                Optical Refraction · 6-Layer Causal Chain
              </div>
              <h2 className="mt-2 font-display text-[36px] sm:text-[48px] leading-[1.04] text-white">
                Why 128K retrieval physically snaps.
              </h2>
            </div>
            <p className="max-w-[46ch] text-sm text-[#94A3B8] leading-relaxed">
              A single operator swap in{" "}
              <code className="font-mono text-xs text-[#DBEAFE]">optimizer/simplify.py</code>{" "}
              refracts through dynamic{" "}
              <code className="font-mono text-xs text-[#60A5FA]">
                getattr(self, f&quot;&#123;key&#125;_sql&quot;)
              </code>{" "}
              dispatch into 31 SQL dialects. Lexical search only sees 14.8% of the prism.
            </p>
          </div>

          <SpotlightCard
            spotlightColor="rgba(59, 130, 246, 0.22)"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left: Leica/Dieter Rams Compiler Monolith Studio Render */}
            <div className="lg:col-span-7 relative min-h-[300px] sm:min-h-[380px] bg-[#05070B] overflow-hidden border-b lg:border-b-0 lg:border-r border-white/[0.08]">
              <img
                src="/images/compiler-monolith.jpg"
                alt="Optical crystal prism refracting a cobalt beam through 6 smoked-glass compiler layers into emerald and cobalt SQL dialect rays"
                className="h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070B] via-transparent to-[#05070B]/20" />

              {/* Animated Hairline SVG Optical Callout Overlay */}
              <svg
                viewBox="0 0 640 360"
                className="pointer-events-none absolute inset-0 h-full w-full font-mono"
                aria-hidden="true"
              >
                <line
                  x1="36"
                  y1="52"
                  x2="188"
                  y2="132"
                  stroke="rgba(96,165,250,0.55)"
                  strokeWidth="1"
                  className="pc-hairline-anim"
                />
                <circle cx="188" cy="132" r="3" fill="#60A5FA" />
                <text x="36" y="42" fill="#93C5FD" fontSize="10">
                  1-LINE DIFF · 866K STATIC PREFIX
                </text>

                <line
                  x1="430"
                  y1="312"
                  x2="588"
                  y2="242"
                  stroke="rgba(52,211,153,0.55)"
                  strokeWidth="1"
                  className="pc-hairline-anim"
                />
                <circle cx="430" cy="312" r="3" fill="#34D399" />
                <text x="410" y="330" fill="#6EE7B7" fontSize="10">
                  31 DIALECTS · {fmtNum(data.corpus.oracle_cases)} ORACLE BEHAVIORS
                </text>
              </svg>
            </div>

            {/* Right: 6-Layer Compiler Wafer Breakdown */}
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between bg-[#0B101B]/95">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
                    6 Smoked-Glass Compiler Wafers
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#60A5FA] pc-num">
                    {fmtNum(data.ribbon.prompt_tokens_full)} tokens
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {pipelineLayers.map((layer) => (
                    <div
                      key={layer.id}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#05070B]/70 px-3.5 py-2.5 hover:border-[#3B82F6]/45 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-[10px] font-bold text-[#60A5FA]">
                          {layer.id}
                        </span>
                        <div className="min-w-0">
                          <div className="font-sans text-sm font-semibold text-white">
                            {layer.name}
                          </div>
                          <div className="font-mono text-[11px] text-[#94A3B8] truncate">
                            {layer.files} files · {layer.desc}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#CBD5E1] pc-num">
                        {layer.tokens}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3 font-mono text-xs pc-num">
                <span className="text-[#94A3B8]">
                  128K budget holds{" "}
                  <strong className="text-[#F87171]">
                    {(data.ribbon.baseline_share * 100).toFixed(1)}%
                  </strong>{" "}
                  of sqlglot
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSheared(true);
                    scrollTo("workbench");
                  }}
                  className="inline-flex items-center gap-1 text-[#60A5FA] hover:text-white transition-colors"
                >
                  Test 128K Shear
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
                      </div>
          </SpotlightCard>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: INTERACTIVE DIALECT WHEEL & ACTION THEATRE WORKBENCH
         ===================================================================== */}
      <section
        id="workbench"
        className="scroll-mt-20 py-16 lg:py-24 border-t border-white/[0.07] bg-[#05070B]"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-mono text-xs text-[#60A5FA] uppercase tracking-widest">
                Precision Astrolabe · 186 Files × 31 SQL Dialects
              </div>
              <h2 className="mt-1.5 font-display text-[36px] sm:text-[46px] leading-[1.04] text-white">
                Interactive Compiler Workbench &amp; Oracle Theatre
              </h2>
            </div>
            <span className="rounded-full border border-white/10 bg-[#0B101B] px-3.5 py-1.5 font-mono text-xs text-[#CBD5E1]">
              {data.cases.length} Real DEEP Mutants · Zero API Key Required
            </span>
          </div>

          <div className="rounded-2xl border border-white/[0.11] bg-[#0B101B] shadow-[0_24px_80px_-24px_rgba(0,0,0,0.9)] overflow-hidden">
            {/* Case Selector Rail */}
            <div className="border-b border-white/[0.08] bg-[#070B14] px-4 py-3.5 sm:px-6">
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
                      className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 font-mono text-xs transition-all pc-num ${
                        isActive
                          ? "border-[#3B82F6] bg-[#3B82F6]/20 text-white font-semibold shadow-[0_0_20px_rgba(59,130,246,0.28)]"
                          : "border-white/10 bg-[#0B101B] text-[#94A3B8] hover:border-white/25 hover:text-white"
                      }`}
                    >
                      <span>{c.id}</span>
                      <span className="text-[11px] opacity-75 hidden sm:inline">
                        {c.file.split("/").pop()}:{c.line}
                      </span>
                      {dLoss && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]"
                          title="Whole Compiler outperforms 128K Grep"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1-Line Diff Strip + Shear Toggle Bar */}
            <div className="border-b border-white/[0.08] px-4 py-4 sm:px-6 space-y-3.5 bg-[#0B101B]">
              <div className="rounded-xl border border-white/[0.09] bg-[#05070B] px-4 py-3 font-mono text-xs overflow-x-auto pc-num">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
                  <span>
                    {activeCase.file}:{activeCase.line}
                    {activeCase.symbol ? ` · def ${activeCase.symbol}()` : ""}
                  </span>
                  <span>
                    {activeCase.n_flips} oracle flips ({activeCase.n_deep_flips}{" "}
                    DEEP) · {activeCase.affected_dialects.length} dialects
                  </span>
                </div>
                <div className="text-[#FCA5A5] whitespace-pre">
                  - {activeCase.diff_removed.trim()}
                </div>
                <div className="text-[#6EE7B7] whitespace-pre">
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
              {/* Left: Dark Obsidian Astrolabe & Hop Chain */}
              <div className="lg:col-span-6 p-5 sm:p-6 lg:border-r border-b lg:border-b-0 border-white/[0.08]">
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
                <div className="mt-4 pt-3.5 border-t border-white/[0.08]">
                  <div className="text-[10.5px] font-mono uppercase tracking-widest text-[#64748B] mb-2">
                    Predicted Causal Hops
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    {activeCase.hops.map((hop, idx) => (
                      <React.Fragment key={`${hop.file}-${hop.line}-${idx}`}>
                        <span
                          className={`rounded-lg border px-2.5 py-1 ${
                            hop.is_dispatch
                              ? "border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#93C5FD]"
                              : "border-white/10 bg-[#05070B] text-[#E2E8F0]"
                          }`}
                        >
                          {hop.label}
                        </span>
                        {idx < activeCase.hops.length - 1 && (
                          <span className="text-[#64748B]">→</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Action Theatre & 24 Stamped Candidates */}
              <div className="lg:col-span-6 p-5 sm:p-6 flex flex-col bg-[#080C15]">
                {/* Oracle Trigger Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-white/[0.08]">
                  <button
                    type="button"
                    disabled={oracleRunning}
                    onClick={runOracleReplay}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#3B82F6] px-5 py-2 text-xs font-mono font-bold tracking-wide text-white shadow-[0_0_24px_rgba(59,130,246,0.45)] hover:bg-[#2563EB] disabled:opacity-60 transition-all"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {oracleRunning
                      ? "EXECUTING ORACLE…"
                      : `RUN ORACLE (${fmtNum(data.corpus.oracle_cases)} SQL)`}
                  </button>

                  <div className="flex items-center gap-2 font-mono text-xs text-[#94A3B8] pc-num">
                    {oracleRunning || oracleStamped ? (
                      <span className="text-[#34D399]">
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
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-[#CBD5E1] hover:border-white/30"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 4-Stage Named Progress Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 py-3 border-b border-white/[0.08]">
                  {oracleStages.map((label, idx) => {
                    const done = oracleStamped || oracleStage > idx;
                    const active = oracleRunning && oracleStage === idx;
                    return (
                      <div
                        key={label}
                        className={`rounded-lg border px-2 py-1.5 font-mono text-[10.5px] transition-colors ${
                          done
                            ? "border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399] font-semibold"
                            : active
                              ? "border-[#3B82F6]/50 bg-[#3B82F6]/20 text-[#93C5FD] font-semibold"
                              : "border-white/[0.07] bg-[#05070B] text-[#64748B]"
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
                          ? "border-white bg-white text-[#05070B] font-semibold"
                          : "border-white/10 bg-[#05070B] text-[#94A3B8] hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Scrollable Candidate Verdict Ledger */}
                <div className="flex-1 max-h-[450px] overflow-y-auto divide-y divide-white/[0.07] border-t border-white/[0.08]">
                  {filteredCandidates.map((cand, idx) => {
                    const isExpanded = expandedCandId === cand.id;
                    const activePred = sheared ? cand.arm_d : cand.arm_a;

                    return (
                      <motion.div
                        key={`${activeCase.id}-${cand.id}`}
                        initial={
                          oracleStamped
                            ? { opacity: 0.65, scale: 0.985 }
                            : false
                        }
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          duration: 0.24,
                          delay: oracleStamped ? Math.min(idx * 0.03, 0.45) : 0,
                        }}
                        className="py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCandId(isExpanded ? null : cand.id)
                          }
                          className="w-full text-left flex items-start justify-between gap-2 hover:bg-white/[0.03] rounded-lg px-2 py-1.5 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                              <span className="font-bold text-white">
                                {cand.id}
                              </span>
                              <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[#CBD5E1]">
                                {cand.src} → {cand.dst}
                              </span>
                              {cand.is_deep && (
                                <span className="rounded border border-[#3B82F6]/35 bg-[#3B82F6]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#93C5FD]">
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
                            <div className="mt-1 truncate font-mono text-xs text-[#CBD5E1]">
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

                        {/* Expandable Syntax-Colored SQL Byte-Diff Viewer */}
                        {isExpanded && (
                          <div className="mt-2 mx-1.5 rounded-xl border border-white/10 bg-[#05070B] p-3.5 font-mono text-[11.5px] space-y-2.5">
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-[#64748B] mb-1">
                                Input SQL ({cand.src} → {cand.dst})
                              </div>
                              <div className="rounded-lg bg-[#0B101B] border border-white/10 px-3 py-2 text-[#F8FAFC] break-all">
                                {cand.sql}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <div className="text-[10px] uppercase tracking-wider text-[#64748B] mb-1">
                                  HEAD Output (Before Edit)
                                </div>
                                <div className="rounded-lg bg-[#0B101B] border border-white/10 px-3 py-2 text-[#CBD5E1] break-all">
                                  {cand.head_output}
                                </div>
                              </div>

                              <div>
                                <div className="text-[10px] uppercase tracking-wider text-[#64748B] mb-1">
                                  Oracle Actual (After Edit)
                                </div>
                                <div
                                  className={`rounded-lg border px-3 py-2 break-all ${
                                    cand.oracle_changed
                                      ? "bg-[#EF4444]/10 border-[#EF4444]/35 text-[#FCA5A5]"
                                      : "bg-[#0B101B] border-white/10 text-[#CBD5E1]"
                                  }`}
                                >
                                  {cand.oracle_changed
                                    ? cand.oracle_output ?? "(Exception)"
                                    : "Unchanged (matches HEAD)"}
                                </div>
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#64748B] mb-1">
                                <span>
                                  {sheared
                                    ? "128K Grep Predicted Output"
                                    : "Savant 1.4 (866K) Predicted Output"}
                                </span>
                                {activePred.exact_match && (
                                  <span className="font-bold text-[#34D399]">
                                    BYTE-EQUAL TO ORACLE
                                  </span>
                                )}
                              </div>
                              <div
                                className={`rounded-lg border px-3 py-2 break-all ${
                                  activePred.exact_match
                                    ? "bg-[#10B981]/12 border-[#10B981]/40 text-[#6EE7B7]"
                                    : activePred.pred_changed
                                      ? "bg-[#3B82F6]/15 border-[#3B82F6]/40 text-[#93C5FD]"
                                      : "bg-[#0B101B] border-white/10 text-[#64748B]"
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
          SECTION 4: EDITORIAL COBALT SPIRAL INTERLUDE
          (Reverse Causality / BACKTRACE — High-Contrast Alabaster Band)
         ===================================================================== */}
      <section className="relative overflow-hidden bg-[#ECE8DE] text-[#0A1931] border-y border-white/10">
        {/* Top solid cobalt gallery band + fine-art spiral canvas */}
        <div className="relative h-[220px] sm:h-[300px] lg:h-[360px] w-full overflow-hidden">
          <img
            src="/images/cobalt-spiral.jpg"
            alt="Concentric stippled electric cobalt orbits converging on a central dark monolith under a cobalt horizon"
            className="h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#ECE8DE] to-transparent" />
        </div>

        <div className="relative mx-auto max-w-[1360px] px-4 pb-16 pt-2 sm:px-6 lg:px-10 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#0038A8]/25 bg-[#0038A8]/10 px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0038A8]">
                <Sparkles className="h-3.5 w-3.5" />
                Reverse Causality · BACKTRACE
              </div>

              <h2 className="font-display text-[40px] sm:text-[54px] leading-[1.02] tracking-[-0.02em] text-[#051B47]">
                8 SQL outputs broke. 186 files. Zero stack trace.{" "}
                <span className="italic text-[#0038A8]">
                  One cached prefix finds the line.
                </span>
              </h2>

              <p className="max-w-[58ch] text-base leading-relaxed text-[#1E3A5F]">
                Give SubQ Savant 1.4 only the broken SQL symptom pairs—with the
                diff completely hidden. Reusing the exact same 866K cached
                compiler prefix, BACKTRACE walks backward through generator,
                optimizer, and parser to pinpoint the exact{" "}
                <code className="rounded bg-[#0038A8]/10 px-1.5 py-0.5 font-mono text-sm font-semibold text-[#0038A8]">
                  file:line
                </code>{" "}
                and verify a minimal operator patch against all{" "}
                {fmtNum(data.corpus.oracle_cases)} oracle tests.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/live?mode=backtrace"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#0038A8] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_14px_34px_-10px_rgba(0,56,168,0.55)] hover:bg-[#002B82] transition-all"
                >
                  Run BACKTRACE Live
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/judges"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#0038A8]/30 bg-white/75 px-5 py-2.5 text-sm font-semibold text-[#051B47] hover:border-[#0038A8] transition-colors"
                >
                  Inspect Proof Ledger
                </Link>
              </div>
            </div>

            {/* Right: Architectural Reverse-Causality Figure (Real M02 Symptom Queries) */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#0038A8]/20 bg-[#F7F5EF] p-5 shadow-[0_20px_50px_-20px_rgba(5,27,71,0.18)]">
                <div className="flex items-center justify-between border-b border-[#0038A8]/15 pb-2.5 mb-3 font-mono text-[10.5px] text-[#0038A8]">
                  <span>FIG. 04 — M02 BACKTRACE CONVERGENCE</span>
                  <span>99.8% CACHE HIT</span>
                </div>

                <svg
                  viewBox="0 0 420 230"
                  className="w-full h-auto font-mono"
                  role="img"
                  aria-label="Architectural diagram showing real M02 failing SQL queries across duckdb to spark and snowflake to presto converging onto simplify.py line 389"
                >
                  {/* Left: 6 real failing SQL symptom queries from M02 (simplify.py:389) */}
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
                        d={`M 156 ${node.y} C 210 ${node.y}, 224 116, 286 116`}
                        fill="none"
                        stroke="#0038A8"
                        strokeWidth="1.2"
                        strokeOpacity="0.65"
                        className="pc-hairline-anim"
                      />
                      <rect
                        x="6"
                        y={node.y - 12}
                        width="150"
                        height="24"
                        rx="6"
                        fill="#FFFFFF"
                        stroke="#0038A8"
                        strokeOpacity="0.35"
                      />
                      <circle cx="17" cy={node.y} r="3" fill="#DC2626" />
                      <text
                        x="26"
                        y={node.y + 3.5}
                        fill="#051B47"
                        fontSize="8.8"
                        fontWeight="600"
                      >
                        {node.label}
                      </text>
                      {i === 2 && (
                        <text x="186" y="106" fill="#0038A8" fontSize="8.5">
                          866K PREFIX
                        </text>
                      )}
                    </g>
                  ))}

                  {/* Right: Converged Root Cause Monolith */}
                  <rect
                    x="286"
                    y="72"
                    width="128"
                    height="88"
                    rx="10"
                    fill="#0038A8"
                  />
                  <text
                    x="350"
                    y="98"
                    textAnchor="middle"
                    fill="#BFDBFE"
                    fontSize="9"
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
                  <text
                    x="350"
                    y="138"
                    textAnchor="middle"
                    fill="#6EE7B7"
                    fontSize="9.2"
                    fontWeight="600"
                  >
                    {fmtNum(data.corpus.oracle_cases)} / {fmtNum(data.corpus.oracle_cases)} OK
                  </text>
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 5: TACTILE THERMAL VERIFICATION RECEIPT STUDIO
         ===================================================================== */}
      <section
        id="receipt"
        className="scroll-mt-20 py-16 lg:py-24 bg-[#05070B] pc-grid-bg"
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
                <div className="font-mono text-xs text-[#60A5FA] uppercase tracking-widest">
                  Cryptographic &amp; Deterministic Proof
                </div>
                <h2 className="mt-2 font-display text-[36px] sm:text-[48px] leading-[1.04] text-white">
                  Falsifiable down to the byte.
                </h2>
                <p className="mt-3 max-w-[58ch] text-sm sm:text-base text-[#94A3B8] leading-relaxed">
                  Every prediction on this page is backed by a real SubQ Savant
                  1.4 server-issued request ID, exact prompt/cache token
                  accounting, and a deterministic SHA-256 hash over the frozen
                  gate.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <SpotlightCard className="p-4">
                  <div className="font-mono text-[10.5px] font-bold text-[#60A5FA]">
                    01 · ONE PASS
                  </div>
                  <div className="mt-1.5 font-sans text-2xl font-bold text-white pc-num">
                    {fmtPct(armA.warm_cache_pct)}
                  </div>
                  <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
                    Warm prefix cache hit over all {fmtNum(data.ribbon.prompt_tokens_full)}{" "}
                    tokens of <code className="font-mono">sqlglot</code>.
                  </p>
                </SpotlightCard>

                <SpotlightCard className="p-4">
                  <div className="font-mono text-[10.5px] font-bold text-[#34D399]">
                    02 · EXACT SQL
                  </div>
                  <div className="mt-1.5 font-sans text-2xl font-bold text-white pc-num">
                    {armA.exact_non_exc_hits} / {armA.exact_non_exc_total}
                  </div>
                  <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
                    Byte-identical predicted SQL outputs vs{" "}
                    {armD.exact_non_exc_hits}/{armD.exact_non_exc_total} on 128K Grep.
                  </p>
                </SpotlightCard>

                <SpotlightCard className="p-4">
                  <div className="font-mono text-[10.5px] font-bold text-[#F59E0B]">
                    03 · ZERO LEAKAGE
                  </div>
                  <div className="mt-1.5 font-sans text-2xl font-bold text-white pc-num">
                    {fmtNum(data.corpus.oracle_cases)}
                  </div>
                  <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
                    Executable oracle behaviors in {data.corpus.oracle_runtime_s} s;{" "}
                    <code className="font-mono">tests/</code> strictly held out.
                  </p>
                </SpotlightCard>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  href="/judges"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#05070B] hover:bg-[#EFF6FF] transition-colors"
                >
                  Open Judges Proof Ledger
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/docs"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/15 bg-[#0B101B] px-5 py-2.5 text-xs font-semibold text-[#E2E8F0] hover:border-[#3B82F6] transition-colors"
                >
                  Read Architecture &amp; Zero-Key Replay
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer
        dark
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
