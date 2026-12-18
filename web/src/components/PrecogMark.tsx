import React from "react";

interface PrecogMarkProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

/**
 * Hairline Technical Instrument brand mark:
 * Open 300-degree compass ring (single whole-compiler pass) enclosing a taut
 * cobalt causal arc jumping from entry node (9,21) to stamped exit node (23,11).
 */
export function PrecogMark({
  size = 24,
  className = "",
  strokeWidth = 2.25,
}: PrecogMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* 300-degree open compass ring */}
      <path
        d="M 24.485 7.515 A 12 12 0 1 0 27.6 19.1"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Taut cobalt causal jump arc */}
      <path
        d="M 9 21 Q 13.5 11.5 23 11"
        stroke="var(--pc-cobalt, #2563EB)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Entry node */}
      <circle
        cx="9"
        cy="21"
        r="2.4"
        fill="var(--pc-surface, #FFFFFF)"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      {/* Stamped exit node */}
      <circle
        cx="23"
        cy="11"
        r="2.6"
        fill="var(--pc-cobalt, #2563EB)"
      />
    </svg>
  );
}
