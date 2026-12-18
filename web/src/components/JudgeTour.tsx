"use client";

import React from "react";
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
    body: "In optimizer/simplify.py:389, flipping a == b to a != b silently alters transpilation in duckdb, presto, snowflake, and spark with zero lexical overlap.",
    action: { selectCaseId: "M02", setSheared: false, scrollToId: "workbench" },
  },
  {
    id: 4,
    title: "Deterministic Oracle",
    body: "Clicking RUN ORACLE replays all 18,069 executable SQL cases (4.9 s) and stamps HIT, EXACT BYTE MATCH, or MISS (see M06 C23) with zero LLM judging.",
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
  onOpenChange: (open: boolean) => void;
  onStepChange: (idx: number) => void;
}

export function JudgeTour({
  open,
  stepIndex,
  onOpenChange,
  onStepChange,
}: JudgeTourProps) {
  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="fixed bottom-4 right-4 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#0F172A] bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-lg hover:bg-[#1E293B] transition-colors"
      >
        <Compass className="h-4 w-4 text-[#60A5FA]" />
        <span>6-Step Judge Tour</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="6-Step Guided Judge Tour"
      className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-[360px] rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-[var(--pc-shadow-float)]"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#EFF6FF] border border-[#BFDBFE] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1D4ED8] pc-num">
            {step.id} / {TOUR_STEPS.length}
          </span>
          <span className="font-sans text-sm font-semibold text-[#0F172A]">
            {step.title}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Close Judge Tour"
          className="flex h-8 w-8 items-center justify-center rounded-md text-[#475569] hover:bg-[#F1F5F9]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#334155]">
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
                ? "bg-[#2563EB]"
                : idx < stepIndex
                  ? "bg-[#93C5FD]"
                  : "bg-[#E2E8F0]"
            }`}
          />
        ))}
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={stepIndex === 0}
          onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-medium text-[#334155] disabled:opacity-40 hover:border-[#CBD5E1]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back
        </button>

        {stepIndex < TOUR_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => onStepChange(stepIndex + 1)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            Next step
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <Link
              href="/judges"
              className="inline-flex min-h-[36px] items-center rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB]"
            >
              Judges
            </Link>
            <Link
              href="/live"
              className="inline-flex min-h-[36px] items-center rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Open Live Lab
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}
