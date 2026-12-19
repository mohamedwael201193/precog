"use client";

import React from "react";
import { BenchmarkData } from "@/lib/types";
import { ArmECompleteData, Ecosystem3MData } from "@/lib/extended-data";
import { fmtNum } from "@/lib/benchmark";

interface Wall128KSectionProps {
  data: BenchmarkData;
  ecosystem: Ecosystem3MData;
  armEComplete: ArmECompleteData;
}

export function Wall128KSection({
  data,
  ecosystem,
  armEComplete,
}: Wall128KSectionProps) {
  const ecoA = ecosystem.summary.arm_A;
  const ecoD = ecosystem.summary.arm_D;
  const armE13 = armEComplete.parity_summary_13_mutants.E;
  const armA19 = data.arms.A;
  const armD19 = data.arms.D;

  // Warm call average cost on 3.0M ecosystem (E02 + E03)
  const warmEcoReceipts = ecosystem.cases
    .map((c) => c.arms.A.receipt)
    .filter((r) => r.cached_tokens > 0);
  const avgWarmCost =
    warmEcoReceipts.length > 0
      ? warmEcoReceipts.reduce((s, r) => s + r.est_cost_usd, 0) /
        warmEcoReceipts.length
      : 0;
  const latencyReductionPct =
    ecoD.avg_latency_ms > 0
      ? ((ecoD.avg_latency_ms - ecoA.avg_latency_ms) / ecoD.avg_latency_ms) *
        100
      : 0;

  return (
    <section
      id="wall-128k"
      className="border-t border-[#E5E5E5] bg-[#F5F5F5] py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-[780px]">
          <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#D4D4D4] bg-white px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#4A5565]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E42B0C]" />
            THE 128K WALL · EMPIRICAL SCALING PROOF
          </div>
          <h2 className="mt-4 font-display text-[36px] sm:text-[48px] font-light leading-[1.1] tracking-[-0.025em] text-[#101828]">
            Retrieval hits a hard ceiling at 128K. Whole-ecosystem context
            scales to 3.0M tokens.
          </h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[#4A5565]">
            Lexical BM25 and bounded grep agents drop multi-hop call chains the
            moment execution crosses file or repository boundaries. SubQ Savant
            1.4 holds all{" "}
            <strong className="font-medium text-[#101828]">
              {ecosystem.corpus.total_files} Python files
            </strong>{" "}
            across{" "}
            <code className="rounded-[6px] border border-[#E5E5E5] bg-white px-1.5 py-0.5 font-mono text-xs text-[#101828]">
              sqlglot + sqlmesh
            </code>{" "}
            in one cached prefix.
          </p>
        </div>

        {/* Hairline Editorial SVG Chart */}
        <div className="mt-10 rounded-[8px] border border-[#E5E5E5] bg-white p-6 sm:p-8 shadow-subtle">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#101828]">
              Context Window vs. Prediction Quality (Real Prompt Tokens · Zero
              Padding)
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-[#4A5565]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#E42B0C]" />
                Savant 1.4 Whole-Context (Arm A)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#1F1F1F]" />
                128K Retrieval / Agentic (Arm D / E)
              </span>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto">
            <svg
              viewBox="0 0 1040 310"
              className="h-auto w-full min-w-[760px] font-mono"
              role="img"
              aria-label="128K Wall scaling comparison showing 128K retrieval ceiling versus Savant 1.4 3.0M token whole-ecosystem performance"
            >
              {/* Horizontal reference hairlines */}
              {[
                { y: 40, label: "1.00 F1" },
                { y: 95, label: "0.80 F1" },
                { y: 150, label: "0.60 F1" },
                { y: 205, label: "0.40 F1" },
              ].map((grid) => (
                <g key={grid.label}>
                  <line
                    x1={76}
                    y1={grid.y}
                    x2={1010}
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
                y1={245}
                x2={1010}
                y2={245}
                stroke="#101828"
                strokeWidth="1.2"
              />

              {/* Left shaded zone: <=128K retrieval */}
              <rect
                x={76}
                y={22}
                width={318}
                height={223}
                fill="#F5F5F5"
                opacity="0.72"
              />
              <text
                x={92}
                y={34}
                fill="#4A5565"
                style={{ fontSize: "10px", fontWeight: 600 }}
              >
                RETRIEVAL ZONE (≤128K CONTEXT CEILING)
              </text>

              {/* THE 128K WALL vertical divider */}
              <line
                x1={394}
                y1={16}
                x2={394}
                y2={265}
                stroke="#E42B0C"
                strokeWidth="2"
                strokeDasharray="6 4"
              />
              <rect
                x={344}
                y={4}
                width={100}
                height={20}
                rx={4}
                fill="#E42B0C"
              />
              <text
                x={394}
                y={17.5}
                textAnchor="middle"
                fill="#FFFFFF"
                style={{ fontSize: "10px", fontWeight: 700 }}
              >
                128K WALL
              </text>

              {/* Right zone label */}
              <text
                x={414}
                y={34}
                fill="#E42B0C"
                style={{ fontSize: "10px", fontWeight: 600 }}
              >
                SAVANT 1.4 4M WINDOW (WHOLE-COMPILER → WHOLE-ECOSYSTEM · ZERO
                CHUNKING)
              </text>

              {/* Bar 1: Arm D on 3.0M Ecosystem (0.6923 F1) */}
              {/* Scale: 1.00 -> y=40, 0.40 -> y=205 => 275px per 1.0 F1 => y = 40 + (1 - f1)*275 */}
              {(() => {
                const yFor = (val: number) => 40 + (1 - val) * 275;
                const bars = [
                  {
                    x: 112,
                    w: 110,
                    val: ecoD.micro_f1,
                    color: "#1F1F1F",
                    topLabel: `${ecoD.micro_f1.toFixed(4)} F1`,
                    subTop: `${fmtNum(ecoD.avg_prompt_tokens)} tok`,
                    bottom1: "Arm D (BM25)",
                    bottom2: "3.0M Ecosystem",
                  },
                  {
                    x: 252,
                    w: 110,
                    val: armE13.overall.f1,
                    color: "#364153",
                    topLabel: `${armE13.overall.f1.toFixed(4)} F1`,
                    subTop: `${(armE13.deep.recall * 100).toFixed(1)}% DEEP R`,
                    bottom1: "Arm E (Grep)",
                    bottom2: "13-Mutant Parity",
                  },
                  {
                    x: 454,
                    w: 136,
                    val: armA19.overall.f1,
                    color: "#101828",
                    topLabel: `${armA19.overall.f1.toFixed(4)} F1`,
                    subTop: `${fmtNum(data.ribbon.prompt_tokens_full)} tok · 186 files`,
                    bottom1: "Arm A (sqlglot)",
                    bottom2: "19-Case Bench",
                  },
                  {
                    x: 650,
                    w: 150,
                    val: ecoA.micro_f1,
                    color: "#E42B0C",
                    topLabel: `${ecoA.micro_f1.toFixed(4)} F1`,
                    subTop: `${fmtNum(ecoA.avg_prompt_tokens)} tok · 624 files`,
                    bottom1: "Arm A (sqlglot+sqlmesh)",
                    bottom2: "3.0M Cross-Repo",
                  },
                ];

                return bars.map((b) => {
                  const y = yFor(b.val);
                  const h = 245 - y;
                  return (
                    <g key={b.bottom1}>
                      <rect
                        x={b.x}
                        y={y}
                        width={b.w}
                        height={h}
                        rx={6}
                        fill={b.color}
                      />
                      <text
                        x={b.x + b.w / 2}
                        y={y - 20}
                        textAnchor="middle"
                        fill="#101828"
                        style={{ fontSize: "12px", fontWeight: 700 }}
                      >
                        {b.topLabel}
                      </text>
                      <text
                        x={b.x + b.w / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fill="#4A5565"
                        style={{ fontSize: "9.5px" }}
                      >
                        {b.subTop}
                      </text>
                      <text
                        x={b.x + b.w / 2}
                        y={266}
                        textAnchor="middle"
                        fill="#101828"
                        style={{ fontSize: "11px", fontWeight: 600 }}
                      >
                        {b.bottom1}
                      </text>
                      <text
                        x={b.x + b.w / 2}
                        y={282}
                        textAnchor="middle"
                        fill="#676767"
                        style={{ fontSize: "10px" }}
                      >
                        {b.bottom2}
                      </text>
                    </g>
                  );
                });
              })()}

              {/* Callout card inside SVG on far right: 4M Window Headroom */}
              <rect
                x={832}
                y={58}
                width={176}
                height={158}
                rx={8}
                fill="#FFF4F1"
                stroke="#E42B0C"
                strokeWidth="1.2"
              />
              <text
                x={846}
                y={82}
                fill="#E42B0C"
                style={{ fontSize: "10px", fontWeight: 700 }}
              >
                3.0M CROSS-REPO
              </text>
              <text
                x={846}
                y={104}
                fill="#101828"
                style={{ fontSize: "18px", fontWeight: 700 }}
              >
                +{ecosystem.summary.f1_delta_A_minus_D_pts.toFixed(2)} pts
              </text>
              <text
                x={846}
                y={122}
                fill="#4A5565"
                style={{ fontSize: "10px" }}
              >
                Micro F1 over 128K Arm D
              </text>
              <line
                x1={846}
                y1={134}
                x2={994}
                y2={134}
                stroke="#FECBC0"
                strokeWidth="1"
              />
              <text
                x={846}
                y={154}
                fill="#101828"
                style={{ fontSize: "11px", fontWeight: 600 }}
              >
                {(ecoA.warm_calls_cache_hit_rate * 100).toFixed(2)}% warm cache
              </text>
              <text
                x={846}
                y={174}
                fill="#101828"
                style={{ fontSize: "11px", fontWeight: 600 }}
              >
                ${avgWarmCost.toFixed(3)} / warm call
              </text>
              <text
                x={846}
                y={194}
                fill="#101828"
                style={{ fontSize: "11px", fontWeight: 600 }}
              >
                {latencyReductionPct.toFixed(1)}% lower latency
              </text>
            </svg>
          </div>

          {/* 4-Up Clinical Metric Strip */}
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#E5E5E5] pt-6 sm:grid-cols-4">
            <div>
              <div className="font-display text-[30px] font-light tracking-[-0.025em] text-[#101828] pc-num">
                {fmtNum(ecoA.avg_prompt_tokens)}
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.03em] text-[#4A5565]">
                Real Prompt Tokens · {ecosystem.corpus.total_files} Files
              </div>
            </div>
            <div>
              <div className="font-display text-[30px] font-light tracking-[-0.025em] text-[#E42B0C] pc-num">
                {ecoA.micro_f1.toFixed(4)}
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.03em] text-[#4A5565]">
                3.0M Micro F1 vs {ecoD.micro_f1.toFixed(4)} (128K)
              </div>
            </div>
            <div>
              <div className="font-display text-[30px] font-light tracking-[-0.025em] text-[#101828] pc-num">
                {(ecoA.warm_calls_cache_hit_rate * 100).toFixed(2)}%
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.03em] text-[#4A5565]">
                Warm KV Cache · ${avgWarmCost.toFixed(3)}/call
              </div>
            </div>
            <div>
              <div className="font-display text-[30px] font-light tracking-[-0.025em] text-[#101828] pc-num">
                {latencyReductionPct.toFixed(1)}%
              </div>
              <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.03em] text-[#4A5565]">
                Lower Latency vs 128K Arm D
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
        </div>
      </div>
    </section>
  );
}
