"use client";

import React from "react";

interface ShearToggleProps {
  sheared: boolean;
  onChange: (sheared: boolean) => void;
  metricScope?: "case" | "aggregate";
  onScopeChange?: (scope: "case" | "aggregate") => void;
  compact?: boolean;
  totalCases?: number;
}

export function ShearToggle({
  sheared,
  onChange,
  metricScope = "case",
  onScopeChange,
  compact = false,
  totalCases = 8,
}: ShearToggleProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div
        role="group"
        aria-label="Context window comparison mode"
        className="inline-flex rounded-full border border-white/15 bg-[#05070B] p-1 shadow-inner"
      >
        <button
          type="button"
          onClick={() => onChange(false)}
          aria-pressed={!sheared}
          className={`${
            compact ? "min-h-[32px] px-2.5 py-1 text-[11px]" : "min-h-[36px] px-3.5 py-1.5 text-xs"
          } rounded-full font-mono font-semibold transition-all pc-num ${
            !sheared
              ? "bg-[#3B82F6] text-white shadow-[0_0_16px_rgba(59,130,246,0.5)]"
              : "text-[#94A3B8] hover:text-white"
          }`}
        >
          {compact ? "Whole 866K" : "Whole Compiler (866K · 1 Pass)"}
        </button>
        <button
          type="button"
          onClick={() => onChange(true)}
          aria-pressed={sheared}
          className={`${
            compact ? "min-h-[32px] px-2.5 py-1 text-[11px]" : "min-h-[36px] px-3.5 py-1.5 text-xs"
          } rounded-full font-mono font-semibold transition-all pc-num ${
            sheared
              ? "bg-[#EF4444] text-white shadow-[0_0_16px_rgba(239,68,68,0.5)]"
              : "text-[#94A3B8] hover:text-white"
          }`}
        >
          {compact ? "128K Grep" : "128K Grep Baseline"}
        </button>
      </div>

      {onScopeChange && (
        <div
          role="group"
          aria-label="Gauge scope"
          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#05070B] p-0.5 text-[11px] font-mono"
        >
          <button
            type="button"
            onClick={() => onScopeChange("case")}
            className={`rounded-full px-2.5 py-1 transition-colors ${
              metricScope === "case"
                ? "bg-white/15 font-semibold text-white"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            This Case
          </button>
          <button
            type="button"
            onClick={() => onScopeChange("aggregate")}
            className={`rounded-full px-2.5 py-1 transition-colors ${
              metricScope === "aggregate"
                ? "bg-white/15 font-semibold text-white"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            All {totalCases} Cases
          </button>
        </div>
      )}
    </div>
  );
}
