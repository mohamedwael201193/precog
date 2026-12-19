"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence, useInView } from "framer-motion";

/* ─── Hop data for the step-through simulation ─── */
const HOPS = [
  {
    id: 1,
    label: "Hop 1: Mutation",
    desc: "1-line operator swap in optimizer/simplify.py:389",
    armA: { status: "hit", detail: "Full file visible in 866K prefix" },
    armD: { status: "hit", detail: "BM25 ranks this file #1" },
  },
  {
    id: 2,
    label: "Hop 2: Base Dialect",
    desc: "Change propagates to generator.py via getattr dispatch",
    armA: { status: "hit", detail: "generator.py fully loaded (file #47)" },
    armD: { status: "hit", detail: "BM25 finds generator.py as #3" },
  },
  {
    id: 3,
    label: "Hop 3: Subclass Inheritance",
    desc: "31 dialect subclasses inherit the broken method",
    armA: { status: "hit", detail: "All 31 dialect files in one pass" },
    armD: { status: "miss", detail: "128K budget exhausted at file #2 — 29 dialects invisible" },
  },
  {
    id: 4,
    label: "Hop 4: 31-Dialect SQL Output",
    desc: "Predict exact SQL output changes across all affected dialects",
    armA: { status: "hit", detail: "88.2% exact SQL · 88.3% DEEP recall" },
    armD: { status: "miss", detail: "50.0% exact SQL · 67.4% DEEP recall" },
  },
] as const;

type HopStatus = "hit" | "miss";

function StatusDot({ status }: { status: HopStatus }) {
  return (
    <span
      className={`inline-block h-2 w-2 rounded-full ${
        status === "hit" ? "bg-[#047857]" : "bg-[#B91C1C]"
      }`}
    />
  );
}

/* ─── SVG: Animated signal packet flowing through file nodes ─── */
function FileFlowSVG({
  variant,
  activeHop,
}: {
  variant: "whole" | "grep";
  activeHop: number;
}) {
  const fileCount = variant === "whole" ? 7 : 3;
  const files =
    variant === "whole"
      ? [
          "simplify.py",
          "generator.py",
          "spark.py",
          "snowflake.py",
          "presto.py",
          "bigquery.py",
          "+25 more",
        ]
      : ["simplify.py", "generator.py", "⛔ 128K WALL"];

  const nodeSpacing = 320 / (fileCount + 1);

  return (
    <svg
      viewBox="0 0 200 340"
      className="w-full h-auto"
      role="img"
      aria-label={`${variant === "whole" ? "Whole compiler" : "128K grep"} signal flow`}
    >
      {files.map((file, i) => {
        const y = 24 + (i + 1) * (300 / (fileCount + 1));
        const isActive = i < activeHop + 1;
        const isWall =
          variant === "grep" && i === fileCount - 1;
        const fillColor = isWall
          ? "#FEF2F2"
          : isActive
            ? variant === "whole"
              ? "#EFF6FF"
              : i < 2
                ? "#EFF6FF"
                : "#FEF2F2"
            : "#F4F4F5";
        const borderColor = isWall
          ? "#FECACA"
          : isActive
            ? variant === "whole"
              ? "#BFDBFE"
              : i < 2
                ? "#BFDBFE"
                : "#FECACA"
            : "#E4E4E7";
        const textColor = isWall
          ? "#B91C1C"
          : isActive
            ? "#09090B"
            : "#A1A1AA";

        return (
          <g key={file}>
            {/* Connection line */}
            {i > 0 && (
              <line
                x1={100}
                y1={y - 300 / (fileCount + 1) + 14}
                x2={100}
                y2={y - 14}
                stroke={
                  isActive && !isWall
                    ? variant === "whole"
                      ? "#1D4ED8"
                      : i < 2
                        ? "#1D4ED8"
                        : "#B91C1C"
                    : "#E4E4E7"
                }
                strokeWidth={1}
                strokeDasharray={isWall ? "4 3" : "none"}
              />
            )}
            {/* File node */}
            <rect
              x={16}
              y={y - 13}
              width={168}
              height={26}
              rx={6}
              fill={fillColor}
              stroke={borderColor}
              strokeWidth={1}
            />
            <text
              x={100}
              y={y + 4}
              textAnchor="middle"
              fill={textColor}
              fontSize={9.5}
              fontWeight={isActive ? 600 : 400}
              fontFamily="monospace"
            >
              {file}
            </text>

            {/* Animated signal packet */}
            {isActive && !isWall && i <= activeHop && (
              <motion.circle
                cx={100}
                cy={y}
                r={3.5}
                fill={variant === "whole" ? "#1D4ED8" : i < 2 ? "#1D4ED8" : "#B91C1C"}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.15, duration: 0.3, type: "spring" }}
              />
            )}
          </g>
        );
      })}

      {/* Signal pulse animation along the connection lines */}
      {activeHop >= 0 && variant === "whole" && (
        <motion.circle
          cx={100}
          r={2.5}
          fill="#3B82F6"
          fillOpacity={0.8}
          initial={{ cy: 24 + 300 / (fileCount + 1) }}
          animate={{
            cy:
              24 +
              (Math.min(activeHop + 1, fileCount - 1) + 1) *
                (300 / (fileCount + 1)),
          }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      )}
    </svg>
  );
}

