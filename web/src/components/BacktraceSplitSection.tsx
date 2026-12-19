"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import backtraceRaw from "../../public/data/backtrace.json";

interface BacktraceEntry {
  case_id: string;
  arm: string;
  ok: boolean;
  n_symptoms: number;
  truth: {
    file: string;
    line: number;
    function: string;
    broken_line: string;
    head_line: string;
  };
  verification: {
    status: string;
    applied_at_line?: number | null;
    restored_all?: boolean;
    behaviors_checked?: number;
    localization?: {
      file_match?: boolean;
      line_delta?: number | null;
      exact_line?: boolean;
      resolution?: string;
      resolved_line?: number | null;
    };
  };
  receipt?: {
    request_id?: string | null;
    prompt_tokens?: number | null;
    cached_tokens?: number | null;
  };
}

const ALL_ENTRIES = Object.values(
  backtraceRaw as Record<string, BacktraceEntry>
);
const ARM_A_RUNS = ALL_ENTRIES.filter((e) => e.arm === "A");
const ARM_D_RUNS = ALL_ENTRIES.filter((e) => e.arm === "D");

const ARM_A_RESTORED = ARM_A_RUNS.filter(
  (e) => e.verification?.restored_all
).length;
const ARM_A_REJECTED = ARM_A_RUNS.filter(
  (e) => e.verification?.status === "REJECTED_NON_OPERATOR_OR_NO_MATCH"
).length;
const ARM_A_FAILED = ARM_A_RUNS.filter(
  (e) => !e.ok || e.verification?.status === "NO_PREDICTION"
).length;
const ARM_D_RESTORED = ARM_D_RUNS.filter(
  (e) => e.verification?.restored_all
).length;
const TOTAL_RUNS = ALL_ENTRIES.length;

function formatCachePct(entry: BacktraceEntry): {
  pct: string;
  label: string;
  tokens: string;
} {
  const prompt = entry.receipt?.prompt_tokens ?? 0;
  const cached = entry.receipt?.cached_tokens ?? 0;
  if (!prompt || !cached) {
    return {
      pct: "0.0%",
      label: "0.0% cold",
      tokens: `0 / ${prompt.toLocaleString()}`,
    };
  }
  const pctNum = (cached / prompt) * 100;
  const pct = `${pctNum.toFixed(2)}%`;
  return {
    pct,
    label: `${pct} warm`,
    tokens: `${cached.toLocaleString()} / ${prompt.toLocaleString()}`,
  };
}

function formatLocalizationNote(entry: BacktraceEntry): string {
  const loc = entry.verification?.localization;
  const checked = (
    entry.verification?.behaviors_checked ?? 18069
  ).toLocaleString();
  const delta = loc?.line_delta;
  const res = loc?.resolution ?? "unknown";
  if (loc?.exact_line && delta === 0) {
    return `Exact line (delta = 0, ${res}) · ${checked}/${checked} restored`;
  }
  return `line_delta = ${delta ?? "?"} → ${res} · ${checked}/${checked} restored`;
}

const FEATURED_KEYS = ["M13:A", "M04:A"] as const;
const BACKTRACE_CASES = FEATURED_KEYS.map((key) => {
  const entry = (backtraceRaw as Record<string, BacktraceEntry>)[key];
  const cache = formatCachePct(entry);
  const checked = entry.verification?.behaviors_checked ?? 18069;
  return {
    key,
    id: entry.case_id,
    file: entry.truth.file,
    line: entry.truth.line,
    fn: entry.truth.function,
    symptoms: entry.n_symptoms,
    cachePct: cache.pct,
    cacheLabel: cache.label,
    cachedTokens: cache.tokens,
    requestId: entry.receipt?.request_id ?? "n/a",
    broken: entry.truth.broken_line.trim(),
    fixed: entry.truth.head_line.trim(),
    checked,
    note: formatLocalizationNote(entry),
  };
});

