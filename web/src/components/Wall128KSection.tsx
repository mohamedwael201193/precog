"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Copy, Radio } from "lucide-react";
import { BenchmarkData } from "@/lib/types";
import { ArmECompleteData, Ecosystem3MData } from "@/lib/extended-data";
import errata from "../../public/data/errata_stats.json";
import { fmtNum } from "@/lib/benchmark";

interface Wall128KSectionProps {
  data: BenchmarkData;
  ecosystem: Ecosystem3MData;
  armEComplete: ArmECompleteData;
}

type ArmBarKey = "arm_d_19" | "arm_a_19" | "eco_d" | "eco_a";

interface BarTelemetry {
  key: ArmBarKey;
  x: number;
  w: number;
  val: number;
  color: string;
  activeStroke: string;
  zone: "retrieval" | "savant";
  badge: string;
  title: string;
  topLabel: string;
  subTop: string;
  bottom1: string;
  bottom2: string;
  tokenBudget: string;
  f1Display: string;
  recallLabel: string;
  recallDisplay: string;
  cacheHitDisplay: string;
  latencyDisplay: string;
  requestId: string;
  note: string;
}

export function Wall128KSection({
  data,
  ecosystem,
  armEComplete,
}: Wall128KSectionProps) {
  const [selectedKey, setSelectedKey] = useState<ArmBarKey>("arm_a_19");
  const [copiedReq, setCopiedReq] = useState(false);

  const ecoA = ecosystem.summary.arm_A;
  const ecoD = ecosystem.summary.arm_D;
  const armE13 = armEComplete.parity_summary_13_mutants.E;
  const armA19 = data.arms.A;
  const armD19 = data.arms.D;

  const warmEcoReceipts = ecosystem.cases
    .map((c) => c.arms.A.receipt)
    .filter((r) => r.cached_tokens > 0);
  const avgWarmCost =
    warmEcoReceipts.length > 0
      ? warmEcoReceipts.reduce((s, r) => s + r.est_cost_usd, 0) /
        warmEcoReceipts.length
      : 0;
  const warmCases = ecosystem.cases.filter((c) => c.arms.A.receipt.cached_tokens > 0);
  const avgWarmDCost =
    warmCases.length > 0
      ? warmCases.reduce((s, c) => s + c.arms.D.receipt.est_cost_usd, 0) / warmCases.length
      : 0;

  const ecoAReqId =
    ecosystem.cases[1]?.arms.A.receipt.request_id ??
    ecosystem.cases[0]?.arms.A.receipt.request_id ??
    "—";
  const ecoDReqId = ecosystem.cases[0]?.arms.D.receipt.request_id ?? "—";
  const armA19ReqId = data.arms.A.receipts[0]?.request_id ?? "—";
  const armD19ReqId = data.arms.D.receipts[0]?.request_id ?? "—";

  const bars: BarTelemetry[] = useMemo(() => {
    const vsD = errata.case_level_sign_tests.A_vs_D;
    return [
      {
        key: "arm_d_19",
        x: 110,
        w: 130,
        val: armD19.overall.f1,
        color: "#1F1F1F",
        activeStroke: "#101828",
        zone: "retrieval",
        badge: "≤128K RETRIEVAL",
        title: "Arm D — 128K Retrieval (19-Case Bench)",
        topLabel: `${armD19.overall.f1.toFixed(4)} F1`,
        subTop: `${fmtNum(armD19.median_prompt_tokens ?? 0)} tok`,
        bottom1: "Arm D · 19 cases",
        bottom2: "128K retrieval",
        tokenBudget: `${fmtNum(armD19.median_prompt_tokens ?? 0)} median tok`,
        f1Display: armD19.overall.f1.toFixed(4),
        recallLabel: "DEEP Flip Recall",
        recallDisplay: `${(armD19.deep.recall * 100).toFixed(1)}% (${armD19.deep.tp}/${armD19.deep.pos})`,
        cacheHitDisplay: `${(armD19.overall_cache_pct * 100).toFixed(1)}%`,
        latencyDisplay: `${(armD19.median_latency_s ?? 0).toFixed(1)} s median`,
        requestId: armD19ReqId,
        note: "Same model and candidates, limited to 128K tokens chosen by grep and BM25. Mutants were selected for DEEP flips, which require a weak BM25 rank.",
      },
      {
        key: "arm_a_19",
        x: 290,
        w: 130,
        val: armA19.overall.f1,
        color: "#E42B0C",
        activeStroke: "#101828",
        zone: "savant",
        badge: "866K WHOLE COMPILER",
        title: "Arm A — Whole sqlglot Compiler (19-Case Bench)",
        topLabel: `${armA19.overall.f1.toFixed(4)} F1`,
        subTop: `${fmtNum(data.ribbon.prompt_tokens_full)} tok`,
        bottom1: "Arm A · 19 cases",
        bottom2: "Whole compiler",
        tokenBudget: `${fmtNum(data.ribbon.prompt_tokens_full)} tok · 186 files`,
        f1Display: armA19.overall.f1.toFixed(4),
        recallLabel: "DEEP Flip Recall",
        recallDisplay: `${(armA19.deep.recall * 100).toFixed(1)}% (${armA19.deep.tp}/${armA19.deep.pos})`,
        cacheHitDisplay: `${(armA19.warm_cache_pct * 100).toFixed(1)}% warm`,
        latencyDisplay: `${(armA19.median_latency_s ?? 0).toFixed(1)} s median`,
        requestId: armA19ReqId,
        note: `All 186 sqlglot files in one cached prefix, tests/ held out. Per case vs Arm D: ${vsD.display}, p = ${vsD.p_display}.`,
      },
      {
        key: "eco_d",
        x: 490,
        w: 130,
        val: ecoD.micro_f1,
        color: "#1F1F1F",
        activeStroke: "#101828",
        zone: "retrieval",
        badge: "≤128K RETRIEVAL",
        title: "Arm D — 128K Retrieval (3-Case Demo)",
        topLabel: `${ecoD.micro_f1.toFixed(4)} F1`,
        subTop: `${fmtNum(ecoD.avg_prompt_tokens)} tok`,
        bottom1: "Arm D · demo",
        bottom2: "128K retrieval",
        tokenBudget: `${fmtNum(ecoD.avg_prompt_tokens)} avg prompt tok`,
        f1Display: ecoD.micro_f1.toFixed(4),
        recallLabel: "Cross-Repo Recall",
        recallDisplay: `${(ecoD.micro_recall * 100).toFixed(1)}% (${ecoD.tp}/${ecoD.tp + ecoD.fn})`,
        cacheHitDisplay: `${(ecoD.overall_cache_hit_rate * 100).toFixed(1)}%`,
        latencyDisplay: `${(ecoD.avg_latency_ms / 1000).toFixed(1)} s avg`,
        requestId: ecoDReqId,
        note: `Grep and BM25 retrieval over sqlglot and sqlmesh. Total cost $${ecoD.total_est_cost_usd.toFixed(4)}.`,
      },
      {
        key: "eco_a",
        x: 670,
        w: 130,
        val: ecoA.micro_f1,
        color: "#E42B0C",
        activeStroke: "#101828",
        zone: "savant",
        badge: "3.005M DEMO",
        title: "Arm A — sqlglot + sqlmesh (3-Case Demo)",
        topLabel: `${ecoA.micro_f1.toFixed(4)} F1`,
        subTop: `${fmtNum(ecoA.avg_prompt_tokens)} tok`,
        bottom1: "Arm A · demo",
        bottom2: "Full context",
        tokenBudget: `${fmtNum(ecoA.avg_prompt_tokens)} tok · ${ecosystem.corpus.total_files} files`,
        f1Display: ecoA.micro_f1.toFixed(4),
        recallLabel: "Cross-Repo Recall",
        recallDisplay: `${(ecoA.micro_recall * 100).toFixed(1)}% (${ecoA.tp}/${ecoA.tp + ecoA.fn})`,
        cacheHitDisplay: `${(ecoA.warm_calls_cache_hit_rate * 100).toFixed(2)}% warm`,
        latencyDisplay: `${(ecoA.avg_latency_ms / 1000).toFixed(1)} s avg`,
        requestId: ecoAReqId,
        note: `Three curated mutations with a fixed test list. Total cost $${ecoA.total_est_cost_usd.toFixed(4)}; warm calls averaged $${avgWarmCost.toFixed(4)} vs $${avgWarmDCost.toFixed(4)} for retrieval.`,
      },
    ];
  }, [ecoD, armA19, armD19, data.ribbon.prompt_tokens_full, ecoA, ecosystem.corpus.total_files, avgWarmCost, avgWarmDCost, ecoAReqId, ecoDReqId, armA19ReqId, armD19ReqId]);

  const activeBar = bars.find((b) => b.key === selectedKey) ?? bars[3];

  // Generous vertical headroom:
  // Top zone header band: y = 0..64
  // Value label band: y = 68..112
  // Chart grid: 1.00 F1 = y 116, 0.40 F1 = y 296 (300px per 1.0 F1), baseline = y 324
  const BASELINE_Y = 324;
  const yFor = (val: number) => 116 + (1 - val) * 300;

  const copyRequestId = async (reqId: string) => {
    try {
      await navigator.clipboard.writeText(reqId);
      setCopiedReq(true);
      setTimeout(() => setCopiedReq(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <section
      id="wall-128k"
      className="border-t border-[#E5E5E5] bg-[#F5F5F5] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.2 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="max-w-[740px]">
            <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#D4D4D4] bg-white px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#4A5565]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E42B0C]" />
              RETRIEVAL VS FULL CONTEXT
            </div>
            <h2 className="mt-4 font-display text-[34px] sm:text-[46px] font-light leading-[1.08] tracking-[-0.025em] text-[#101828]">
              Two separate experiments, each compared on its own cases.
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[#4A5565]">
              Hover or click an arm for its token budget, cache use and receipt. The
              left pair covers 19 single-repo cases. The right pair is a three-case
              demonstration over {ecosystem.corpus.total_files} files. Scores are
              not comparable between the two pairs.
            </p>
          </div>

          <Link
            href="/judges?tab=ecosystem"
            className="pc-btn-sheen pc-btn-vermillion shrink-0 self-start lg:self-end px-5 py-3 text-[12px] uppercase"
          >
            <span>Inspect the 3.0M Demo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </motion.div>

        {/* Main Interactive Hairline Instrument + Telemetry Readout */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.2 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mt-8 rounded-[8px] border border-[#E5E5E5] bg-white p-5 sm:p-7 shadow-subtle"
        >
          {/* Instrument Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#101828]">
              F1 by Arm, Within Each Experiment
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-[#4A5565]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#E42B0C]" />
                Savant 1.4 Whole-Context (Arm A)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#1F1F1F]" />
                ≤128K Retrieval (Arm D)
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            {/* Left/Main: Interactive Hairline SVG Chart */}
            <div className="lg:col-span-8 overflow-x-auto">
              <svg
                viewBox="0 0 860 390"
                className="h-auto w-full min-w-[600px] font-mono select-none"
                role="img"
                aria-label="F1 of 128K retrieval and full context, shown separately for the 19-case benchmark and the 3-case demonstration"
              >
                <defs>
                  <linearGradient
                    id="wallLaserGlow"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#E42B0C" stopOpacity="0.1" />
                    <stop offset="50%" stopColor="#E42B0C" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#E42B0C" stopOpacity="0.2" />
                  </linearGradient>
                </defs>

                {/* Dedicated Top Zone Header Band (y = 0..60) — strictly separated from bar labels */}
                <rect
                  x={76}
                  y={60}
                  width={379}
                  height={BASELINE_Y - 60}
                  fill="#F5F5F5"
                  opacity="0.72"
                />
                <line
                  x1={76}
                  y1={60}
                  x2={836}
                  y2={60}
                  stroke="#E5E7EB"
                  strokeWidth="1"
                />

                {/* Left Zone Header */}
                <text
                  x={92}
                  y={46}
                  fill="#4A5565"
                  style={{ fontSize: "10px", fontWeight: 600 }}
                >
                  19 SINGLE-REPO CASES
                </text>

                {/* Right Zone Header — safely above 1.00 F1 label headroom */}
                <text
                  x={475}
                  y={46}
                  fill="#E42B0C"
                  style={{ fontSize: "10px", fontWeight: 600 }}
                >
                  3-CASE CROSS-REPO DEMONSTRATION
                </text>

                {/* Horizontal reference hairlines */}
                {[
                  { y: yFor(1.0), label: "1.00 F1" },
                  { y: yFor(0.8), label: "0.80 F1" },
                  { y: yFor(0.6), label: "0.60 F1" },
                  { y: yFor(0.4), label: "0.40 F1" },
                ].map((grid) => (
                  <g key={grid.label}>
                    <line
                      x1={76}
                      y1={grid.y}
                      x2={836}
                      y2={grid.y}
                      stroke="#E5E7EB"
                      strokeWidth="1"
                    />
                    <text
                      x={66}
                      y={grid.y + 4}
                      textAnchor="end"
                      fill="#676767"
                      style={{ fontSize: "10.5px" }}
                    >
                      {grid.label}
                    </text>
                  </g>
                ))}

                {/* Baseline x-axis */}
                <line
                  x1={76}
                  y1={BASELINE_Y}
                  x2={836}
                  y2={BASELINE_Y}
                  stroke="#101828"
                  strokeWidth="1.25"
                />

                {/* Separator between the two independent benchmarks */}
                <line x1={455} y1={30} x2={455} y2={BASELINE_Y + 40} stroke="#A1A1AA" strokeWidth="1.5" strokeDasharray="6 4" />

                {/* Interactive Animated Bars */}
                {bars.map((b, idx) => {
                  const y = yFor(b.val);
                  const h = BASELINE_Y - y;
                  const isActive = b.key === activeBar.key;

                  return (
                    <g
                      key={b.key}
                      onMouseEnter={() => setSelectedKey(b.key)}
                      onClick={() => setSelectedKey(b.key)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect ${b.title}: ${b.topLabel}`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedKey(b.key);
                        }
                      }}
                    >
                      {/* Hover/active subtle vertical column spotlight */}
                      {isActive && (
                        <rect
                          x={b.x - 10}
                          y={66}
                          width={b.w + 20}
                          height={BASELINE_Y - 66}
                          rx={6}
                          fill={b.zone === "savant" ? "#FFF4F1" : "#F5F5F5"}
                          opacity={0.75}
                        />
                      )}

                      {/* Animated Bar growing from baseline */}
                      <motion.rect
                        x={b.x}
                        width={b.w}
                        rx={6}
                        fill={b.color}
                        stroke={isActive ? b.activeStroke : "transparent"}
                        strokeWidth={isActive ? 2 : 0}
                        initial={{ y: BASELINE_Y, height: 0 }}
                        whileInView={{ y, height: h }}
                        viewport={{ once: false, amount: 0.2 }}
                        transition={{
                          duration: 0.65,
                          delay: idx * 0.08,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        style={{
                          opacity: isActive ? 1 : 0.84,
                        }}
                      />

                      {/* Value Label (generously cleared above bar, never touching y=46 zone label) */}
                      <motion.text
                        x={b.x + b.w / 2}
                        y={y - 24}
                        textAnchor="middle"
                        fill={isActive && b.zone === "savant" ? "#E42B0C" : "#101828"}
                        style={{ fontSize: "12.5px", fontWeight: 700 }}
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        viewport={{ once: false, amount: 0.2 }}
                        transition={{ duration: 0.4, delay: 0.2 + idx * 0.08 }}
                      >
                        {b.topLabel}
                      </motion.text>
                      <motion.text
                        x={b.x + b.w / 2}
                        y={y - 9}
                        textAnchor="middle"
                        fill="#4A5565"
                        style={{ fontSize: "9.5px" }}
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        viewport={{ once: false, amount: 0.2 }}
                        transition={{ duration: 0.4, delay: 0.24 + idx * 0.08 }}
                      >
                        {b.subTop}
                      </motion.text>

                      {/* Bottom axis labels */}
                      <text
                        x={b.x + b.w / 2}
                        y={348}
                        textAnchor="middle"
                        fill={isActive ? "#101828" : "#364153"}
                        style={{
                          fontSize: "11px",
                          fontWeight: isActive ? 700 : 600,
                        }}
                      >
                        {b.bottom1}
                      </text>
                      <text
                        x={b.x + b.w / 2}
                        y={366}
                        textAnchor="middle"
                        fill="#676767"
                        style={{ fontSize: "10px" }}
                      >
                        {b.bottom2}
                      </text>

                      {/* Active underline pip */}
                      {isActive && (
                        <rect
                          x={b.x + b.w / 2 - 18}
                          y={374}
                          width={36}
                          height={2.5}
                          rx={1.25}
                          fill="#E42B0C"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Right: Crisp Orderful Telemetry Readout Card */}
            <div className="lg:col-span-4 rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#4A5565]">
                  <Radio className="h-3.5 w-3.5 text-[#E42B0C]" />
                  Live Telemetry Readout
                </span>
                <span
                  className={`rounded-[6px] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    activeBar.zone === "savant"
                      ? "bg-[#FFF4F1] text-[#E42B0C] border border-[#FECBC0]"
                      : "bg-white text-[#364153] border border-[#D4D4D4]"
                  }`}
                >
                  {activeBar.badge}
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeBar.key}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-3.5 space-y-3.5"
                >
                  <div>
                    <h3 className="font-sans text-[15px] font-semibold leading-snug text-[#101828]">
                      {activeBar.title}
                    </h3>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#4A5565]">
                      {activeBar.note}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 font-mono pc-num">
                    <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-2.5">
                      <div className="text-[10px] uppercase text-[#676767]">
                        Prediction F1
                      </div>
                      <div
                        className={`mt-0.5 text-[18px] font-bold ${
                          activeBar.zone === "savant"
                            ? "text-[#E42B0C]"
                            : "text-[#101828]"
                        }`}
                      >
                        {activeBar.f1Display}
                      </div>
                    </div>
                    <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-2.5">
                      <div className="text-[10px] uppercase text-[#676767]">
                        {activeBar.recallLabel}
                      </div>
                      <div className="mt-0.5 text-[13px] font-semibold text-[#101828]">
                        {activeBar.recallDisplay}
                      </div>
                    </div>
                    <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-2.5">
                      <div className="text-[10px] uppercase text-[#676767]">
                        Cache Hit Rate
                      </div>
                      <div className="mt-0.5 text-[13px] font-semibold text-[#047857]">
                        {activeBar.cacheHitDisplay}
                      </div>
                    </div>
                    <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-2.5">
                      <div className="text-[10px] uppercase text-[#676767]">
                        Latency
                      </div>
                      <div className="mt-0.5 text-[13px] font-semibold text-[#101828]">
                        {activeBar.latencyDisplay}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[8px] border border-[#E5E5E5] bg-white px-3 py-2.5 font-mono text-[11px] space-y-1.5 pc-num">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#676767]">Token Budget</span>
                      <span className="font-semibold text-[#101828]">
                        {activeBar.tokenBudget}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-[#F0F0F0] pt-1.5">
                      <span className="text-[#676767]">x-request-id</span>
                      <button
                        type="button"
                        onClick={() => copyRequestId(activeBar.requestId)}
                        className="inline-flex items-center gap-1 font-semibold text-[#E42B0C] hover:underline truncate max-w-[190px]"
                        title={`Copy ${activeBar.requestId}`}
                      >
                        <span className="truncate">{activeBar.requestId}</span>
                        {copiedReq ? (
                          <Check className="h-3 w-3 shrink-0 text-[#047857]" />
                        ) : (
                          <Copy className="h-3 w-3 shrink-0 text-[#8A8A8A]" />
                        )}
                      </button>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Quick Arm Selector Pills */}
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#E5E5E5] pt-3">
                {bars.map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setSelectedKey(b.key)}
                    className={`rounded-[6px] border px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                      b.key === activeBar.key
                        ? "border-[#E42B0C] bg-[#FFF4F1] text-[#E42B0C]"
                        : "border-[#E5E5E5] bg-white text-[#4A5565] hover:border-[#101828] hover:text-[#101828]"
                    }`}
                  >
                    {b.bottom1}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4-Up Clinical Metric Strip */}
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#E5E5E5] pt-6 sm:grid-cols-4">
            <div>
              <div className="font-display text-[28px] sm:text-[30px] font-light tracking-[-0.025em] text-[#101828] pc-num">
                {fmtNum(ecoA.avg_prompt_tokens)}
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.03em] text-[#4A5565]">
                Real Prompt Tokens · {ecosystem.corpus.total_files} Files
              </div>
            </div>
            <div>
              <div className="font-display text-[28px] sm:text-[30px] font-light tracking-[-0.025em] text-[#E42B0C] pc-num">
                {ecoA.micro_f1.toFixed(4)}
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.03em] text-[#4A5565]">
                Demo Micro F1 vs {ecoD.micro_f1.toFixed(4)} (128K)
              </div>
            </div>
            <div>
              <div className="font-display text-[28px] sm:text-[30px] font-light tracking-[-0.025em] text-[#101828] pc-num">
                {(ecoA.warm_calls_cache_hit_rate * 100).toFixed(2)}%
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.03em] text-[#4A5565]">
                Demo Warm Cache
              </div>
            </div>
            <div>
              <div className="font-display text-[28px] sm:text-[30px] font-light tracking-[-0.025em] text-[#101828] pc-num">
                ${ecoA.total_est_cost_usd.toFixed(4)}
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.03em] text-[#4A5565]">
                Demo Cost vs ${ecoD.total_est_cost_usd.toFixed(4)} (128K)
              </div>
            </div>
          </div>

          {/* Footnote disclosing 19-case & 13-mutant DEEP recall */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5E5] pt-3 font-mono text-[11px] text-[#676767] pc-num">
            <span>
              19-Case Bench DEEP Recall: Arm A{" "}
              {(armA19.deep.recall * 100).toFixed(1)}% vs Arm D{" "}
              {(armD19.deep.recall * 100).toFixed(1)}% · 13-Mutant Parity Arm E
              DEEP Recall: {(armE13.deep.recall * 100).toFixed(1)}%
            </span>
            <span>
              Corpus SHA-256: {ecosystem.corpus.sha256.slice(0, 12)}…
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
