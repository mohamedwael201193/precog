"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, FlaskConical, ShieldCheck } from "lucide-react";
import { BenchmarkData } from "@/lib/types";
import { ExtendedBenchData } from "@/lib/extended-data";
import { Navbar } from "./Navbar";
import { HeroCommandDeck } from "./HeroCommandDeck";
import { Wall128KSection } from "./Wall128KSection";
import { InteractiveWorkbenchSection } from "./InteractiveWorkbenchSection";
import { BacktraceSplitSection } from "./BacktraceSplitSection";
import { Footer } from "./Footer";

interface PrecogLandingProps {
  data: BenchmarkData;
  extended: ExtendedBenchData;
}

export function PrecogLanding({ data, extended }: PrecogLandingProps) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1A1A]">
      <Navbar oracleCases={data.corpus.oracle_cases} />
      <main>
        {/* 1. HeroCommandDeck (3.005M + 866K KPIs) */}
        <HeroCommandDeck data={data} />

        {/* 2. Wall128KSection (interactive 128K WALL -> 3.0M instrument) */}
        <Wall128KSection
          data={data}
          ecosystem={extended.ecosystem}
          armEComplete={extended.armEComplete}
        />

        {/* 3. InteractiveWorkbenchSection (31-dialect wheel + shear toggle + thermal receipt) */}
        <InteractiveWorkbenchSection data={data} />

        {/* 4. BacktraceSplitSection (sculptural hero + M13:A / M04:A toggle) */}
        <BacktraceSplitSection />

        {/* 5. Compact Architectural CTA Strip linking to /live, /judges, /docs */}
        <section className="border-t border-[#E5E5E5] bg-[#F5F5F5] py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.2 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8"
          >
            <div className="rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] p-6 sm:p-10 shadow-subtle">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-[620px]">
                  <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#D4D4D4] bg-[#F5F5F5] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#4A5565]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E42B0C]" />
                    NEXT STOP · VERIFY EVERY CLAIM
                  </div>
                  <h2 className="mt-4 font-display text-[30px] sm:text-[40px] font-light leading-[1.1] tracking-[-0.025em] text-[#101828]">
                    Run a live mutation or audit the complete proof ledger.
                  </h2>
                  <p className="mt-2.5 text-[16px] leading-relaxed text-[#4A5565]">
                    Inspect 3.0M cross-repo receipts, 4 real post-cutoff
                    upstream PRs, exact McNemar significance, and honest failure
                    autopsies — or trigger SubQ Savant 1.4 live.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/live"
                    className="pc-btn-sheen pc-btn-vermillion px-5 py-3 text-[13px] uppercase"
                  >
                    <FlaskConical className="h-4 w-4" />
                    <span>Run Live Lab</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/judges"
                    className="pc-btn-sheen pc-btn-carbon px-5 py-3 text-[13px] uppercase"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Judges Ledger</span>
                  </Link>
                  <Link
                    href="/docs"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[#D4D4D4] bg-white px-5 py-3 font-display text-[13px] font-medium uppercase tracking-[0.025em] text-[#101828] hover:border-[#101828] transition-colors"
                  >
                    <BookOpen className="h-4 w-4 text-[#4A5565]" />
                    <span>Docs</span>
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </section>
      </main>
      <Footer corpusSha256={data.corpus.sha256} />
    </div>
  );
}
