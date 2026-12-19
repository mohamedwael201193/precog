"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

const STATS = [
  {
    value: "95.6%",
    label: "Overall F1 Score",
    detail: "100% precision, 0 false positives across 456 SQL candidates",
  },
  {
    value: "88.3%",
    label: "DEEP Recall",
    detail: "vs 61.0% on 128K BM25 (+27.3 pts) & 42.3% on Agentic Grep",
  },
  {
    value: "865,882",
    label: "Whole-Compiler Tokens",
    detail: "All 186 sqlglot files in one cached SubQ Savant 1.4 pass",
  },
  {
    value: "18,069",
    label: "Verified SQL Behaviors",
    detail: "Deterministic oracle across 31 production SQL dialects",
  },
] as const;

export function DarkStatsBand() {
  return (
    <section className="relative overflow-hidden bg-[#0A0A0A] py-20 text-[#FFFFFF] lg:py-28">
      {/* Subtle architectural dark grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 pc-dark-grid"
      />

      <div className="relative z-10 mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Top Header Row + Floating Dark Circular Metric Badges */}
        <div className="flex flex-col justify-between gap-8 border-b border-white/[0.12] pb-12 lg:flex-row lg:items-end">
          <div className="max-w-[640px]">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FA4616]">
              CONTROLLED 19-CASE ABLATION · 456 SQL QUERIES
            </p>
            <h2 className="mt-3 font-display text-[36px] font-normal leading-[1.08] tracking-[-0.025em] text-white sm:text-[48px]">
              Measured deterministically against the executable compiler.
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full border border-white/[0.16] bg-[#141414] p-2 text-center sm:h-28 sm:w-28">
              <span className="font-display text-[20px] font-semibold text-white pc-num">
                84.2%
              </span>
              <span className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-[#A1A1AA]">
                WARM CACHE
              </span>
            </div>
            <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full border border-[#FA4616]/50 bg-[#141414] p-2 text-center sm:h-28 sm:w-28">
              <span className="font-display text-[20px] font-semibold text-[#FA4616] pc-num">
                1 PASS
              </span>
              <span className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-[#A1A1AA]">
                0 TESTS RUN
              </span>
            </div>
          </div>
        </div>

        {/* 4-Column Massive Stats Grid */}
        <div className="grid grid-cols-1 divide-y divide-white/[0.12] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
          {STATS.map((stat, idx) => (
            <div
              key={stat.label}
              className={`py-8 sm:px-6 ${
                idx === 0 ? "sm:pl-0" : ""
              } ${idx === STATS.length - 1 ? "sm:pr-0" : ""}`}
            >
              <div className="font-display text-[clamp(3rem,4.4vw,4.5rem)] font-bold leading-none tracking-[-0.03em] text-white pc-num">
                {stat.value}
              </div>
              <div className="mt-4 font-display text-[17px] font-medium text-white">
                {stat.label}
              </div>
              <p className="mt-1.5 text-[14px] leading-[1.5] text-[#A1A1AA]">
                {stat.detail}
              </p>
            </div>
          ))}
        </div>

        {/* Bottom CTAs */}
        <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-white/[0.12] pt-10">
          <Link
            href="/live"
            className="pc-btn-sheen pc-btn-paper px-6 py-3.5 text-[14px] uppercase"
          >
            <span>Run Live Lab</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/judges#ablation"
            className="inline-flex items-center justify-center rounded-[8px] border border-white/25 bg-transparent px-6 py-3.5 font-display text-[14px] font-semibold uppercase tracking-[0.025em] text-white hover:border-[#FA4616] hover:text-[#FA4616] transition-colors"
          >
            View 5-Arm Ablation
          </Link>
        </div>
      </div>
    </section>
  );
}
