"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

const PROOF_BADGES = [
  {
    metric: "18,069",
    title: "SQL Oracle Behaviors",
    detail: "4.9 s deterministic grading across 31 dialects",
  },
  {
    metric: "865,882",
    title: "Live Savant Tokens",
    detail: "186 sqlglot files · tests/ 100% held out",
  },
  {
    metric: "100%",
    title: "Precision · 0 False Positives",
    detail: "119/130 flips caught · 326/326 decoys safe",
  },
  {
    metric: "+27.3 pts",
    title: "DEEP Recall vs 128K",
    detail: "88.3% Whole Compiler vs 61.0% BM25 + Grep",
  },
  {
    metric: "67",
    title: "Verified API Receipts",
    detail: "57 bench + 6 ecosystem + 4 PRs · HTTP 200 [DONE]",
  },
  {
    metric: "24 / 24",
    title: "Offline Verifier Checks",
    detail: "Reproducible zero-key via python3 -m precog verify",
  },
] as const;

export function ProofBadgesSplit() {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrollTrack = (dir: -1 | 1) => {
    trackRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" });
  };

  return (
    <section className="border-b border-[#E5E5E5] bg-[#F5F5F5] py-16 lg:py-20">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left Claim Column */}
          <div className="lg:col-span-4">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#4A5565]">
              VERIFIED BENCHMARK RECORD
            </p>
            <h2 className="mt-3 font-display text-[36px] font-normal leading-[1.08] tracking-[-0.025em] text-[#101828] sm:text-[42px]">
              95.6% F1. Zero tests executed.
            </h2>
            <p className="mt-3 text-[16px] leading-[1.5] text-[#4A5565]">
              Every number is reproducible offline without an API key and backed
              by raw SubQ Savant 1.4 HTTP receipts.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <Link
                href="/judges"
                className="pc-btn-sheen pc-btn-carbon px-5 py-3 text-[13px] uppercase"
              >
                <span>Read Proof Ledger</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <div className="hidden sm:inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollTrack(-1)}
                  aria-label="Scroll proof cards left"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#D4D4D4] bg-[#FFFFFF] text-[#1A1A1A] hover:border-[#FA4616] hover:text-[#FA4616] transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrack(1)}
                  aria-label="Scroll proof cards right"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#D4D4D4] bg-[#FFFFFF] text-[#1A1A1A] hover:border-[#FA4616] hover:text-[#FA4616] transition-colors"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Horizontally Sliding Proof Badges Track */}
          <div className="lg:col-span-8">
            <div
              ref={trackRef}
              className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory pc-scroll"
            >
              {PROOF_BADGES.map((badge, idx) => (
                <div
                  key={badge.title}
                  className="min-w-[244px] sm:min-w-[258px] shrink-0 snap-start rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] p-5 shadow-subtle hover:border-[#FA4616] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    {/* Minimal monochrome hallmark glyph with single #FA4616 accent node */}
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-hidden="true"
                    >
                      <rect
                        x="2"
                        y="2"
                        width="16"
                        height="16"
                        rx="4"
                        stroke="#1A1A1A"
                        strokeWidth="1.4"
                      />
                      <circle cx="10" cy="10" r="2.5" fill="#FA4616" />
                    </svg>
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8A8A8A]">
                      0{idx + 1}
                    </span>
                  </div>
                  <div className="mt-4 font-display text-[32px] font-semibold leading-none tracking-[-0.025em] text-[#101828] pc-num">
                    {badge.metric}
                  </div>
                  <div className="mt-2 font-display text-[15px] font-medium text-[#1A1A1A]">
                    {badge.title}
                  </div>
                  <p className="mt-1 text-[13px] leading-[1.45] text-[#52525B]">
                    {badge.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