export function GrepVsWholeCompilerSim() {
  const [activeHop, setActiveHop] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef<number[]>([]);
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: false, amount: 0.15 });

  const clearTimers = useCallback(() => {
    for (const t of timerRef.current) window.clearTimeout(t);
    timerRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const playAll = useCallback(() => {
    clearTimers();
    setIsPlaying(true);
    setActiveHop(0);
    for (let i = 1; i < HOPS.length; i++) {
      timerRef.current.push(
        window.setTimeout(() => setActiveHop(i), i * 800)
      );
    }
    timerRef.current.push(
      window.setTimeout(() => setIsPlaying(false), HOPS.length * 800)
    );
  }, [clearTimers]);

  const stepForward = useCallback(() => {
    setActiveHop((h) => Math.min(h + 1, HOPS.length - 1));
  }, []);

  const reset = useCallback(() => {
    clearTimers();
    setIsPlaying(false);
    setActiveHop(-1);
  }, [clearTimers]);

  return (
    <motion.div
      ref={sectionRef}
      initial={{ opacity: 0, y: 32 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[var(--pc-shadow-panel)] overflow-hidden"
    >
      {/* Header */}
      <div className="border-b border-[#E4E4E7] bg-[#FAF9F6] px-5 py-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
              Interactive Simulation
            </div>
            <h3 className="mt-1 font-sans text-[22px] sm:text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#09090B]">
              Why 128K retrieval misses cross-file regressions
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={playAll}
              disabled={isPlaying}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50 transition-colors"
            >
              ▶ Play All
            </button>
            <button
              type="button"
              onClick={stepForward}
              disabled={isPlaying || activeHop >= HOPS.length - 1}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#09090B] hover:border-[#D4D4D8] disabled:opacity-40 transition-colors"
            >
              Step →
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-[36px] items-center rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 font-mono text-[11px] text-[#71717A] hover:text-[#09090B] transition-colors"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Split Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* Left: Arm D — 128K Grep */}
        <div className="border-b lg:border-b-0 lg:border-r border-[#E4E4E7] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1 font-mono text-[10px] font-bold text-[#B91C1C]">
                ARM D
              </span>
              <span className="font-mono text-[11px] text-[#71717A]">
                128K Grep + BM25
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#B91C1C] font-semibold">
              67.4% DEEP recall
            </span>
          </div>

          {/* File flow visualization */}
          <div className="mb-4">
            <FileFlowSVG variant="grep" activeHop={activeHop} />
          </div>

          {/* Hop results for Arm D */}
          <div className="space-y-2">
            {HOPS.map((hop, i) => (
              <AnimatePresence key={hop.id}>
                {activeHop >= i && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-lg border border-[#E4E4E7] bg-[#FAF9F6] px-3 py-2"
                  >
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <StatusDot status={hop.armD.status as HopStatus} />
                      <span className="font-semibold text-[#09090B]">
                        {hop.label}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-[#71717A]">
                      {hop.armD.detail}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            ))}
          </div>

          {/* Summary stats */}
          <div className="mt-4 pt-3 border-t border-[#E4E4E7] grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="font-mono text-[10px] text-[#71717A]">
                DEEP Recall
              </div>
              <div className="font-mono text-[16px] font-bold text-[#B91C1C] pc-num">
                67.4%
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-[#71717A]">
                Exact SQL
              </div>
              <div className="font-mono text-[16px] font-bold text-[#B91C1C] pc-num">
                50.0%
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-[#71717A]">
                Latency
              </div>
              <div className="font-mono text-[16px] font-bold text-[#71717A] pc-num">
                144.3s
              </div>
            </div>
          </div>
        </div>

        {/* Right: Arm A — 866K Whole Compiler */}
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 font-mono text-[10px] font-bold text-[#1D4ED8]">
                ARM A
              </span>
              <span className="font-mono text-[11px] text-[#71717A]">
                866K Savant 1.4 Whole Compiler
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#047857] font-semibold">
              88.3% DEEP recall
            </span>
          </div>

          {/* File flow visualization */}
          <div className="mb-4">
            <FileFlowSVG variant="whole" activeHop={activeHop} />
          </div>

          {/* Hop results for Arm A */}
          <div className="space-y-2">
            {HOPS.map((hop, i) => (
              <AnimatePresence key={hop.id}>
                {activeHop >= i && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2"
                  >
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <StatusDot status={hop.armA.status as HopStatus} />
                      <span className="font-semibold text-[#09090B]">
                        {hop.label}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-[#1D4ED8]">
                      {hop.armA.detail}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            ))}
          </div>

          {/* Summary stats */}
          <div className="mt-4 pt-3 border-t border-[#E4E4E7] grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="font-mono text-[10px] text-[#71717A]">
                DEEP Recall
              </div>
              <div className="font-mono text-[16px] font-bold text-[#047857] pc-num">
                88.3%
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-[#71717A]">
                Exact SQL
              </div>
              <div className="font-mono text-[16px] font-bold text-[#047857] pc-num">
                88.2%
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-[#71717A]">
                Latency
              </div>
              <div className="font-mono text-[16px] font-bold text-[#047857] pc-num">
                54.0s
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom insight bar */}
      <div className="border-t border-[#E4E4E7] bg-[#FAF9F6] px-5 py-3 sm:px-6">
        <p className="font-mono text-[11px] text-[#3F3F46]">
          <strong className="text-[#1D4ED8]">Whole compiler</strong> reads all
          186 files in one cached pass (99.8% prefix cache hit) and catches
          every cross-file regression. 128K retrieval hits a wall at file #2 and
          misses 33% of DEEP cross-file hops — taking{" "}
          <strong className="text-[#B91C1C]">2.7× longer</strong>.
        </p>
      </div>
    </motion.div>
  );
}
