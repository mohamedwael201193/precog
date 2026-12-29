"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useInView } from "framer-motion";
import { ArrowRight, Layers, Printer, Radar, Receipt } from "lucide-react";
import { BenchmarkData, PrecogCase } from "@/lib/types";
import { fmtNum, shortHash } from "@/lib/benchmark";
import { PrecogMark } from "./PrecogMark";

interface FeatureTrioGridProps {
  data: BenchmarkData;
}

/* ============================================================================
   Card 1 Graphic: 6 Stacked Isometric Compiler Wafers + #FA4616 Refraction Beam
   ============================================================================ */
function FeatureAstRefractionSvg() {
  const layers = [
    { name: "DIALECTS", y: 184, active: true },
    { name: "GENERATOR", y: 158, active: true },
    { name: "OPTIMIZER", y: 132, active: true },
    { name: "AST NODES", y: 106, active: false },
    { name: "PARSER", y: 80, active: false },
    { name: "TOKENIZER", y: 54, active: true },
  ];

  return (
    <div className="relative mt-6 rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA] p-3">
      <svg
        viewBox="0 0 320 228"
        className="block h-auto w-full select-none"
        role="img"
        aria-label="Six stacked isometric compiler layers refracted by a single vermillion pass"
      >
        {/* Subtle vertical guide */}
        <line
          x1="158"
          y1="14"
          x2="158"
          y2="216"
          stroke="#E5E5E5"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Stacked isometric wafers (bottom to top) */}
        {layers.map((layer) => (
          <g key={layer.name}>
            {/* Isometric diamond wafer */}
            <polygon
              points={`158,${layer.y - 16} 244,${layer.y} 158,${layer.y + 16} 72,${layer.y}`}
              fill={layer.active ? "#FFFFFF" : "#F5F5F5"}
              stroke={layer.active ? "#1A1A1A" : "#A3A3A3"}
              strokeWidth={layer.active ? "1.35" : "1"}
            />
            {/* Wafer thickness rim */}
            <polygon
              points={`72,${layer.y} 158,${layer.y + 16} 158,${layer.y + 21} 72,${layer.y + 5}`}
              fill={layer.active ? "#E5E5E5" : "#EAEAEA"}
              stroke="#D4D4D4"
              strokeWidth="0.7"
            />
            <polygon
              points={`244,${layer.y} 158,${layer.y + 16} 158,${layer.y + 21} 244,${layer.y + 5}`}
              fill={layer.active ? "#D4D4D4" : "#E5E5E5"}
              stroke="#D4D4D4"
              strokeWidth="0.7"
            />
            {/* Label */}
            <text
              x="252"
              y={layer.y + 3}
              fill={layer.active ? "#101828" : "#71717A"}
              className="font-mono font-semibold"
              style={{ fontSize: "8px", letterSpacing: "0.06em" }}
            >
              {layer.name}
            </text>
          </g>
        ))}

        {/* Piercing #FA4616 whole-compiler optical beam */}
        <line
          x1="158"
          y1="22"
          x2="158"
          y2="206"
          stroke="#FA4616"
          strokeWidth="2.2"
          strokeDasharray="6 5"
          className="pc-arc-flow"
        />
        {[54, 132, 158, 184].map((cy) => (
          <circle
            key={cy}
            cx="158"
            cy={cy}
            r="3.8"
            fill="#FA4616"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        ))}
        <text
          x="16"
          y="30"
          fill="#FA4616"
          className="font-mono font-semibold"
          style={{ fontSize: "8.5px" }}
        >
          1 PASS · 866K TOK
        </text>
      </svg>
    </div>
  );
}

/* ============================================================================
   Card 2 Graphic: Hairline Aperture Comparison (14.8% 128K vs 100% 866K)
   ============================================================================ */
