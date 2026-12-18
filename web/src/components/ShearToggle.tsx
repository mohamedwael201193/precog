"use client";

import React from "react";

interface ShearToggleProps {
  sheared: boolean;
  onChange: (sheared: boolean) => void;
  metricScope?: "case" | "aggregate";
  onScopeChange?: (scope: "case" | "aggregate") => void;
}

export function ShearToggle({
  sheared,
  onChange,
  metricScope = "case",
  onScopeChange,
}: ShearToggleProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div
        role="group"
        aria-label="Context window comparison mode"
        className="inline-flex rounded-lg border border-[var(--pc-line-strong)] bg-[var(--pc-sunken)] p-1"
      >
        <button
          type="button"
          onClick={() => onChange(false)}
          aria-pressed={!sheared}
          className={`min-h-[38px] rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors pc-num ${
            !sheared
              ? "bg-[var(--pc-cobalt)] text-white shadow-sm"
              : "text-[var(--pc-muted)] hover:text-[var(--pc-ink)]"
          }`}
        >
          Whole Compiler (866K · 1 Pass)
        </button>
        <button
          type="button"
          onClick={() => onChange(true)}
          aria-pressed={sheared}
          className={`min-h-[38px] rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors pc-num ${
            sheared
              ? "bg-[var(--pc-vermilion)] text-white shadow-sm"
              : "text-[var(--pc-muted)] hover:text-[var(--pc-ink)]"
          }`}
        >
          128K Grep Baseline
        </button>
      </div>

      {onScopeChange && (
        <div
          role="group"
          aria-label="Gauge scope"
          className="inline-flex items-center gap-1 rounded-md border border-[var(--pc-line)] bg-white p-0.5 text-[11px] font-mono"
        >
          <button
            type="button"
            onClick={() => onScopeChange("case")}
            className={`rounded px-2 py-1 ${
              metricScope === "case"
                ? "bg-[var(--pc-sunken)] font-semibold text-[var(--pc-ink)]"
                : "text-[var(--pc-muted)]"
            }`}
          >
            This Case
          </button>
          <button
            type="button"
            onClick={() => onScopeChange("aggregate")}
            className={`rounded px-2 py-1 ${
              metricScope === "aggregate"
                ? "bg-[var(--pc-sunken)] font-semibold text-[var(--pc-ink)]"
                : "text-[var(--pc-muted)]"
            }`}
          >
            All 8 Gate
          </button>
        </div>
      )}
    </div>
  );
}
