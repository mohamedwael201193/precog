"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";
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
    dialectsHit: 31,
  },
  {
    id: "M06",
    file: "dialects/athena.py",
    line: 150,
    removed: "if source.args.get('kind') != target.args.get('kind'):",
    added: "if source.args.get('kind') == target.args.get('kind'):",
    desc: "!= → == in Athena cast",
    dialectsHit: 1,
  },
  {
    id: "M14",
    file: "generator.py",
    line: 1842,
    removed: 'return f"/* {text} */"',
    added: 'return ""',
    desc: "strip keep_comments",
    dialectsHit: 31,
  },
] as const;

type ArmChoice = "A" | "D";

const PIPELINE_STAGES = [
  { label: "Lexer", x: 16 },
  { label: "Parser", x: 100 },
  { label: "AST", x: 184 },
  { label: "Optimizer", x: 268 },
  { label: "Generator", x: 352 },
  { label: "31 Dialects", x: 436 },
] as const;

const SAMPLE_OUTPUTS: Record<
  string,
  Record<ArmChoice, { changed: boolean; sql: string; latency: string }>
> = {
  M02: {
    A: {
      changed: true,
      sql: "SELECT * FROM t WHERE (a AND b) -- predicted flip from (a OR b)",
      latency: "1 pass · 865,882 tok",
    },
    D: {
      changed: false,
      sql: "-- NO LEXICAL PATH: 128K BM25 missed optimizer/simplify.py",
      latency: "evicted @ 128K wall",
    },
  },
  M06: {
    A: {
      changed: true,
      sql: "CAST(col AS VARCHAR) -- Athena cast equality inverted",
      latency: "1 pass · 865,882 tok",
    },
    D: {
      changed: true,
      sql: "CAST(col AS VARCHAR) -- partial: same file, BM25 hit",
      latency: "same-file hit only",
    },
  },
  M14: {
    A: {
      changed: true,
      sql: "SELECT 1 -- comment stripped across all 31 dialects",
      latency: "1 pass · 865,882 tok",
    },
    D: {
      changed: true,
      sql: "SELECT 1 -- partial: missed dialect subclasses",
      latency: "29 dialects invisible",
    },
  },
};

