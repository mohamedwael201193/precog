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
        className="inline-flex rounded-full border border-[#E4E4E7] bg-[#F4F4F5] p-1"
      >
        <button
          type="button"
          onClick={() => onChange(false)}
          aria-pressed={!sheared}
          className={`${
            compact
              ? "min-h-[32px] px-2.5 py-1 text-[11px]"
              : "min-h-[36px] px-3.5 py-1.5 text-xs"
          } rounded-full font-mono font-semibold transition-all pc-num ${
            !sheared
              ? "bg-[#1D4ED8] text-white shadow-sm"
              : "text-[#3F3F46] hover:text-[#09090B]"
          }`}
        >
          {compact ? "Whole 866K" : "Whole Compiler (866K · 1 Pass)"}
        </button>
        <button
          type="button"
          onClick={() => onChange(true)}
          aria-pressed={sheared}
          className={`${
            compact
              ? "min-h-[32px] px-2.5 py-1 text-[11px]"
              : "min-h-[36px] px-3.5 py-1.5 text-xs"
          } rounded-full font-mono font-semibold transition-all pc-num ${
            sheared
              ? "bg-[#B91C1C] text-white shadow-sm"
              : "text-[#3F3F46] hover:text-[#09090B]"
          }`}
        >
          {compact ? "128K Grep" : "128K Grep Baseline"}
        </button>
      </div>

      {onScopeChange && (
        <div
          role="group"
          aria-label="Gauge scope"
          className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-[#F4F4F5] p-0.5 text-[11px] font-mono"
        >
          <button
            type="button"
            onClick={() => onScopeChange("case")}
            className={`rounded-full px-2.5 py-1 transition-colors ${
              metricScope === "case"
                ? "bg-white font-semibold text-[#09090B] shadow-sm"
                : "text-[#71717A] hover:text-[#09090B]"
            }`}
          >
            This Case
          </button>
          <button
            type="button"
            onClick={() => onScopeChange("aggregate")}
            className={`rounded-full px-2.5 py-1 transition-colors ${
              metricScope === "aggregate"
                ? "bg-white font-semibold text-[#09090B] shadow-sm"
                : "text-[#71717A] hover:text-[#09090B]"
            }`}
          >
            All {totalCases} Cases
          </button>
        </div>
      )}
    </div>
  );
}
