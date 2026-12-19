import React from "react";

interface PrecogMarkProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
  inverted?: boolean;
}

/**
 * Industrial Command-Deck PRECOG Brand Mark:
 * Open 300-degree compass ring (single whole-compiler pass) enclosing a taut
 * vermillion (#FA4616) causal jump arc from entry node (9,21) to stamped exit node (23,11).
 */
export function PrecogMark({
  size = 24,
  className = "",
  strokeWidth = 2.25,
  inverted = false,
}: PrecogMarkProps) {
  const ringStroke = inverted ? "#FFFFFF" : "currentColor";
  const accentColor = inverted ? "#FFFFFF" : "#FA4616";
  const entryFill = inverted ? "#FA4616" : "#FFFFFF";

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
        stroke={ringStroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Taut vermillion causal jump arc */}
      <path
        d="M 9 21 Q 13.5 11.5 23 11"
        stroke={accentColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Entry node */}
      <circle
        cx="9"
        cy="21"
        r="2.4"
        fill={entryFill}
        stroke={ringStroke}
        strokeWidth="1.6"
      />
      {/* Stamped exit node */}
      <circle cx="23" cy="11" r="2.7" fill={accentColor} />
    </svg>
  );
}