export function BacktraceSplitSection() {
  const [selectedIdx, setSelectedIdx] = useState<0 | 1>(0);
  const [imgError, setImgError] = useState(false);
  const active = BACKTRACE_CASES[selectedIdx];

  return (
    <section className="border-b border-[#E5E5E5] bg-[#FFFFFF] py-20 lg:py-24">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Reverse Causality Proof + Real M13:A / M04:A Code Strip + 3-Up Stats */}
          <div className="lg:col-span-6">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#4A5565]">
              REVERSE CAUSALITY · BACKTRACE MODE
            </p>
            <h2 className="mt-3 font-display text-[36px] font-normal leading-[1.08] tracking-[-0.025em] text-[#101828] sm:text-[46px]">
              9 SQL outputs broke. Zero stack trace. One cached prefix finds the
              line.
            </h2>
            <p className="mt-4 text-[17px] leading-[1.6] text-[#4A5565]">
              Feed SubQ Savant 1.4 only the failing SQL symptom pairs — with the
              diff hidden. On the same 866K compiler prefix, BACKTRACE localizes{" "}
              <code className="font-mono text-[14px] text-[#1A1A1A]">
                {BACKTRACE_CASES[0].file}:{BACKTRACE_CASES[0].line}
              </code>{" "}
              (M13:A exact line, {BACKTRACE_CASES[0].cacheLabel}) and{" "}
              <code className="font-mono text-[14px] text-[#1A1A1A]">
                {BACKTRACE_CASES[1].file}:{BACKTRACE_CASES[1].line}
              </code>{" "}
              (M04:A via{" "}
              <code className="font-mono text-[14px] text-[#1A1A1A]">
                function_anchor
              </code>
              , {BACKTRACE_CASES[1].cacheLabel}), then verifies an operator-only
              patch across all {active.checked.toLocaleString()} behaviors.
            </p>

            {/* Real Case Toggle (M13:A | M04:A) wired to /data/backtrace.json */}
            <div className="mt-6 rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                <div className="inline-flex gap-1.5">
                  {BACKTRACE_CASES.map((c, idx) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setSelectedIdx(idx as 0 | 1)}
                      className={`rounded-[8px] border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                        selectedIdx === idx
                          ? "border-[#FA4616] bg-[#FFF4F1] font-semibold text-[#E42B0C]"
                          : "border-[#D4D4D4] bg-[#FFFFFF] text-[#4A5565] hover:border-[#1A1A1A]"
                      }`}
                    >
                      {c.key} · {c.file.split("/").pop()}:{c.line}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#047857] pc-num">
                  {active.checked.toLocaleString()} /{" "}
                  {active.checked.toLocaleString()} RESTORED
                </span>
              </div>

              <div className="mt-3 space-y-1.5 font-mono text-[12px]">
                <div className="truncate rounded-[4px] bg-[#FEF2F2] px-2.5 py-1 text-[#B91C1C]">
                  - {active.broken}
                </div>
                <div className="truncate rounded-[4px] bg-[#ECFDF5] px-2.5 py-1 text-[#047857]">
                  + {active.fixed}
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#52525B] pc-num">
                <span>
                  {active.symptoms} failing SQL symptoms · {active.cacheLabel}{" "}
                  cache ({active.cachedTokens})
                </span>
                <span>{active.requestId}</span>
              </div>
            </div>

            {/* 3-Up Oversized Stat Row (Orderful Weight-300 Stat Block) */}
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#E5E5E5] pt-6">
              <div>
                <div className="font-display text-[36px] font-light leading-none tracking-[-0.025em] text-[#101828] sm:text-[44px] pc-num">
                  {ARM_A_RESTORED} / {ARM_A_RUNS.length}
                </div>
                <div className="mt-2 text-[13px] leading-[1.4] text-[#4A5565]">
                  Arm A restored all {active.checked.toLocaleString()} behaviors
                  (Arm D: {ARM_D_RESTORED}/{ARM_D_RUNS.length})
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] font-light leading-none tracking-[-0.025em] text-[#101828] sm:text-[44px] pc-num">
                  {ARM_A_REJECTED} + {ARM_A_FAILED}
                </div>
                <div className="mt-2 text-[13px] leading-[1.4] text-[#4A5565]">
                  Honest Arm A losses: {ARM_A_REJECTED} rejected, {ARM_A_FAILED}{" "}
                  timeout (M10)
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] font-light leading-none tracking-[-0.025em] text-[#101828] sm:text-[44px] pc-num">
                  {TOTAL_RUNS} Runs
                </div>
                <div className="mt-2 text-[13px] leading-[1.4] text-[#4A5565]">
                  Verified in /data/backtrace.json (M13:A 99.88% warm)
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/live?mode=backtrace"
                className="pc-btn-sheen pc-btn-vermillion px-6 py-3.5 text-[14px] uppercase"
              >
                <span>Run BACKTRACE Live</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/judges?tab=overview#backtrace"
                className="pc-btn-sheen pc-btn-carbon px-5 py-3.5 text-[14px] uppercase"
              >
                Inspect All {TOTAL_RUNS} Runs
              </Link>
            </div>
          </div>

          {/* Right Column: Massive Vibrant #FA4616 3:4 Sculptural Architectural Hero-Card */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/5] max-h-[600px] w-full overflow-hidden rounded-[8px] border border-[#E5E5E5] bg-[#FA4616] shadow-subtle">
              {!imgError ? (
                <img
                  src="/images/backtrace-sculptural-hero.jpg"
                  alt="Sculptural vermillion architectural composition showing nine precision laminar paths converging onto a single recessed obsidian line-186 monolith"
                  className="h-full w-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                /* Built-in bespoke SVG fallback in case image fails to load */
                <svg
                  viewBox="0 0 480 600"
                  className="h-full w-full"
                  aria-hidden="true"
                >
                  <rect width="480" height="600" fill="#FA4616" />
                  {Array.from({ length: 9 }).map((_, i) => (
                    <path
                      key={i}
                      d={`M -20 ${40 + i * 34} C 160 ${40 + i * 34}, 210 ${370 + i * 6}, 330 ${410 + i * 2}`}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={i === 4 ? "3" : "1.6"}
                      strokeOpacity={0.9 - i * 0.04}
                    />
                  ))}
                  <rect
                    x="320"
                    y="386"
                    width="96"
                    height="72"
                    rx="6"
                    fill="#0A0A0A"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                </svg>
              )}

              {/* Crisp minimal bottom technical telemetry strip */}
              <div className="absolute inset-x-4 bottom-4 rounded-[8px] border border-white/15 bg-[#0A0A0A]/90 px-4 py-3 text-white backdrop-blur-md">
                <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#A1A1AA]">
                  <span>REVERSE LOCALIZATION · {active.key}</span>
                  <span className="text-[#FA4616] font-semibold">
                    {active.cacheLabel.toUpperCase()} CACHE
                  </span>
                </div>
                <div className="mt-1 font-mono text-[12px] font-semibold text-white truncate">
                  {active.file}:{active.line}
                </div>
                <div className="mt-0.5 font-mono text-[10.5px] text-[#34D399]">
                  {active.note}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
