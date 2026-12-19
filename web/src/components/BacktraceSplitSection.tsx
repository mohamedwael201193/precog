"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

const BACKTRACE_CASES = [
  {
    id: "M13",
    file: "sqlglot/expressions/temporal.py",
    line: 186,
    symptoms: 9,
    cachePct: "99.88%",
    cachedTokens: "864,768 / 865,768",
    requestId: "req_proxy_mxtnwt6z_6lyr6m",
    broken: "if isinstance(unit, exp.Var) or unit.is_string:",
    fixed: "if isinstance(unit, exp.Var) and not unit.is_string:",
    note: "0-line delta localization · 18,069/18,069 behaviors restored",
  },
  {
    id: "M04",
    file: "sqlglot/tokenizer_core.py",
    line: 1109,
    symptoms: 5,
    cachePct: "99.74%",
    cachedTokens: "863,620 / 865,882",
    requestId: "req_proxy_mxtnp3a1_4c9w2k",
    broken: "if self._current <= self._size:",
    fixed: "if self._current < self._size:",
    note: "Exact file:line localization · 18,069/18,069 behaviors restored",
  },
] as const;

export function BacktraceSplitSection() {
  const [selectedIdx, setSelectedIdx] = useState<0 | 1>(0);
  const [imgError, setImgError] = useState(false);
  const active = BACKTRACE_CASES[selectedIdx];

  return (
    <section className="border-b border-[#E5E5E5] bg-[#FFFFFF] py-20 lg:py-24">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Reverse Causality Proof + Real M13/M04 Code Strip + 3-Up Stats */}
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
              diff hidden. Reusing the exact 866K cached compiler prefix,
              BACKTRACE walks backward to pinpoint{" "}
              <code className="font-mono text-[14px] text-[#1A1A1A]">
                sqlglot/expressions/temporal.py:186
              </code>{" "}
              (M13) and{" "}
              <code className="font-mono text-[14px] text-[#1A1A1A]">
                sqlglot/tokenizer_core.py:1109
              </code>{" "}
              (M04), then verifies an operator-only patch across all 18,069
              behaviors.
            </p>

            {/* Real Case Toggle (M13 | M04) */}
            <div className="mt-6 rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                <div className="inline-flex gap-1.5">
                  {BACKTRACE_CASES.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedIdx(idx as 0 | 1)}
                      className={`rounded-[8px] border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                        selectedIdx === idx
                          ? "border-[#FA4616] bg-[#FFF4F1] font-semibold text-[#E42B0C]"
                          : "border-[#D4D4D4] bg-[#FFFFFF] text-[#4A5565] hover:border-[#1A1A1A]"
                      }`}
                    >
                      {c.id} · {c.file.split("/").pop()}:{c.line}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#047857] pc-num">
                  18,069 / 18,069 RESTORED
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
                  {active.symptoms} failing SQL symptoms · {active.cachePct}{" "}
                  prefix cache
                </span>
                <span>{active.requestId}</span>
              </div>
            </div>

            {/* 3-Up Oversized Stat Row (Orderful Weight-300 Stat Block) */}
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#E5E5E5] pt-6">
              <div>
                <div className="font-display text-[36px] font-light leading-none tracking-[-0.025em] text-[#101828] sm:text-[44px] pc-num">
                  1 Line
                </div>
                <div className="mt-2 text-[13px] leading-[1.4] text-[#4A5565]">
                  Exact file:line localized (M13 delta = 0)
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] font-light leading-none tracking-[-0.025em] text-[#101828] sm:text-[44px] pc-num">
                  18,069
                </div>
                <div className="mt-2 text-[13px] leading-[1.4] text-[#4A5565]">
                  Behaviors restored on M13 &amp; M04 (Arm D: 0/6)
                </div>
              </div>
              <div>
                <div className="font-display text-[36px] font-light leading-none tracking-[-0.025em] text-[#101828] sm:text-[44px] pc-num">
                  12 Runs
                </div>
                <div className="mt-2 text-[13px] leading-[1.4] text-[#4A5565]">
                  Live BACKTRACE runs (99.88% warm cache)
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
                href="/judges#backtrace"
                className="pc-btn-sheen pc-btn-carbon px-5 py-3.5 text-[14px] uppercase"
              >
                Inspect All 12 Runs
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
                  <span>REVERSE LOCALIZATION · {active.id}</span>
                  <span className="text-[#FA4616] font-semibold">
                    {active.cachePct} CACHE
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
