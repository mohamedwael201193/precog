"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { BlurText, StarlightCanvas } from "./KineticPrimitives";
import { HeroOpticalCanvas } from "./HeroOpticalCanvas";
import { fmtNum } from "@/lib/benchmark";

/* ─── Real sqlglot 1-line compiler diffs from the benchmark ─── */
const HERO_DIFFS = [
  {
    id: "M02",
    file: "optimizer/simplify.py",
    line: 389,
    removed: "if isinstance(this, exp.Or):",
    added: "if isinstance(this, exp.And):",
    desc: "or → and in simplify",
  },
  {
    id: "M06",
    file: "dialects/athena.py",
    line: 150,
    removed: "if source.args.get('kind') != target.args.get('kind'):",
    added: "if source.args.get('kind') == target.args.get('kind'):",
    desc: "!= → == in Athena cast",
  },
  {
    id: "M14",
    file: "generator.py",
    line: 1842,
    removed: 'return f"/* {text} */"',
    added: 'return ""',
    desc: "strip keep_comments",
  },
] as const;

type ArmChoice = "A" | "D";

const PIPELINE_STAGES = [
  { label: "Lexer", x: 24 },
  { label: "Parser", x: 102 },
  { label: "AST", x: 180 },
  { label: "Optimizer", x: 258 },
  { label: "Generator", x: 342 },
  { label: "31 Dialects", x: 432 },
] as const;

const SAMPLE_OUTPUTS: Record<
  string,
  Record<ArmChoice, { changed: boolean; sql: string }>
> = {
  M02: {
    A: {
      changed: true,
      sql: "SELECT * FROM t WHERE (a AND b) -- was (a OR b)",
    },
    D: {
      changed: false,
      sql: "-- NO LEXICAL PATH: BM25 missed optimizer/simplify.py",
    },
  },
  M06: {
    A: {
      changed: true,
      sql: "CAST(col AS VARCHAR) -- type equality inverted",
    },
    D: {
      changed: true,
      sql: "CAST(col AS VARCHAR) -- partial: same file, BM25 hit",
    },
  },
  M14: {
    A: {
      changed: true,
      sql: "SELECT 1 -- comment stripped from all 31 dialects",
    },
    D: {
      changed: true,
      sql: "SELECT 1 -- partial: BM25 hit generator.py",
    },
  },
};

