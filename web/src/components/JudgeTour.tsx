"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Compass, X } from "lucide-react";

export interface TourAction {
  selectCaseId?: string;
  setSheared?: boolean;
  triggerOracle?: boolean;
  scrollToId?: string;
}

export const TOUR_STEPS: {
  id: number;
  title: string;
  body: string;
  action: TourAction;
}[] = [
  {
    id: 1,
    title: "Whole Compiler (186 Files)",
    body: "The inner ribbon maps all 186 sqlglot Python files (3.43M chars, 866K tokens) into one SubQ Savant 1.4 pass—with tests/ completely held out.",
    action: { selectCaseId: "M02", setSheared: false, scrollToId: "workbench" },
  },
  {
    id: 2,
    title: "Dynamic Dispatch",
    body: "sqlglot dispatches SQL emitters via getattr(self, f\"{key}_sql\"). Static grep cannot follow runtime-only edges across parser, optimizer, and 31 dialects.",
    action: { selectCaseId: "M02", setSheared: false, scrollToId: "workbench" },
  },
  {
    id: 3,
    title: "One-Line Edit (M02)",
    body: "In optimizer/simplify.py:389, flipping a == b to a != b silently alters 8 SQL transpilations (duckdb → spark and snowflake → presto) with zero lexical overlap.",
    action: { selectCaseId: "M02", setSheared: false, scrollToId: "workbench" },
  },
  {
    id: 4,
    title: "Deterministic Oracle",
    body: "Clicking RUN ORACLE replays all 18,069 executable SQL cases (4.9 s) and stamps HIT, EXACT BYTE MATCH, or MISS (see M06 C23) deterministically.",
    action: { selectCaseId: "M02", setSheared: false, triggerOracle: true, scrollToId: "workbench" },
  },
  {
    id: 5,
    title: "128K Shear Proof",
    body: "Flipping to 128K Grep slices 85.2% of the compiler away. Cross-layer arcs snap to NO LEXICAL PATH, and M02 drops from 100.0% F1 to 0.0% F1.",
    action: { selectCaseId: "M02", setSheared: true, scrollToId: "workbench" },
  },
  {
    id: 6,
    title: "Thermal Receipt & Live Lab",
    body: "Every prediction carries an x-request-id, 99.8% prefix cache telemetry, and SHA-256 hash. Inspect the Judges Ledger or run your own edit on /live.",
    action: { selectCaseId: "M02", setSheared: false, scrollToId: "receipt" },
  },
];

interface JudgeTourProps {
  open: boolean;
  stepIndex: number;
  oracleCases?: number;
  onOpenChange: (open: boolean) => void;
  onStepChange: (idx: number) => void;
}

export function JudgeTour({
  open,
  stepIndex,
  oracleCases = 18069,
  onOpenChange,
  onStepChange,
}: JudgeTourProps) {
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > 760);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const rawStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const step =
    rawStep.id === 4
      ? {
          ...rawStep,
          body: `Clicking RUN ORACLE replays all ${oracleCases.toLocaleString("en-US")} executable SQL behaviors (4.9 s) and stamps HIT, EXACT BYTE MATCH, or MISS (see M06 C23) deterministically.`,
        }
      : rawStep;

  if (!open) {
    if (!pastHero) return null;
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="hidden lg:inline-flex fixed bottom-5 right-5 z-40 min-h-[40px] items-center gap-2 rounded-full border border-white/15 bg-[#0B101B]/90 backdrop-blur-xl px-3.5 py-2 text-xs font-semibold text-white shadow-[0_12px_40px_rgba(0,0,0,0.7)] hover:border-[#3B82F6]/60 transition-all"
      >
        <Compass className="h-3.5 w-3.5 text-[#60A5FA]" />
        <span>Judge Tour</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="6-Step Guided Judge Tour"
      className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-[368px] rounded-2xl border border-white/15 bg-[#0B101B]/95 backdrop-blur-2xl p-4 shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#3B82F6]/20 border border-[#3B82F6]/40 px-2 py-0.5 font-mono text-[11px] font-bold text-[#93C5FD] pc-num">
            {step.id} / {TOUR_STEPS.length}
          </span>
          <span className="font-sans text-sm font-semibold text-white">
            {step.title}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Close Judge Tour"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-white/10 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#CBD5E1]">
        {step.body}
      </p>

      {/* Progress dots */}
      <div className="mt-3 flex items-center gap-1">
        {TOUR_STEPS.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onStepChange(idx)}
            aria-label={`Go to step ${s.id}: ${s.title}`}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              idx === stepIndex
                ? "bg-[#3B82F6]"
                : idx < stepIndex
                  ? "bg-[#60A5FA]/50"
                  : "bg-white/10"
            }`}
          />
        ))}
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={stepIndex === 0}
          onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] disabled:opacity-35 hover:border-white/25"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back
        </button>

        {stepIndex < TOUR_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => onStepChange(stepIndex + 1)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB]"
          >
            Next step
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <Link
              href="/judges"
              className="inline-flex min-h-[36px] items-center rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white hover:border-[#3B82F6]"
            >
              Judges
            </Link>
            <Link
              href="/live"
              className="inline-flex min-h-[36px] items-center rounded-lg bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB]"
            >
              Open Live Lab
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}
