"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BenchmarkData } from "@/lib/types";
import { HeroIsometricComposer } from "./HeroIsometricComposer";

interface HeroCommandDeckProps {
  data: BenchmarkData;
}

export function HeroCommandDeck({ data }: HeroCommandDeckProps) {
  return (
    <section className="relative overflow-hidden border-b border-[#E5E5E5] bg-[#FFFFFF] pt-24 pb-16 lg:pt-28 lg:pb-20">
      {/* Subtle architectural 1px #E5E5E5 grid faded at perimeter */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 pc-arch-grid opacity-55"
        style={{
          maskImage:
            "radial-gradient(ellipse 80% 70% at 50% 40%, #000 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 70% at 50% 40%, #000 35%, transparent 100%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Massive Geometric Sans Headline + Subcopy + Luminous Sheen CTAs */}
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#D4D4D4] bg-[#FFFFFF] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#4A5565] pc-num">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FA4616]" />
              WHOLE-COMPILER MENTAL EXECUTION · 865,882 TOKENS
            </div>

            <h1 className="mt-6 font-display text-[clamp(2.85rem,5vw,4.5rem)] font-normal leading-[1.0] tracking-[-0.03em] text-[#101828]">
              Compile nothing.
              <br />
              Predict everything.
            </h1>

            <p className="mt-5 max-w-[480px] text-[18px] leading-[1.5] text-[#4A5565]">
              One 866K-token context window holds the entire{" "}
              <code className="font-mono text-[15px] text-[#1A1A1A]">
                sqlglot
              </code>{" "}
              compiler. Predict exact SQL output flips across 31 dialects —
              18,069 verified behaviors, zero tests executed.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/live"
                className="pc-btn-sheen pc-btn-vermillion px-6 py-3.5 text-[14px] uppercase"
              >
                <span>RUN LIVE LAB</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#workbench"
                className="pc-btn-sheen pc-btn-carbon px-6 py-3.5 text-[14px] uppercase"
              >
                Inspect 19-Case Ledger
              </a>
            </div>

            {/* Micro Proof Line */}
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E5E5E5] pt-5 font-mono text-[12px] text-[#52525B] pc-num">
              <span>
                <strong className="font-semibold text-[#101828]">95.6%</strong>{" "}
                F1 (100% precision)
              </span>
              <span className="text-[#D4D4D4]" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-semibold text-[#FA4616]">+27.3</strong>{" "}
                pts DEEP recall vs 128K
              </span>
              <span className="text-[#D4D4D4]" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-semibold text-[#101828]">82/93</strong>{" "}
                exact byte-equal SQL
              </span>
            </div>
          </div>

          {/* Right Column: Bespoke Interactive Isometric SVG Composer */}
          <div className="lg:col-span-7">
            <HeroIsometricComposer data={data} />
          </div>
        </div>
      </div>
    </section>
  );
}