/* ─── Pulse animation along the 6-stage pipeline ─── */
function PipelinePulse({
  active,
  stage,
}: {
  active: boolean;
  stage: number;
}) {
  if (!active || stage < 0) return null;
  const targetX = PIPELINE_STAGES[Math.min(stage, 5)].x + 36;
  return (
    <motion.circle
      cx={targetX}
      cy={20}
      r={6}
      fill="#1D4ED8"
      fillOpacity={0.9}
      initial={{ cx: 24, opacity: 0, scale: 0.5 }}
      animate={{ cx: targetX, opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
    />
  );
}

interface HeroSimulationStageProps {
  oracleCases: number;
  promptTokens: number;
  cacheHitPct: number;
  dialectCount: number;
  corpusFiles: number;
}

export function HeroSimulationStage({
  oracleCases,
  promptTokens,
  cacheHitPct,
  dialectCount,
  corpusFiles,
}: HeroSimulationStageProps) {
  const [selectedDiff, setSelectedDiff] = useState(0);
  const [arm, setArm] = useState<ArmChoice>("A");
  const [pulseStage, setPulseStage] = useState(-1);
  const [showResult, setShowResult] = useState(false);
  const timerRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const t of timerRef.current) window.clearTimeout(t);
    timerRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const fireSimulation = useCallback(
    (diffIdx: number) => {
      clearTimers();
      setSelectedDiff(diffIdx);
      setShowResult(false);
      setPulseStage(0);

      for (let i = 1; i <= 5; i++) {
        timerRef.current.push(
          window.setTimeout(() => setPulseStage(i), i * 180)
        );
      }
      timerRef.current.push(
        window.setTimeout(() => {
          setPulseStage(-1);
          setShowResult(true);
        }, 1200)
      );
    },
    [clearTimers]
  );

  const diff = HERO_DIFFS[selectedDiff];
  const output = SAMPLE_OUTPUTS[diff.id][arm];

  return (
    <section className="pc-hero relative overflow-hidden pt-28 pb-24 sm:pt-36 sm:pb-32 lg:pt-40 lg:pb-40">
      <HeroOpticalCanvas />
      <StarlightCanvas className="opacity-40" />

      <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* ── Left Column: Editorial Typography ── */}
          <div className="lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0B101B]/80 px-4 py-1.5 backdrop-blur-xl"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3B82F6]" />
              <span className="font-mono text-[11px] font-medium tracking-wide text-[#E2E8F0] whitespace-nowrap pc-num">
                {corpusFiles} files · 1 pass · 0 tests executed
              </span>
            </motion.div>

            <h1 className="mt-6 font-display text-[44px] sm:text-[56px] lg:text-[66px] leading-[1.0] tracking-[-0.025em] text-[#F8FAFC]">
              <BlurText text="Compile nothing." delayOffset={0.05} />
              <br />
              <span className="italic text-[#E2E8F0]">
                <BlurText text="Predict everything." delayOffset={0.22} />
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.35 }}
              className="mt-5 max-w-[520px] text-[15px] sm:text-[16px] leading-[1.6] text-[#CBD5E1]"
            >
              One context window holds an entire SQL compiler. It predicts exact
              output changes across {dialectCount} dialects — {fmtNum(oracleCases)} verified
              behaviors, zero tests executed.
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.45 }}
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              <Link
                href="/live"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-[#F4F4F5] transition-colors"
              >
                Run Live Lab
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/judges"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/15 transition-colors"
              >
                Inspect {fmtNum(oracleCases)}-SQL Ledger
              </Link>
            </motion.div>

            {/* Live Telemetry Strip */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.5 }}
              className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#94A3B8] pc-num"
            >
              <span>
                <strong className="text-[#E2E8F0]">95.6%</strong> F1
              </span>
              <span className="text-[#3B82F6]/50">·</span>
              <span>
                <strong className="text-[#E2E8F0]">
                  {fmtNum(promptTokens)}
                </strong>{" "}
                tokens
              </span>
              <span className="text-[#3B82F6]/50">·</span>
              <span>
                <strong className="text-[#E2E8F0]">
                  {cacheHitPct.toFixed(1)}%
                </strong>{" "}
                cache hit
              </span>
              <span className="text-[#3B82F6]/50">·</span>
              <span>
                <strong className="text-[#E2E8F0]">{dialectCount}</strong> SQL
                dialects
              </span>
            </motion.div>
          </div>

          {/* ── Right Column: Living Interactive Mini-Simulator ── */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            <div className="rounded-2xl border border-white/10 bg-[#0B101B]/80 backdrop-blur-xl shadow-[0_8px_40px_rgba(29,78,216,0.08)] overflow-hidden">
              {/* Header Bar */}
              <div className="flex items-center justify-between border-b border-white/8 px-4 py-2.5">
                <span className="font-mono text-[11px] font-semibold text-[#94A3B8] tracking-wide">
                  PRECOG MINI-SIMULATOR
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setArm("A")}
                    className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-bold transition-colors ${
                      arm === "A"
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-white/5 text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    ARM A · 866K
                  </button>
                  <button
                    type="button"
                    onClick={() => setArm("D")}
                    className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-bold transition-colors ${
                      arm === "D"
                        ? "bg-[#B91C1C] text-white"
                        : "bg-white/5 text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    ARM D · 128K
                  </button>
                </div>
              </div>

              {/* Diff Selector Pills */}
              <div className="border-b border-white/8 px-4 py-2.5 flex flex-wrap gap-2">
                {HERO_DIFFS.map((d, i) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => fireSimulation(i)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] transition-all ${
                      selectedDiff === i
                        ? "border-[#3B82F6] bg-[#1D4ED8]/20 text-[#60A5FA] font-semibold"
                        : "border-white/10 text-[#94A3B8] hover:border-[#3B82F6]/50 hover:text-[#E2E8F0]"
                    }`}
                  >
                    <span className="font-bold">{d.id}</span>{" "}
                    <span className="hidden sm:inline opacity-75">
                      {d.file}:{d.line}
                    </span>
                  </button>
                ))}
              </div>

              {/* 1-Line Diff Display */}
              <div className="border-b border-white/8 px-4 py-3">
                <div className="font-mono text-[10px] text-[#94A3B8] mb-1.5">
                  {diff.file}:{diff.line} — {diff.desc}
                </div>
                <div className="rounded-lg bg-[#09090B] border border-white/5 px-3 py-2 font-mono text-[11px]">
                  <div className="text-[#F87171]">- {diff.removed}</div>
                  <div className="text-[#4ADE80]">+ {diff.added}</div>
                </div>
              </div>

              {/* 6-Stage Compiler Pipeline SVG */}
              <div className="border-b border-white/8 px-4 py-3">
                <svg
                  viewBox="0 0 520 40"
                  className="w-full h-auto"
                  role="img"
                  aria-label="6-stage compiler pipeline: Lexer, Parser, AST, Optimizer, Generator, 31 Dialects"
                >
                  {PIPELINE_STAGES.map((stage, i) => {
                    const isLit =
                      pulseStage >= i ||
                      (showResult && output.changed);
                    return (
                      <g key={stage.label}>
                        {/* Connection line to next stage */}
                        {i < PIPELINE_STAGES.length - 1 && (
                          <line
                            x1={stage.x + 68}
                            y1={20}
                            x2={PIPELINE_STAGES[i + 1].x}
                            y2={20}
                            stroke={
                              pulseStage > i
                                ? "#3B82F6"
                                : "rgba(255,255,255,0.1)"
                            }
                            strokeWidth={1}
                          />
                        )}
                        {/* Stage box */}
                        <rect
                          x={stage.x}
                          y={4}
                          width={68}
                          height={32}
                          rx={6}
                          fill={isLit ? "rgba(29,78,216,0.15)" : "rgba(255,255,255,0.03)"}
                          stroke={isLit ? "#3B82F6" : "rgba(255,255,255,0.08)"}
                          strokeWidth={1}
                        />
                        <text
                          x={stage.x + 34}
                          y={24}
                          textAnchor="middle"
                          fill={isLit ? "#60A5FA" : "#71717A"}
                          fontSize={9}
                          fontWeight={600}
                          fontFamily="monospace"
                        >
                          {stage.label}
                        </text>
                      </g>
                    );
                  })}
                  <PipelinePulse active={pulseStage >= 0} stage={pulseStage} />
                </svg>
              </div>

              {/* Result Panel */}
              <div className="px-4 py-3.5 min-h-[72px]">
                <AnimatePresence mode="wait">
                  {showResult ? (
                    <motion.div
                      key={`${diff.id}-${arm}-result`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{
                        type: "spring",
                        stiffness: 200,
                        damping: 20,
                      }}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                            output.changed
                              ? arm === "A"
                                ? "bg-[#047857]/20 text-[#4ADE80] border border-[#047857]/30"
                                : "bg-[#B91C1C]/20 text-[#F87171] border border-[#B91C1C]/30"
                              : "bg-white/5 text-[#71717A] border border-white/10"
                          }`}
                        >
                          {output.changed
                            ? arm === "A"
                              ? "PREDICTED FLIP ✓"
                              : "PARTIAL / MISS"
                            : "NO LEXICAL PATH"}
                        </span>
                        <span className="font-mono text-[10px] text-[#94A3B8]">
                          {arm === "A" ? "866K whole compiler" : "128K grep + BM25"}
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#09090B] border border-white/5 px-3 py-2 font-mono text-[11px] text-[#E2E8F0]">
                        {output.sql}
                      </div>
                    </motion.div>
                  ) : pulseStage >= 0 ? (
                    <motion.div
                      key="processing"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-2 font-mono text-[11px] text-[#60A5FA]"
                    >
                      <motion.span
                        animate={{ opacity: [0.4, 1, 0.4] }}
                        transition={{ repeat: Infinity, duration: 1 }}
                      >
                        ●
                      </motion.span>
                      Tracing signal through{" "}
                      {PIPELINE_STAGES[Math.min(pulseStage, 5)].label}…
                    </motion.div>
                  ) : (
                    <motion.div
                      key="idle"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="font-mono text-[11px] text-[#71717A]"
                    >
                      Click a mutation above to trace its signal through the
                      compiler pipeline →
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Smooth obsidian-to-alabaster transition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent via-[#05070B]/60 to-[#FAF9F6]"
      />
    </section>
  );
}
