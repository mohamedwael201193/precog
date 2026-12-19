"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Cpu,
  FileSearch,
  GitBranch,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

interface ArchTab {
  num: string;
  shortTitle: string;
  title: string;
  summary: string;
  ctaHref: string;
  ctaLabel: string;
  metrics: { label: string; value: string; accent?: boolean }[];
  consoleHeader: string;
  consoleLines: { tag: string; text: string; tone?: "signal" | "pass" | "fail" | "muted" }[];
  Icon: React.ComponentType<{ className?: string }>;
}

const ARCH_TABS: ArchTab[] = [
  {
    num: "01",
    shortTitle: "Whole Compiler 866K",
    title: "Arm A — Whole-Compiler 866K Single Pass",
    summary:
      "All 186 sqlglot Python files (3.43M chars, 865,882 tokens) are serialized deterministically into a single cached prefix. Every dynamic getattr dispatch target stays in-context.",
    ctaHref: "/live",
    ctaLabel: "Run 866K Live Pass",
    metrics: [
      { label: "Overall F1", value: "95.58%", accent: true },
      { label: "DEEP Recall", value: "88.31%", accent: true },
      { label: "Exact SQL", value: "82 / 93" },
      { label: "Warm Cache", value: "84.2% (max 99.8%)" },
    ],
    consoleHeader: "arm_a · subq_savant_1.4 · whole_compiler_prefix",
    consoleLines: [
      { tag: "PREFIX", text: "186 files · 3,437,879 chars · 865,882 prompt tokens · tests/ 100% held out" },
      { tag: "CACHE", text: "84.2% mean warm cache hit (up to 99.8% per call) · $0.011–$0.021 warm", tone: "signal" },
      { tag: "DISPATCH", text: "getattr(self, f\"{key}_sql\") resolved across optimizer → 31 dialect generators" },
      { tag: "SCORE", text: "119/130 TP · 0 FP (100% precision) · 68/77 DEEP · MCC 0.9410 · 75.0 s median", tone: "pass" },
    ],
    Icon: Cpu,
  },
  {
    num: "02",
    shortTitle: "128K BM25 Baseline",
    title: "Arm D — 128K BM25 + Grep Retrieval Baseline",
    summary:
      "Identical model, prompt, and schema, restricted to a 128K budget packed by BM25 + grep. Truncating 85.2% of the compiler severs cross-file dynamic dispatch.",
    ctaHref: "/judges#ablation",
    ctaLabel: "Inspect 128K Shear Proof",
    metrics: [
      { label: "Overall F1", value: "83.93%" },
      { label: "DEEP Recall", value: "61.04%" },
      { label: "Visibility", value: "14.8% of repo" },
      { label: "Delta vs Arm A", value: "-27.3 pts DEEP", accent: true },
    ],
    consoleHeader: "arm_d · 128k_bm25_grep · context_starvation_trace",
    consoleLines: [
      { tag: "BUDGET", text: "115,274 median prompt tokens · 85.2% of sqlglot truncated out of context", tone: "fail" },
      { tag: "M02", text: "optimizer/simplify.py:389 → Arm A 8/8 HIT vs Arm D 0/8 (NO LEXICAL PATH)", tone: "fail" },
      { tag: "M12", text: "optimizer/annotate_types.py:1027 → Arm A 11/11 HIT vs Arm D 1/11", tone: "fail" },
      { tag: "SCORE", text: "94/130 TP · 47/77 DEEP · 58/93 exact SQL · 109.0 s median · 5.4% cache", tone: "muted" },
    ],
    Icon: FileSearch,
  },
  {
    num: "03",
    shortTitle: "Agentic Grep Arm E",
    title: "Arm E — Iterative Agentic Grep (13/13 Mutants)",
    summary:
      "Multi-turn agentic loop (≤8 grep/read tool calls, ≤128K budget) across all 13 compiler mutants (M01–M13). Even with interactive search, it misses 40% of DEEP flips and trails Arm A by 28.0 pts (p = 1.943e-05).",
    ctaHref: "/judges#parity-13",
    ctaLabel: "Inspect 13/13 Parity Table",
    metrics: [
      { label: "Arm E F1", value: "73.61%" },
      { label: "Arm E DEEP", value: "60.0%" },
      { label: "Prec / Recall", value: "98.15% / 58.89%" },
      { label: "McNemar (A vs E)", value: "p = 1.943e-05", accent: true },
    ],
    consoleHeader: "arm_e · agentic_grep_loop · matched_13_mutants",
    consoleLines: [
      { tag: "SCOPE", text: "Matched 13 mutants: M01–M13 (312 candidates, 90 flips, 75 DEEP · <=8 tool calls)" },
      { tag: "ARM E", text: "73.61% F1 · 98.15% P · 58.89% R · 45/75 DEEP (60.0%) · 53 TP / 1 FP / 37 FN", tone: "fail" },
      { tag: "ARM A", text: "94.12% F1 · 100.0% P · 88.89% R · 66/75 DEEP (88.0%) · 80 TP / 0 FP / 10 FN", tone: "pass" },
      { tag: "MCNEMAR", text: "Exact two-sided McNemar DEEP flips: Arm A +28.0 pts over Arm E (p = 1.943e-05)", tone: "signal" },
    ],
    Icon: GitBranch,
  },
  {
    num: "04",
    shortTitle: "BACKTRACE Repair",
    title: "BACKTRACE — Reverse Symptom-to-Line Repair",
    summary:
      "Given only broken SQL output pairs (diff hidden), BACKTRACE reuses the exact 866K cached prefix to localize the culprit file:line and synthesize an oracle-verified fix.",
    ctaHref: "/live?mode=backtrace",
    ctaLabel: "Launch BACKTRACE Mode",
    metrics: [
      { label: "Arm A Restored", value: "2 / 6 Full Fixes", accent: true },
      { label: "Arm D Restored", value: "0 / 6" },
      { label: "Oracle Gate", value: "18,069 / 18,069" },
      { label: "Warm Cache", value: "99.88% (M13)" },
    ],
    consoleHeader: "backtrace · 12_live_runs · reverse_localization",
    consoleLines: [
      { tag: "M13", text: "sqlglot/expressions/temporal.py:186 · 0-line delta · 18,069/18,069 PASS", tone: "pass" },
      { tag: "M04", text: "sqlglot/tokenizer_core.py:1109 · operator-only fix · 18,069/18,069 PASS", tone: "pass" },
      { tag: "ARM D", text: "128K BM25 BACKTRACE: 0/6 oracle-verified fixes across all 6 targets", tone: "fail" },
      { tag: "HONEST", text: "M10 timed out (43 min); 3 candidate patches rejected by deterministic oracle", tone: "muted" },
    ],
    Icon: RotateCcw,
  },
  {
    num: "05",
    shortTitle: "Cryptographic Receipts",
    title: "67 Raw API Receipts & 24/24 Offline Verifier",
    summary:
      "Every prediction is backed by an immutable HTTP 200 receipt with x-request-id, prompt/cached tokens, and corpus SHA-256. Anyone can verify offline without an API key.",
    ctaHref: "/judges?tab=receipts",
    ctaLabel: "Open 67-Receipt Vault",
    metrics: [
      { label: "Verified Receipts", value: "67 (57+6+4)", accent: true },
      { label: "Arm E Parity", value: "13 / 13 Mutants" },
      { label: "Offline Checks", value: "24 / 24 PASS", accent: true },
      { label: "Corpus SHA", value: "966d014c…56a627" },
    ],
    consoleHeader: "precog.verify · zero_key_offline_audit",
    consoleLines: [
      { tag: "CMD", text: "$ python3 -m precog verify" },
      { tag: "PASS", text: "[1/24..8/24] Corpus SHA-256, 186-file manifest, zero tests/ leakage verified", tone: "pass" },
      { tag: "PASS", text: "[9/24..22/24] 67 HTTP 200 [DONE] receipts (57 bench + 6 ecosystem + 4 PRs) match", tone: "pass" },
      { tag: "PASS", text: "[23/24..24/24] Arm A 95.58% F1 · Arm D 83.93% F1 · 24/24 CHECKS PASSED", tone: "signal" },
    ],
    Icon: ShieldCheck,
  },
];