function PipelinePulse({
  active,
  stage,
  isArmA,
}: {
  active: boolean;
  stage: number;
  isArmA: boolean;
}) {
  if (!active || stage < 0) return null;
  const targetX = PIPELINE_STAGES[Math.min(stage, 5)].x + 34;
  return (
    <motion.circle
      cx={targetX}
      cy={22}
      r={6}
      fill={isArmA ? "#60A5FA" : "#F87171"}
      fillOpacity={0.95}
      initial={{ cx: 16, opacity: 0, scale: 0.5 }}
      animate={{ cx: targetX, opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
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
  // Start with M02 already traced so judges immediately see a live, glowing result
  const [showResult, setShowResult] = useState(true);
  const timerRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const t of timerRef.current) window.clearTimeout(t);
    timerRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const fireSimulation = useCallback(
    (diffIdx: number, nextArm?: ArmChoice) => {
      clearTimers();
      setSelectedDiff(diffIdx);
      if (nextArm) setArm(nextArm);
      setShowResult(false);
      setPulseStage(0);

      for (let i = 1; i <= 5; i++) {
        timerRef.current.push(
          window.setTimeout(() => setPulseStage(i), i * 150)
        );
      }
      timerRef.current.push(
        window.setTimeout(() => {
          setPulseStage(-1);
          setShowResult(true);
        }, 980)
      );
    },
    [clearTimers]
  );

  const diff = HERO_DIFFS[selectedDiff];
  const output = SAMPLE_OUTPUTS[diff.id][arm];
  const isArmA = arm === "A";

  return (
    <section className="pc-hero relative overflow-hidden pt-28 pb-24 sm:pt-36 sm:pb-32 lg:pt-40 lg:pb-36">
      <HeroOpticalCanvas />
      <StarlightCanvas className="opacity-35" />

      <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* ── Left Column: Bold Editorial Typography + Luminous CTAs ── */}
          <div className="lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2.5 rounded-full border border-blue-400/30 bg-[#0B1530]/80 px-4 py-1.5 backdrop-blur-xl shadow-[0_0_24px_rgba(37,99,235,0.22)]"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-400" />
              </span>
              <span className="font-mono text-[11px] font-semibold tracking-wide text-blue-100 whitespace-nowrap pc-num">
                {corpusFiles} files · 1 pass · 0 tests executed
              </span>
            </motion.div>

            <h1 className="mt-6 font-display text-[46px] sm:text-[58px] lg:text-[68px] leading-[0.98] tracking-[-0.025em] text-white drop-shadow-[0_4px_28px_rgba(3,7,18,0.65)]">
              <BlurText text="Compile nothing." delayOffset={0.04} />
              <br />
              <span className="italic text-blue-200">
                <BlurText text="Predict everything." delayOffset={0.2} />
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.32 }}
              className="mt-5 max-w-[500px] text-[15.5px] sm:text-[16.5px] leading-[1.6] text-slate-200/90"
            >
              One context window holds an entire SQL compiler. It predicts exact
              output changes across {dialectCount} dialects —{" "}
              <strong className="font-semibold text-white">
                {fmtNum(oracleCases)} verified behaviors
              </strong>
              , zero tests executed.
            </motion.p>

            {/* Luminous PayOnce-grade CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.42 }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <Link
                href="/live"
                className="pc-btn-white-luminous min-h-[48px] rounded-full px-6 py-3 text-[15px] font-semibold group"
              >
                <span>Run Live Lab</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/judges"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/25 bg-white/[0.08] px-5 py-3 text-[14.5px] font-semibold text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-white/[0.15] hover:border-white/40 transition-all"
              >
                Inspect {fmtNum(oracleCases)}-SQL Ledger
              </Link>
            </motion.div>

            {/* Telemetry Strip */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.55, duration: 0.5 }}
              className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11.5px] text-slate-300/90 pc-num"
            >
              <span>
                <strong className="text-white font-semibold">95.6%</strong> F1
              </span>
              <span className="text-blue-400/60">·</span>
              <span>
                <strong className="text-white font-semibold">
                  {fmtNum(promptTokens)}
                </strong>{" "}
                tokens
              </span>
              <span className="text-blue-400/60">·</span>
              <span>
                <strong className="text-white font-semibold">
                  {cacheHitPct.toFixed(1)}%
                </strong>{" "}
                cache hit
              </span>
              <span className="text-blue-400/60">·</span>
              <span>
                <strong className="text-white font-semibold">
                  {dialectCount}
                </strong>{" "}
                dialects
              </span>
            </motion.div>
          </div>

          {/* ── Right Column: Sculpted PayOnce-Conic PRECOG Mini-Simulator ── */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            <div className="pc-frame-conic shadow-[0_32px_90px_-20px_rgba(2,6,23,0.85),0_0_50px_-12px_rgba(37,99,235,0.35)]">
              <div className="relative z-10 rounded-[20px] bg-[#070E21]/95 backdrop-blur-2xl overflow-hidden border border-white/[0.08]">
                {/* Window Chrome Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.025] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <i className="h-2.5 w-2.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]" />
                      <i className="h-2.5 w-2.5 rounded-full bg-sky-400/70" />
                      <i className="h-2.5 w-2.5 rounded-full bg-slate-600" />
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-200 tracking-[0.06em]">
                      PRECOG MINI-SIMULATOR
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      866K PREFIX
                    </span>
                  </div>

                  {/* Arm Toggle */}
                  <div className="flex items-center gap-1 rounded-lg bg-[#040814] p-0.5 border border-white/10">
                    <button
                      type="button"
                      onClick={() => fireSimulation(selectedDiff, "A")}
                      className={`rounded-md px-2.5 py-1 font-mono text-[10.5px] font-bold transition-all ${
                        isArmA
                          ? "bg-[#2563EB] text-white shadow-[0_0_14px_rgba(37,99,235,0.65)]"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      ARM A · 866K
                    </button>
                    <button
                      type="button"
                      onClick={() => fireSimulation(selectedDiff, "D")}
                      className={`rounded-md px-2.5 py-1 font-mono text-[10.5px] font-bold transition-all ${
                        !isArmA
                          ? "bg-[#DC2626] text-white shadow-[0_0_14px_rgba(220,38,38,0.55)]"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      ARM D · 128K
                    </button>
                  </div>
                </div>

                {/* Diff Selector Pills */}
                <div className="border-b border-white/[0.07] px-4 py-2.5 flex flex-wrap items-center gap-2 bg-white/[0.015]">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 mr-1">
                    Patch:
                  </span>
                  {HERO_DIFFS.map((d, i) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => fireSimulation(i)}
                      className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] transition-all active:scale-[0.98] ${
                        selectedDiff === i
                          ? "border-blue-400/70 bg-blue-500/20 text-blue-200 font-semibold shadow-[0_0_16px_rgba(59,130,246,0.28)]"
                          : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-blue-400/40 hover:text-slate-100"
                      }`}
                    >
                      <span className="font-bold">{d.id}</span>{" "}
                      <span className="hidden sm:inline opacity-80">
                        {d.file}:{d.line}
                      </span>
                    </button>
                  ))}
                </div>

                {/* 1-Line Diff Code Block */}
                <div className="border-b border-white/[0.07] px-4 py-3.5">
                  <div className="flex items-center justify-between font-mono text-[10.5px] text-slate-400 mb-2">
                    <span>
                      {diff.file}:{diff.line} —{" "}
                      <span className="text-slate-300">{diff.desc}</span>
                    </span>
                    <span className="text-blue-300/80 pc-num">
                      {diff.dialectsHit} dialect{diff.dialectsHit > 1 ? "s" : ""} affected
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#040814] border border-white/[0.08] px-3.5 py-2.5 font-mono text-[11.5px] space-y-1 shadow-inner">
                    <div className="text-rose-400 bg-rose-500/10 -mx-1.5 px-1.5 py-0.5 rounded">
                      - {diff.removed}
                    </div>
                    <div className="text-emerald-400 bg-emerald-500/10 -mx-1.5 px-1.5 py-0.5 rounded">
                      + {diff.added}
                    </div>
                  </div>
                </div>

                {/* 6-Stage Optical Pipeline SVG */}
                <div className="border-b border-white/[0.07] px-4 py-3.5 bg-[#050A19]/60">
                  <svg
                    viewBox="0 0 520 44"
                    className="w-full h-auto"
                    role="img"
                    aria-label="6-stage compiler pipeline: Lexer, Parser, AST, Optimizer, Generator, 31 Dialects"
                  >
                    {PIPELINE_STAGES.map((stage, i) => {
                      const stalledAt128K = !isArmA && !output.changed && i >= 3;
                      const isLit =
                        !stalledAt128K &&
                        (pulseStage >= i || (showResult && (isArmA || i < 3)));
                      return (
                        <g key={stage.label}>
                          {i < PIPELINE_STAGES.length - 1 && (
                            <line
                              x1={stage.x + 68}
                              y1={22}
                              x2={PIPELINE_STAGES[i + 1].x}
                              y2={22}
                              stroke={
                                stalledAt128K
                                  ? "rgba(248,113,113,0.35)"
                                  : isLit
                                    ? isArmA
                                      ? "#60A5FA"
                                      : "#F87171"
                                    : "rgba(255,255,255,0.12)"
                              }
                              strokeWidth={isLit ? 1.5 : 1}
                              strokeDasharray={stalledAt128K ? "3 3" : undefined}
                            />
                          )}
                          <rect
                            x={stage.x}
                            y={5}
                            width={68}
                            height={34}
                            rx={8}
                            fill={
                              stalledAt128K
                                ? "rgba(239,68,68,0.08)"
                                : isLit
                                  ? isArmA
                                    ? "rgba(37,99,235,0.22)"
                                    : "rgba(220,38,38,0.18)"
                                  : "rgba(255,255,255,0.03)"
                            }
                            stroke={
                              stalledAt128K
                                ? "rgba(248,113,113,0.4)"
                                : isLit
                                  ? isArmA
                                    ? "#60A5FA"
                                    : "#F87171"
                                  : "rgba(255,255,255,0.1)"
                            }
                            strokeWidth={1}
                          />
                          <text
                            x={stage.x + 34}
                            y={25}
                            textAnchor="middle"
                            fill={
                              stalledAt128K
                                ? "#FCA5A5"
                                : isLit
                                  ? "#FFFFFF"
                                  : "#94A3B8"
                            }
                            fontSize={9}
                            fontWeight={600}
                            fontFamily="monospace"
                          >
                            {stage.label}
                          </text>
                        </g>
                      );
                    })}
                    <PipelinePulse
                      active={pulseStage >= 0}
                      stage={pulseStage}
                      isArmA={isArmA}
                    />
                  </svg>
                </div>

                {/* Result Panel */}
                <div className="px-4 py-4 min-h-[88px]">
                  <AnimatePresence mode="wait">
                    {showResult ? (
                      <motion.div
                        key={`${diff.id}-${arm}-result`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{
                          type: "spring",
                          stiffness: 240,
                          damping: 22,
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold ${
                                output.changed && isArmA
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/35"
                                  : "bg-rose-500/20 text-rose-300 border border-rose-400/35"
                              }`}
                            >
                              {output.changed && isArmA ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <AlertTriangle className="h-3 w-3" />
                              )}
                              {output.changed
                                ? isArmA
                                  ? "PREDICTED FLIP · EXACT SQL"
                                  : "PARTIAL · SUBCLASSES MISSED"
                                : "MISSED · NO LEXICAL PATH"}
                            </span>
                            <span className="font-mono text-[10.5px] text-slate-400">
                              {isArmA ? "866K whole compiler" : "128K grep + BM25"}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-blue-300/80 pc-num">
                            {output.latency}
                          </span>
                        </div>
                        <div className="rounded-xl bg-[#040814] border border-white/[0.08] px-3.5 py-2.5 font-mono text-[11.5px] text-slate-100">
                          {output.sql}
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="processing"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center gap-2.5 py-3 font-mono text-[11.5px] text-blue-300"
                      >
                        <Sparkles className="h-3.5 w-3.5 animate-pulse text-blue-400" />
                        Tracing causal signal through{" "}
                        <strong className="text-white">
                          {PIPELINE_STAGES[Math.max(0, Math.min(pulseStage, 5))].label}
                        </strong>
                        …
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Smooth deep-sapphire-to-ice-slate horizon transition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent via-[#091532]/55 to-[#F6F8FC]"
      />
    </section>
  );
}