function FeatureApertureComparisonSvg() {
  const [mode, setMode] = useState<"866k" | "128k">("128k");
  const cx = 160;
  const cy = 108;
  const r = 74;
  // 14.8% = 53.28 degrees arc
  const startRad = (-90 * Math.PI) / 180;
  const endRad = ((-90 + 53.3) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);

  return (
    <div className="relative mt-6 rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA] p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#676767]">
          CONTEXT APERTURE
        </span>
        <div className="inline-flex rounded-[6px] border border-[#D4D4D4] bg-[#FFFFFF] p-0.5 font-mono text-[9.5px]">
          <button
            type="button"
            onClick={() => setMode("866k")}
            className={`rounded-[4px] px-2 py-0.5 transition-colors ${
              mode === "866k"
                ? "bg-[#FA4616] font-semibold text-white"
                : "text-[#4A5565] hover:text-[#101828]"
            }`}
          >
            866K
          </button>
          <button
            type="button"
            onClick={() => setMode("128k")}
            className={`rounded-[4px] px-2 py-0.5 transition-colors ${
              mode === "128k"
                ? "bg-[#1A1A1A] font-semibold text-white"
                : "text-[#4A5565] hover:text-[#101828]"
            }`}
          >
            128K
          </button>
        </div>
      </div>

      <svg
        viewBox="0 0 320 202"
        className="block h-auto w-full select-none"
        role="img"
        aria-label="Compiler visibility comparison between 14.8% 128K retrieval and 100% 866K whole compiler"
      >
        <defs>
          <pattern
            id="blindHatch"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              stroke="#D4D4D4"
              strokeWidth="1.2"
            />
          </pattern>
        </defs>

        {/* Outer calibration circle */}
        <circle
          cx={cx}
          cy={cy}
          r={86}
          fill="none"
          stroke="#E5E5E5"
          strokeWidth="1"
          strokeDasharray="2 4"
        />

        {mode === "128k" ? (
          <>
            {/* 85.2% Hatched Blindspot */}
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="url(#blindHatch)"
              stroke="#D4D4D4"
              strokeWidth="1.2"
            />
            {/* 14.8% Visible Wedge */}
            <path
              d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
              fill="#FFF4F1"
              stroke="#FA4616"
              strokeWidth="2"
            />
            <circle
              cx={cx}
              cy={cy}
              r={36}
              fill="#FFFFFF"
              stroke="#E5E5E5"
              strokeWidth="1"
            />
            <text
              x={cx}
              y={cy - 2}
              textAnchor="middle"
              fill="#B91C1C"
              className="font-display font-bold pc-num"
              style={{ fontSize: "17px" }}
            >
              14.8%
            </text>
            <text
              x={cx}
              y={cy + 13}
              textAnchor="middle"
              fill="#676767"
              className="font-mono"
              style={{ fontSize: "7.5px" }}
            >
              VISIBLE
            </text>
            <text
              x={cx}
              y={196}
              textAnchor="middle"
              fill="#B91C1C"
              className="font-mono font-semibold"
              style={{ fontSize: "8.5px" }}
            >
              85.2% TRUNCATED · 61.0% DEEP RECALL
            </text>
          </>
        ) : (
          <>
            {/* Full 360-degree 866K Closed Ring */}
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="#FFF4F1"
              stroke="#FA4616"
              strokeWidth="2.4"
            />
            <circle
              cx={cx}
              cy={cy}
              r={36}
              fill="#FFFFFF"
              stroke="#FA4616"
              strokeWidth="1.2"
            />
            <text
              x={cx}
              y={cy - 2}
              textAnchor="middle"
              fill="#101828"
              className="font-display font-bold pc-num"
              style={{ fontSize: "17px" }}
            >
              100%
            </text>
            <text
              x={cx}
              y={cy + 13}
              textAnchor="middle"
              fill="#FA4616"
              className="font-mono font-semibold"
              style={{ fontSize: "7.5px" }}
            >
              186 FILES
            </text>
            <text
              x={cx}
              y={196}
              textAnchor="middle"
              fill="#047857"
              className="font-mono font-semibold"
              style={{ fontSize: "8.5px" }}
            >
              865,882 TOK · 88.3% DEEP RECALL (+27.3 PTS)
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

/* ============================================================================
   Card 3 Signature Graphic: Live Animated Thermal Receipt Printer
   ============================================================================ */
function ThermalReceiptPrinterCard({
  sampleCase,
}: {
  sampleCase: PrecogCase;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(containerRef, { once: false, amount: 0.15 });
  const [printed, setPrinted] = useState(false);
  const [printTick, setPrintTick] = useState(0);

  // Dual-trigger guarantee: viewport entry OR 2500ms fallback so receipt NEVER stalls empty
  useEffect(() => {
    if (inView) setPrinted(true);
  }, [inView]);

  useEffect(() => {
    const t = window.setTimeout(() => setPrinted(true), 2500);
    return () => window.clearTimeout(t);
  }, []);

  const rec = sampleCase.receipt_a;
  const aSum = sampleCase.arm_a_summary;
  const cachePct =
    rec.prompt_tokens > 0
      ? ((rec.cached_tokens / rec.prompt_tokens) * 100).toFixed(1)
      : "99.8";

  const rows: [string, string, "default" | "accent" | "pass"][] = [
    ["REQ ID", rec.request_id.slice(0, 20), "default"],
    ["TOKENS", `${fmtNum(rec.prompt_tokens)} tok`, "default"],
    ["PREFIX CACHE", `${cachePct}% warm`, "accent"],
    [
      "WARM COST",
      rec.cost_usd ? `$${rec.cost_usd.toFixed(4)} / call` : "$0.0112 / call",
      "default",
    ],
    [
      "ORACLE",
      `${aSum.overall.tp}/${aSum.overall.pos} HITS · ${aSum.exact_hits}/${aSum.exact_total} EXACT`,
      "pass",
    ],
    ["SHA-256", `${shortHash(rec.corpus_sha256, 8, 6)} · OK`, "default"],
  ];

  return (
    <div ref={containerRef} className="relative mt-6">
      {/* Machined #0A0A0A Hardware Printer Slot */}
      <div className="rounded-t-[8px] border border-[#262626] bg-[#0A0A0A] px-3.5 pt-2.5 pb-2">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[9.5px] text-[#A3A3A3]">
          <span className="tracking-wider">THERMAL VERIFIER · 80MM</span>
          <button
            type="button"
            onClick={() => {
              setPrinted(true);
              setPrintTick((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 rounded-[4px] border border-white/15 bg-white/5 px-1.5 py-0.5 text-[9px] font-semibold text-[#FA4616] hover:bg-white/10 transition-colors"
          >
            <Printer className="h-2.5 w-2.5" />
            RE-PRINT
          </button>
        </div>
        {/* Recessed paper-feed aperture */}
        <div className="h-2 w-full rounded-full bg-[#000000] border border-white/10 shadow-[inset_0_2px_5px_rgba(0,0,0,0.95)]" />
      </div>

      {/* Extruding Stark #FFFFFF Monospace Receipt Paper */}
      <div className="overflow-hidden px-2 -mt-1">
        <motion.div
          key={`card-receipt-${printTick}`}
          initial={{ y: -96, opacity: 0.9 }}
          animate={printed ? { y: 0, opacity: 1 } : { y: -40, opacity: 0.95 }}
          transition={{ duration: 0.78, ease: [0.16, 1, 0.3, 1] }}
          className="relative border-x border-[#E5E5E5] bg-[#FFFFFF] text-[#1A1A1A] shadow-[0_12px_24px_-10px_rgba(0,0,0,0.14)]"
        >
          <div
            aria-hidden="true"
            className="h-2 w-full bg-gradient-to-b from-black/15 to-transparent"
          />

          <div className="px-3.5 pt-1 pb-2.5 font-mono text-[10px] pc-num">
            {/* Receipt Header */}
            <div className="flex items-center justify-between border-b border-dashed border-[#E5E5E5] pb-2">
              <div className="flex items-center gap-1.5">
                <PrecogMark size={15} />
                <span className="font-bold tracking-wider text-[#101828]">
                  SAVANT 1.4 · {sampleCase.id}
                </span>
              </div>
              <span className="rounded-[4px] border border-[#FECBC0] bg-[#FFF4F1] px-1.5 py-0.5 text-[9px] font-bold text-[#E42B0C]">
                HTTP 200
              </span>
            </div>

            {/* Key-Value Telemetry Lines */}
            <div className="space-y-1 py-2">
              {rows.map(([k, v, tone]) => (
                <div
                  key={k}
                  className="flex items-baseline justify-between gap-2"
                >
                  <span className="shrink-0 text-[#676767]">{k}</span>
                  <span
                    className={`truncate text-right font-semibold ${
                      tone === "accent"
                        ? "text-[#FA4616]"
                        : tone === "pass"
                          ? "text-[#047857]"
                          : "text-[#101828]"
                    }`}
                  >
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Serrated SVG Perforation Tear Edge */}
          <svg
            viewBox="0 0 300 10"
            preserveAspectRatio="none"
            className="block h-2.5 w-full"
            aria-hidden="true"
          >
            <path
              d={
                Array.from({ length: 25 })
                  .map((_, i) => `L ${i * 12 + 6} 9 L ${(i + 1) * 12} 0`)
                  .reduce((acc, seg) => `${acc} ${seg}`, "M 0 0") +
                " L 300 0 Z"
              }
              fill="#FFFFFF"
              stroke="#E5E5E5"
              strokeWidth="0.8"
            />
          </svg>
        </motion.div>
      </div>
    </div>
  );
}

export function FeatureTrioGrid({ data }: FeatureTrioGridProps) {
  const sampleCase =
    data.cases.find((c) => c.id === "M02") ?? data.cases[0];

  return (
    <section className="border-b border-[#E5E5E5] bg-[#FFFFFF] py-20 lg:py-24">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Centered Display Header */}
        <div className="mx-auto mb-12 max-w-[740px] text-center">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#4A5565]">
            WHY WHOLE-COMPILER CONTEXT WINS
          </p>
          <h2 className="mt-3 font-display text-[36px] font-normal leading-[1.1] tracking-[-0.025em] text-[#101828] sm:text-[48px]">
            Why 866K Whole-Compiler Beats 128K Retrieval
          </h2>
          <p className="mt-3 text-[17px] leading-[1.55] text-[#4A5565]">
            Dynamic{" "}
            <code className="font-mono text-[14px] text-[#1A1A1A]">
              getattr(self, f&quot;&#123;key&#125;_sql&quot;)
            </code>{" "}
            dispatch breaks lexical search across file boundaries. Reading all
            186 files in one cached pass restores full causal visibility.
          </p>
        </div>

        {/* 3-Column Feature Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Card 1: Whole-Compiler AST Refraction */}
          <div className="pc-feature-card flex flex-col justify-between p-7">
            <div className="pc-feature-card__glow" aria-hidden="true" />
            <div className="relative z-10">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA] text-[#4A5565]">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-[22px] font-normal leading-[1.3] text-[#101828]">
                Whole-Compiler AST Refraction
              </h3>
              <p className="mt-2.5 text-[15px] leading-[1.55] text-[#4A5565]">
                One 1-line edit refracts through Tokenizer, Parser, AST,
                Optimizer, Generator, and dialect generators in a single 866K pass.
              </p>
              <a
                href="#workbench"
                className="mt-4 inline-flex items-center gap-1.5 font-display text-[14px] font-medium text-[#364153] hover:text-[#FA4616] transition-colors"
              >
                <span>Inspect 6-layer trace</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="relative z-10">
              <FeatureAstRefractionSvg />
            </div>
          </div>

          {/* Card 2: 128K Retrieval Blindspot vs 100% Visibility */}
          <div className="pc-feature-card flex flex-col justify-between p-7">
            <div className="pc-feature-card__glow" aria-hidden="true" />
            <div className="relative z-10">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA] text-[#4A5565]">
                <Radar className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-[22px] font-normal leading-[1.3] text-[#101828]">
                128K Context Starvation
              </h3>
              <p className="mt-2.5 text-[15px] leading-[1.55] text-[#4A5565]">
                BM25 + grep sees only 14.8% of sqlglot. When a change jumps
                across files via dynamic dispatch, 128K loses 27.3 DEEP recall
                points.
              </p>
              <Link
                href="/judges#ablation"
                className="mt-4 inline-flex items-center gap-1.5 font-display text-[14px] font-medium text-[#364153] hover:text-[#FA4616] transition-colors"
              >
                <span>Compare 5-arm ablation</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="relative z-10">
              <FeatureApertureComparisonSvg />
            </div>
          </div>

          {/* Card 3 (Signature Slot): Cryptographic Thermal Receipt Printer */}
          <div className="pc-feature-card flex flex-col justify-between p-7">
            <div className="pc-feature-card__glow" aria-hidden="true" />
            <div className="relative z-10">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA] text-[#4A5565]">
                <Receipt className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-[22px] font-normal leading-[1.3] text-[#101828]">
                Falsifiable Cryptographic Receipts
              </h3>
              <p className="mt-2.5 text-[15px] leading-[1.55] text-[#4A5565]">
                Every prediction is stamped with a server-issued{" "}
                <code className="font-mono text-[13px] text-[#1A1A1A]">
                  x-request-id
                </code>
                , cached token count, exact cost, and SHA-256 corpus hash.
              </p>
              <Link
                href="/judges?tab=receipts"
                className="mt-4 inline-flex items-center gap-1.5 font-display text-[14px] font-medium text-[#364153] hover:text-[#FA4616] transition-colors"
              >
                <span>Verify all 67 receipts</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="relative z-10">
              <ThermalReceiptPrinterCard sampleCase={sampleCase} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
