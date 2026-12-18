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
  const baselineSpanDeg = data.ribbon.baseline_share * 360; // ~53.2 deg

  // Center the 128K slice around the mutated file's mid_deg
  const mutMidDeg = activeCase.file_angle.mid_deg;
  const shearStartDeg = normalizeDeg(mutMidDeg - baselineSpanDeg / 2);
  const shearEndDeg = shearStartDeg + baselineSpanDeg;

  // Map dialect -> verdict summary for activeCase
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

  // Compute sectors for the 31 dialects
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

  // Compute causal arcs from mutated file wedge -> affected dialect sectors
  const causalArcs = useMemo(() => {
    const origin = polar(164, mutMidDeg);
    return dialectSectors
      .filter((s) => s.status !== null)
      .map((s, idx) => {
        const target = polar(254, s.midDeg);
        // Control point pulled gently toward an intermediate orbital radius
        const midAngleDiff = ((s.midDeg - mutMidDeg + 540) % 360) - 180;
        const ctrlDeg = normalizeDeg(mutMidDeg + midAngleDiff * 0.45);
        const ctrl = polar(204, ctrlDeg);

        const status = s.status!;
        const aFullHit = status.aHits === status.flips;
        const dMissed = status.dHits < status.flips;

        // Midpoint along quadratic bezier for dispatch dot or shear break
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
          status,
          aFullHit,
          dMissed,
        };
      });
  }, [dialectSectors, mutMidDeg]);

  // Central dial metrics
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

  // Active mutated file wedge (minimum 3.5 deg for crisp visibility)
  const mutStart = activeCase.file_angle.start_deg;
  const mutEnd = Math.max(activeCase.file_angle.end_deg, mutStart + 3.5);

  const defaultReadout = sheared
    ? `128K Grep slices 85.2% of sqlglot — ${activeCase.arm_d_summary.overall.fn} of ${activeCase.arm_d_summary.overall.pos} flips lost (NO LEXICAL PATH)`
    : `${activeCase.file}:${activeCase.line} (${activeCase.symbol || activeCase.mutation_kind}) → ${causalArcs.length} affected SQL dialects via dynamic dispatch`;

  return (
    <div className="flex flex-col items-center w-full">
      <div
        className={`relative w-full ${
          compact ? "max-w-[440px]" : "max-w-[540px]"
        } aspect-square`}
      >
        <svg
          viewBox="0 0 680 680"
          className="w-full h-full select-none"
          role="img"
          aria-label={`Compiler Dialect Wheel showing 31 SQL dialects and 186 sqlglot files for ${activeCase.id}`}
        >
          {/* L0: Drafting Reticle (r=328) */}
          <g aria-hidden="true">
            <circle
              cx={CX}
              cy={CY}
              r={328}
              fill="none"
              stroke="var(--pc-line)"
              strokeWidth="0.75"
            />
            {Array.from({ length: 72 }).map((_, i) => {
              const deg = i * 5;
              const isMajor = deg % 30 === 0;
              const p1 = polar(isMajor ? 320 : 324, deg);
              const p2 = polar(328, deg);
              return (
                <line
                  key={deg}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isMajor ? "var(--pc-line-strong)" : "var(--pc-line)"}
                  strokeWidth={isMajor ? "1.1" : "0.75"}
                />
              );
            })}
          </g>

          {/* L2 Background Chamber */}
          <circle
            cx={CX}
            cy={CY}
            r={255}
            fill="var(--pc-surface)"
            stroke="var(--pc-line)"
            strokeWidth="0.75"
          />

          {/* L1: 31 SQL Dialect Sector Ring (r=256..304) */}
          <g>
            {dialectSectors.map((sector) => {
              const isTargeted = sector.status !== null;
              const isSelected = selectedDialect === sector.slug;

              let fill = "#FFFFFF";
              let stroke = "#E2E8F0";
              let textColor = "#475569";

              if (isTargeted && sector.status) {
                if (sheared && sector.status.dHits < sector.status.flips) {
                  fill = "#F1F5F9";
                  stroke = "#94A3B8";
                  textColor = "#64748B";
                } else if (oracleStamped) {
                  if (sector.status.aHits === sector.status.flips) {
                    fill = "#ECFDF5";
                    stroke = "#059669";
                    textColor = "#047857";
                  } else {
                    fill = "#FEF2F2";
                    stroke = "#DC2626";
                    textColor = "#B91C1C";
                  }
                } else {
                  fill = "#EFF6FF";
                  stroke = "#2563EB";
                  textColor = "#1D4ED8";
                }
              }

              if (isSelected) {
                stroke = "#0F172A";
              }

              const labelPos = polar(280, sector.midDeg);
              const rot =
                sector.midDeg > 180
                  ? sector.midDeg - 270
                  : sector.midDeg - 90;

              return (
                <g
                  key={sector.slug}
                  className="cursor-pointer transition-opacity"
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
                    strokeWidth={isTargeted || isSelected ? 1.4 : 0.85}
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
                      fontWeight: isTargeted ? 600 : 400,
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
                  : "#E2E8F0"
                : grp.color;
              const opacity = sheared && !inSlice ? 0.42 : 0.92;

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
                  strokeWidth="1.25"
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

            {/* Active mutated file wedge popped outward +5px in cobalt */}
            <path
              d={arcSectorPath(120, 168, mutStart, mutEnd)}
              fill="#2563EB"
              stroke="#FFFFFF"
              strokeWidth="1.75"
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
              {/* Vermilion highlighted 53.2 deg 128K boundary arc */}
              <path
                d={arcSectorPath(118, 166, shearStartDeg, shearEndDeg)}
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.2"
                strokeDasharray="4 3"
              />
              {/* Radial shear blades at slice edges */}
              {[shearStartDeg, shearEndDeg].map((deg, idx) => {
                const pIn = polar(114, deg);
                const pOut = polar(176, deg);
                return (
                  <line
                    key={idx}
                    x1={pIn.x}
                    y1={pIn.y}
                    x2={pOut.x}
                    y2={pOut.y}
                    stroke="#DC2626"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                );
              })}
            </motion.g>
          )}

          {/* L2: Taut Bezier Causal Arcs */}
          <g>
            {causalArcs.map((arc) => {
              const isShearedSnap = sheared && arc.dMissed;
              const strokeColor = isShearedSnap
                ? "#94A3B8"
                : oracleStamped
                  ? arc.aFullHit
                    ? "#059669"
                    : "#DC2626"
                  : "#2563EB";

              return (
                <g key={`${activeCase.id}-${arc.slug}`}>
                  <motion.path
                    d={arc.path}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isShearedSnap ? 1.5 : 2.1}
                    strokeDasharray={
                      isShearedSnap ? "4 5" : oracleStamped ? "none" : "6 5"
                    }
                    opacity={isShearedSnap ? 0.38 : 0.9}
                    className={
                      !isShearedSnap && !oracleStamped ? "pc-arc-flow" : ""
                    }
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{
                      duration: 0.5,
                      delay: arc.idx * 0.045,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  />

                  {/* Mid-arc dynamic dispatch dot OR vermilion shear break // */}
                  {isShearedSnap ? (
                    <g
                      transform={`translate(${arc.midX.toFixed(1)}, ${arc.midY.toFixed(1)})`}
                    >
                      <circle r="8" fill="#FEF2F2" stroke="#FECACA" strokeWidth="1" />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#DC2626"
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
                      r="3.8"
                      fill="#FFFFFF"
                      stroke={strokeColor}
                      strokeWidth="1.75"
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
              stroke="var(--pc-line)"
              strokeWidth="1.25"
            />
            {/* Gauge Track */}
            <circle
              cx={CX}
              cy={CY}
              r={gaugeRadius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth="5"
            />
            {/* Gauge Progress */}
            <motion.circle
              cx={CX}
              cy={CY}
              r={gaugeRadius}
              fill="none"
              stroke={
                sheared
                  ? "#DC2626"
                  : oracleStamped
                    ? "#059669"
                    : "#2563EB"
              }
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={gaugeCirc}
              animate={{ strokeDashoffset: gaugeOffset }}
              transition={{ duration: 0.75, ease: [0.65, 0, 0.35, 1] }}
              transform={`rotate(-90 ${CX} ${CY})`}
            />

            {/* Mode label */}
            <text
              x={CX}
              y={CY - 44}
              textAnchor="middle"
              fill={sheared ? "#B91C1C" : "#1D4ED8"}
              className="font-mono font-semibold"
              style={{ fontSize: "10.5px", letterSpacing: "0.04em" }}
            >
              {sheared ? "128K GREP (14.8%)" : "WHOLE 866K · 1 PASS"}
            </text>

            {/* Big Tabular F1 Readout */}
            <text
              x={CX}
              y={CY + 2}
              textAnchor="middle"
              fill="#0F172A"
              className="font-sans font-bold pc-num"
              style={{ fontSize: "40px", letterSpacing: "-0.03em" }}
            >
              {displayF1.toFixed(1)}%
            </text>

            <text
              x={CX}
              y={CY + 24}
              textAnchor="middle"
              fill="#475569"
              className="font-mono"
              style={{ fontSize: "10px" }}
            >
              {metricScope === "aggregate" ? "AGGREGATE F1" : `${activeCase.id} CASE F1`}
            </text>

            {/* Case & Hit Summary */}
            <text
              x={CX}
              y={CY + 46}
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

      {/* Single-line pinned readout below wheel */}
      <div className="mt-2 w-full rounded-lg border border-[var(--pc-line)] bg-[var(--pc-sunken)] px-3 py-2 font-mono text-xs text-[var(--pc-ink-secondary)] pc-num flex items-center justify-between gap-2 overflow-hidden">
        <span className="truncate">{hoveredReadout ?? defaultReadout}</span>
        {selectedDialect && (
          <button
            type="button"
            onClick={() => onSelectDialect?.(null)}
            className="shrink-0 text-[var(--pc-cobalt-ink)] hover:underline"
          >
            Clear filter
          </button>
        )}
      </div>
    </div>
  );
}
