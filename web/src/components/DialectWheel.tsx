"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { BenchmarkData, PrecogCase, RibbonGroup } from "@/lib/types";

interface DialectWheelProps {
  data: BenchmarkData;
  activeCase: PrecogCase;
  sheared: boolean;
  oracleStamped: boolean;
  metricScope?: "case" | "aggregate";
  compact?: boolean;
  onSelectDialect?: (dialect: string | null) => void;
  selectedDialect?: string | null;
}

const CX = 340;
const CY = 340;

function polar(r: number, degClockwiseFromTop: number): { x: number; y: number } {
  const rad = ((degClockwiseFromTop - 90) * Math.PI) / 180;
  return {
    x: CX + r * Math.cos(rad),
    y: CY + r * Math.sin(rad),
  };
}

function arcSectorPath(
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string {
  const span = endDeg - startDeg;
  const large = span > 180 ? 1 : 0;
  const p1 = polar(rOuter, startDeg);
  const p2 = polar(rOuter, endDeg);
  const p3 = polar(rInner, endDeg);
  const p4 = polar(rInner, startDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function normalizeDeg(d: number): number {
  return ((d % 360) + 360) % 360;
}

function isAngleInSlice(angle: number, sliceStart: number, sliceSpan: number): boolean {
  const delta = normalizeDeg(angle - sliceStart);
  return delta <= sliceSpan;
}

export function DialectWheel({
  data,
  activeCase,
  sheared,
  oracleStamped,
  metricScope = "case",
  compact = false,
  onSelectDialect,
  selectedDialect = null,
}: DialectWheelProps) {
  const [hoveredReadout, setHoveredReadout] = useState<string | null>(null);

  const dialects = data.dialects;
  const ribbonGroups = data.ribbon.groups;
  const baselineSpanDeg = data.ribbon.baseline_share * 360;

  const mutMidDeg = activeCase.file_angle.mid_deg;
  const shearStartDeg = normalizeDeg(mutMidDeg - baselineSpanDeg / 2);
  const shearEndDeg = shearStartDeg + baselineSpanDeg;

  const dialectStatus = useMemo(() => {
    const map = new Map<
      string,
      {
        flips: number;
        aHits: number;
        aExact: number;
        dHits: number;
        deepFlips: number;
      }
    >();
    for (const c of activeCase.candidates) {
      if (!c.oracle_changed) continue;
      const slug = c.dst !== "default" ? c.dst : c.src;
      const cur = map.get(slug) ?? {
        flips: 0,
        aHits: 0,
        aExact: 0,
        dHits: 0,
        deepFlips: 0,
      };
      cur.flips += 1;
      if (c.is_deep) cur.deepFlips += 1;
      if (c.arm_a.pred_changed) cur.aHits += 1;
      if (c.arm_a.exact_match) cur.aExact += 1;
      if (c.arm_d.pred_changed) cur.dHits += 1;
      map.set(slug, cur);
    }
    return map;
  }, [activeCase]);

  const dialectSectors = useMemo(() => {
    const n = dialects.length;
    const step = 360 / n;
    const gap = 1.6;
    return dialects.map((d, idx) => {
      const startDeg = idx * step + gap / 2;
      const endDeg = (idx + 1) * step - gap / 2;
      const midDeg = (startDeg + endDeg) / 2;
      const status = dialectStatus.get(d.slug) ?? null;
      return {
        ...d,
        startDeg,
        endDeg,
        midDeg,
        status,
      };
    });
  }, [dialects, dialectStatus]);

  const causalArcs = useMemo(() => {
    const origin = polar(166, mutMidDeg);
    return dialectSectors
      .filter((s) => s.status !== null)
      .map((s, idx) => {
        const target = polar(254, s.midDeg);
        const midAngleDiff = ((s.midDeg - mutMidDeg + 540) % 360) - 180;
        const ctrlDeg = normalizeDeg(mutMidDeg + midAngleDiff * 0.45);
        const ctrl = polar(204, ctrlDeg);

        const status = s.status!;
        const aFullHit = status.aHits === status.flips;
        const dMissed = status.dHits < status.flips;

        const t = 0.5;
        const midX =
          (1 - t) * (1 - t) * origin.x +
          2 * (1 - t) * t * ctrl.x +
          t * t * target.x;
        const midY =
          (1 - t) * (1 - t) * origin.y +
          2 * (1 - t) * t * ctrl.y +
          t * t * target.y;

        return {
          slug: s.slug,
          idx,
          path: `M ${origin.x.toFixed(1)} ${origin.y.toFixed(1)} Q ${ctrl.x.toFixed(1)} ${ctrl.y.toFixed(1)} ${target.x.toFixed(1)} ${target.y.toFixed(1)}`,
          midX,
          midY,
          targetX: target.x,
          targetY: target.y,
          status,
          aFullHit,
          dMissed,
        };
      });
  }, [dialectSectors, mutMidDeg]);

  const displayF1 = useMemo(() => {
    if (metricScope === "aggregate") {
      return sheared
        ? data.arms.D.overall.f1 * 100
        : data.arms.A.overall.f1 * 100;
    }
    return sheared
      ? activeCase.arm_d_summary.overall.f1 * 100
      : activeCase.arm_a_summary.overall.f1 * 100;
  }, [metricScope, sheared, data, activeCase]);

  const hitRatioText = useMemo(() => {
    if (sheared) {
      const s = activeCase.arm_d_summary.overall;
      return `${s.tp}/${s.pos} HIT · ${activeCase.arm_d_summary.exact_hits}/${activeCase.arm_d_summary.exact_total} EXACT`;
    }
    const s = activeCase.arm_a_summary.overall;
    return `${s.tp}/${s.pos} HIT · ${activeCase.arm_a_summary.exact_hits}/${activeCase.arm_a_summary.exact_total} EXACT`;
  }, [sheared, activeCase]);

  const gaugeRadius = 96;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCirc * (1 - Math.max(0, Math.min(100, displayF1)) / 100);

  const mutStart = activeCase.file_angle.start_deg;
  const mutEnd = Math.max(activeCase.file_angle.end_deg, mutStart + 3.5);

  const slicedPct = ((1 - data.ribbon.baseline_share) * 100).toFixed(1);
  const retainedPct = (data.ribbon.baseline_share * 100).toFixed(1);
  const defaultFlips = dialectStatus.get("default");
  const affectedDialectCount = causalArcs.length + (defaultFlips ? 1 : 0);

  const defaultReadout = sheared
    ? `128K Grep slices ${slicedPct}% of sqlglot — ${activeCase.arm_d_summary.overall.fn} of ${activeCase.arm_d_summary.overall.pos} flips lost (NO LEXICAL PATH)`
    : `${activeCase.file}:${activeCase.line} (${activeCase.symbol || activeCase.mutation_kind}) → ${affectedDialectCount} affected SQL dialect${affectedDialectCount === 1 ? "" : "s"}${defaultFlips ? ` (incl. ${defaultFlips.flips} generic default)` : ""} via dynamic dispatch`;

  return (
    <div className="flex flex-col items-center w-full">
      <div
        className={`relative w-full ${
          compact ? "max-w-[440px]" : "max-w-[560px]"
        } aspect-square`}
      >
        {/* Whisper-light ambient tint on paper */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-6 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(29,78,216,0.04) 0%, transparent 68%)",
          }}
        />

        <svg
          viewBox="0 0 680 680"
          className="relative z-10 w-full h-full select-none"
          role="img"
          aria-label={`Precision Compiler Astrolabe showing 31 SQL dialects and 186 sqlglot files for ${activeCase.id}`}
        >
          {/* L0: Precision Astrolabe Drafting Reticle (r=328) */}
          <g aria-hidden="true">
            <circle
              cx={CX}
              cy={CY}
              r={328}
              fill="none"
              stroke="#E4E4E7"
              strokeWidth="0.9"
            />
            <circle
              cx={CX}
              cy={CY}
              r={312}
              fill="none"
              stroke="#D4D4D8"
              strokeWidth="0.6"
              strokeDasharray="2 6"
            />
            {Array.from({ length: 72 }).map((_, i) => {
              const deg = i * 5;
              const isMajor = deg % 30 === 0;
              const p1 = polar(isMajor ? 319 : 324, deg);
              const p2 = polar(328, deg);
              return (
                <line
                  key={deg}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isMajor ? "#A1A1AA" : "#E4E4E7"}
                  strokeWidth={isMajor ? "1.1" : "0.75"}
                />
              );
            })}
          </g>

          {/* L2: Bright Editorial Chamber */}
          <circle
            cx={CX}
            cy={CY}
            r={255}
            fill="#FFFFFF"
            stroke="#E4E4E7"
            strokeWidth="1"
          />
          {/* Orbital guide ring inside chamber */}
          <circle
            cx={CX}
            cy={CY}
            r={208}
            fill="none"
            stroke="#E4E4E7"
            strokeWidth="0.85"
            strokeDasharray="3 5"
          />

          {/* L1: 31 SQL Dialect Sector Ring (r=256..304) */}
          <g>
            {dialectSectors.map((sector) => {
              const isTargeted = sector.status !== null;
              const isSelected = selectedDialect === sector.slug;

              let fill = "#F4F4F5";
              let stroke = "#E4E4E7";
              let textColor = "#71717A";

              if (isTargeted && sector.status) {
                if (sheared && sector.status.dHits < sector.status.flips) {
                  fill = "rgba(185,28,28,0.10)";
                  stroke = "#B91C1C";
                  textColor = "#B91C1C";
                } else if (oracleStamped) {
                  if (sector.status.aHits === sector.status.flips) {
                    fill = "rgba(4,120,87,0.10)";
                    stroke = "#047857";
                    textColor = "#047857";
                  } else {
                    fill = "rgba(185,28,28,0.10)";
                    stroke = "#B91C1C";
                    textColor = "#B91C1C";
                  }
                } else {
                  fill = "rgba(29,78,216,0.12)";
                  stroke = "#1D4ED8";
                  textColor = "#1D4ED8";
                }
              }

              if (isSelected) {
                stroke = "#09090B";
              }

              const labelPos = polar(280, sector.midDeg);
              const rot =
                sector.midDeg > 180
                  ? sector.midDeg - 270
                  : sector.midDeg - 90;

              return (
                <g
                  key={sector.slug}
                  className="cursor-pointer transition-opacity hover:opacity-100"
                  onClick={() =>
                    onSelectDialect?.(
                      selectedDialect === sector.slug ? null : sector.slug
                    )
                  }
                  onMouseEnter={() => {
                    if (sector.status) {
                      const st = sector.status;
                      setHoveredReadout(
                        sheared && st.dHits < st.flips
                          ? `${sector.slug}: NO LEXICAL PATH (${st.dHits}/${st.flips} caught by 128K Grep vs ${st.aHits}/${st.flips} Whole Compiler)`
                          : `${sector.slug}: ${st.flips} oracle flip${st.flips > 1 ? "s" : ""} · Arm A ${st.aHits}/${st.flips} HIT (${st.aExact} EXACT) · ${sector.cases.toLocaleString()} total cases`
                      );
                    } else {
                      setHoveredReadout(
                        `${sector.slug}: ${sector.cases.toLocaleString()} oracle SQL cases · unaffected by ${activeCase.id}`
                      );
                    }
                  }}
                  onMouseLeave={() => setHoveredReadout(null)}
                >
                  <path
                    d={arcSectorPath(256, 304, sector.startDeg, sector.endDeg)}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isTargeted || isSelected ? 1.5 : 0.85}
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${rot.toFixed(1)} ${labelPos.x.toFixed(1)} ${labelPos.y.toFixed(1)})`}
                    fill={textColor}
                    className="font-mono"
                    style={{
                      fontSize: compact ? "8.5px" : "9.5px",
                      fontWeight: isTargeted ? 600 : 500,
                    }}
                  >
                    {sector.slug.length > 10
                      ? sector.slug.slice(0, 9) + "…"
                      : sector.slug}
                  </text>
                </g>
              );
            })}
          </g>

          {/* L3: 186-File Proportional Token Ribbon (r=122..162) */}
          <g>
            {ribbonGroups.map((grp: RibbonGroup) => {
              const mid = (grp.start_deg + grp.end_deg) / 2;
              const inSlice = !sheared || isAngleInSlice(mid, shearStartDeg, baselineSpanDeg);
              const fill = sheared
                ? inSlice
                  ? grp.color
                  : "#E4E4E7"
                : grp.color;
              const opacity = sheared && !inSlice ? 0.55 : 0.9;

              return (
                <path
                  key={grp.id}
                  d={arcSectorPath(
                    122,
                    162,
                    grp.start_deg + 0.35,
                    Math.max(grp.start_deg + 0.8, grp.end_deg - 0.35)
                  )}
                  fill={fill}
                  opacity={opacity}
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                  className="cursor-pointer transition-all duration-500"
                  onMouseEnter={() =>
                    setHoveredReadout(
                      `${grp.id} — ${grp.files} files · ${grp.chars.toLocaleString()} chars (${(grp.share * 100).toFixed(1)}% of compiler)`
                    )
                  }
                  onMouseLeave={() => setHoveredReadout(null)}
                />
              );
            })}

            {/* Active mutated file wedge popped outward in disciplined cobalt */}
            <path
              d={arcSectorPath(119, 169, mutStart, mutEnd)}
              fill="#1D4ED8"
              stroke="#09090B"
              strokeWidth="1.25"
              className="cursor-pointer"
              onMouseEnter={() =>
                setHoveredReadout(
                  `Mutated file: ${activeCase.file}:${activeCase.line} (${activeCase.file_angle.chars.toLocaleString()} chars)`
                )
              }
              onMouseLeave={() => setHoveredReadout(null)}
            />
          </g>

          {/* 128K Shear Blade Overlay */}
          {sheared && (
            <motion.g
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, ease: [0.65, 0, 0.35, 1] }}
            >
              <path
                d={arcSectorPath(116, 168, shearStartDeg, shearEndDeg)}
                fill="rgba(185,28,28,0.06)"
                stroke="#B91C1C"
                strokeWidth="2"
                strokeDasharray="5 3"
              />
              {[shearStartDeg, shearEndDeg].map((deg, idx) => {
                const pIn = polar(110, deg);
                const pOut = polar(252, deg);
                return (
                  <motion.line
                    key={idx}
                    x1={pIn.x}
                    y1={pIn.y}
                    x2={pOut.x}
                    y2={pOut.y}
                    stroke="#B91C1C"
                    strokeWidth="2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  />
                );
              })}
            </motion.g>
          )}

          {/* L2: Architectural Hairline Bezier Causal Arcs */}
          <g>
            {causalArcs.map((arc) => {
              const isShearedSnap = sheared && arc.dMissed;
              const strokeColor = isShearedSnap
                ? "#A1A1AA"
                : oracleStamped
                  ? arc.aFullHit
                    ? "#047857"
                    : "#B91C1C"
                  : "#1D4ED8";

              return (
                <g key={`${activeCase.id}-${arc.slug}`}>
                  <motion.path
                    d={arc.path}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isShearedSnap ? 1.35 : 2}
                    strokeDasharray={
                      isShearedSnap ? "4 5" : oracleStamped ? "none" : "6 5"
                    }
                    opacity={isShearedSnap ? 0.55 : 0.92}
                    className={
                      !isShearedSnap && !oracleStamped ? "pc-arc-flow" : ""
                    }
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{
                      duration: 0.55,
                      delay: arc.idx * 0.045,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  />

                  {/* Oracle HIT pulse dot at dialect rim */}
                  {!isShearedSnap && oracleStamped && arc.aFullHit && (
                    <motion.circle
                      cx={arc.targetX}
                      cy={arc.targetY}
                      r="4.5"
                      fill="#047857"
                      initial={{ scale: 0.6, opacity: 0.9 }}
                      animate={{ scale: [1, 1.6, 1], opacity: [0.95, 0.3, 0.95] }}
                      transition={{ duration: 1.8, repeat: Infinity }}
                    />
                  )}

                  {/* Mid-arc dynamic dispatch dot OR crimson shear break // */}
                  {isShearedSnap ? (
                    <g
                      transform={`translate(${arc.midX.toFixed(1)}, ${arc.midY.toFixed(1)})`}
                    >
                      <circle
                        r="8.5"
                        fill="#FEF2F2"
                        stroke="#B91C1C"
                        strokeWidth="1.2"
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#B91C1C"
                        className="font-mono font-bold"
                        style={{ fontSize: "9px" }}
                      >
                        //
                      </text>
                    </g>
                  ) : (
                    <circle
                      cx={arc.midX}
                      cy={arc.midY}
                      r="3.6"
                      fill="#FFFFFF"
                      stroke={strokeColor}
                      strokeWidth="1.8"
                    />
                  )}
                </g>
              );
            })}
          </g>

          {/* L4: Central F1 & Shear Readout Core (r=0..108) */}
          <g>
            <circle
              cx={CX}
              cy={CY}
              r={108}
              fill="#FFFFFF"
              stroke="#E4E4E7"
              strokeWidth="1.25"
            />
            <circle
              cx={CX}
              cy={CY}
              r={gaugeRadius}
              fill="none"
              stroke="#E4E4E7"
              strokeWidth="5.5"
            />
            <motion.circle
              cx={CX}
              cy={CY}
              r={gaugeRadius}
              fill="none"
              stroke={
                sheared
                  ? "#B91C1C"
                  : oracleStamped
                    ? "#047857"
                    : "#1D4ED8"
              }
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={gaugeCirc}
              animate={{ strokeDashoffset: gaugeOffset }}
              transition={{ duration: 0.75, ease: [0.65, 0, 0.35, 1] }}
              transform={`rotate(-90 ${CX} ${CY})`}
            />

            <text
              x={CX}
              y={CY - 44}
              textAnchor="middle"
              fill={sheared ? "#B91C1C" : "#1D4ED8"}
              className="font-mono font-semibold"
              style={{ fontSize: "10.5px", letterSpacing: "0.05em" }}
            >
              {sheared ? `128K GREP (${retainedPct}%)` : "WHOLE 866K · 1 PASS"}
            </text>

            <text
              x={CX}
              y={CY + 3}
              textAnchor="middle"
              fill="#09090B"
              className="font-sans font-bold pc-num"
              style={{ fontSize: "40px", letterSpacing: "-0.03em" }}
            >
              {displayF1.toFixed(1)}%
            </text>

            <text
              x={CX}
              y={CY + 25}
              textAnchor="middle"
              fill="#71717A"
              className="font-mono"
              style={{ fontSize: "10px" }}
            >
              {metricScope === "aggregate" ? "AGGREGATE F1" : `${activeCase.id} CASE F1`}
            </text>

            <text
              x={CX}
              y={CY + 47}
              textAnchor="middle"
              fill={sheared ? "#B91C1C" : "#047857"}
              className="font-mono font-semibold pc-num"
              style={{ fontSize: "10.5px" }}
            >
              {hitRatioText}
            </text>
          </g>
        </svg>
      </div>

      {/* Single-line pinned telemetry readout below astrolabe */}
      <div className="mt-2.5 w-full rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 font-mono text-xs text-[#3F3F46] pc-num flex items-center justify-between gap-2 overflow-hidden">
        <span className="truncate">{hoveredReadout ?? defaultReadout}</span>
        {selectedDialect && (
          <button
            type="button"
            onClick={() => onSelectDialect?.(null)}
            className="shrink-0 font-semibold text-[#1D4ED8] hover:underline"
          >
            Clear filter
          </button>
        )}
      </div>
    </div>
  );
}