export function VerticalTabsArchitecture() {
  const [activeIdx, setActiveIdx] = useState(0);
  const active = ARCH_TABS[activeIdx];

  return (
    <section className="border-b border-[#E5E5E5] bg-[#F5F5F5] py-20 lg:py-24">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-10 max-w-[680px]">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#4A5565]">
            5-ARM ARCHITECTURE &amp; VERIFICATION SYSTEM
          </p>
          <h2 className="mt-3 font-display text-[36px] font-normal leading-[1.1] tracking-[-0.025em] text-[#101828] sm:text-[44px]">
            Every baseline, every tradeoff, inspected side by side.
          </h2>
        </div>

        {/* Mobile / Tablet Horizontal Tab Rail */}
        <div className="mb-4 flex gap-2 overflow-x-auto pb-2 lg:hidden pc-scroll">
          {ARCH_TABS.map((tab, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={tab.num}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`shrink-0 rounded-[8px] border px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  isActive
                    ? "border-[#FA4616] bg-[#FFF4F1] font-semibold text-[#E42B0C]"
                    : "border-[#E5E5E5] bg-[#FFFFFF] text-[#4A5565]"
                }`}
              >
                {tab.num} · {tab.shortTitle}
              </button>
            );
          })}
        </div>

        {/* Desktop Split: Left Active Panel + Right Rotated 90-Degree Vertical Tabs */}
        <div className="flex flex-col gap-4 lg:min-h-[540px] lg:flex-row lg:items-stretch">
          {/* Left Active Panel */}
          <div className="flex-1 rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] p-6 shadow-subtle sm:p-8 lg:p-9 flex flex-col justify-between">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.num}
                initial={{ opacity: 0.85, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.85, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="flex h-full flex-col justify-between gap-7"
              >
                {/* Top Copy + Metric Chips */}
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 rounded-[8px] border border-[#FECBC0] bg-[#FFF4F1] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#E42B0C]">
                      <active.Icon className="h-3.5 w-3.5" />
                      TAB {active.num} / 05
                    </span>
                    <Link
                      href={active.ctaHref}
                      className="inline-flex items-center gap-1.5 font-display text-[13px] font-semibold uppercase tracking-[0.025em] text-[#101828] hover:text-[#FA4616] transition-colors"
                    >
                      <span>{active.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <h3 className="mt-4 font-display text-[26px] font-normal leading-[1.18] tracking-[-0.02em] text-[#101828] sm:text-[32px]">
                    {active.title}
                  </h3>
                  <p className="mt-3 max-w-[660px] text-[15px] leading-[1.6] text-[#4A5565]">
                    {active.summary}
                  </p>

                  {/* 4 Verified Metric Chips */}
                  <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {active.metrics.map((m) => (
                      <div
                        key={m.label}
                        className="rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-3"
                      >
                        <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#676767]">
                          {m.label}
                        </div>
                        <div
                          className={`mt-1 font-display text-[17px] font-semibold pc-num ${
                            m.accent ? "text-[#FA4616]" : "text-[#101828]"
                          }`}
                        >
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom Sleek Dark #0A0A0A Landscape Interactive Architecture Console */}
                <div className="rounded-[8px] border border-[#262626] bg-[#0A0A0A] p-5 text-[#E5E5E5]">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 font-mono text-[11px] text-[#8A8A8A]">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#FA4616]" />
                      <span>{active.consoleHeader}</span>
                    </div>
                    <span className="text-[#34D399]">VERIFIED</span>
                  </div>

                  <div className="mt-3.5 space-y-2.5 font-mono text-[12px] leading-[1.55] pc-num">
                    {active.consoleLines.map((line, idx) => (
                      <div
                        key={`${active.num}-${idx}`}
                        className="flex items-start gap-3"
                      >
                        <span
                          className={`mt-0.5 w-16 shrink-0 rounded-[4px] px-1.5 py-0.5 text-center text-[10px] font-semibold ${
                            line.tone === "signal"
                              ? "bg-[#FA4616]/20 text-[#FF8460]"
                              : line.tone === "pass"
                                ? "bg-[#047857]/25 text-[#34D399]"
                                : line.tone === "fail"
                                  ? "bg-[#B91C1C]/25 text-[#F87171]"
                                  : "bg-white/10 text-[#D4D4D4]"
                          }`}
                        >
                          {line.tag}
                        </span>
                        <span className="text-[#E5E5E5]">{line.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right Stack of 5 Rotated 90-Degree Vertical Tabs (Desktop) */}
          <div
            role="tablist"
            aria-label="Architecture tabs"
            className="hidden lg:flex lg:flex-row lg:gap-2 lg:shrink-0"
          >
            {ARCH_TABS.map((tab, idx) => {
              const isActive = idx === activeIdx;
              const Icon = tab.Icon;
              return (
                <button
                  key={tab.num}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveIdx(idx)}
                  className={`flex w-[58px] xl:w-[64px] flex-col items-center justify-between rounded-[8px] border py-5 transition-all ${
                    isActive
                      ? "border-[#FA4616] bg-[#FFF4F1] text-[#101828] shadow-subtle"
                      : "border-[#E5E5E5] bg-[#FFFFFF] text-[#4A5565] hover:border-[#1A1A1A] hover:text-[#101828]"
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      isActive ? "text-[#FA4616]" : "text-[#676767]"
                    }`}
                  />
                  <span
                    className="font-display text-[12.5px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap"
                    style={{
                      writingMode: "vertical-rl",
                      transform: "rotate(180deg)",
                    }}
                  >
                    {tab.shortTitle}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold pc-num ${
                      isActive ? "text-[#FA4616]" : "text-[#8A8A8A]"
                    }`}
                  >
                    {tab.num}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
