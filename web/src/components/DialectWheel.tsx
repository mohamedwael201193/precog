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
        {/* Subtle ambient radial astrolabe glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-6 rounded-full transition-all duration-700"
          style={{
            background: sheared
              ? "radial-gradient(circle, rgba(239,68,68,0.14) 0%, rgba(11,16,27,0) 68%)"
              : oracleStamped
                ? "radial-gradient(circle, rgba(16,185,129,0.14) 0%, rgba(11,16,27,0) 68%)"
                : "radial-gradient(circle, rgba(59,130,246,0.16) 0%, rgba(11,16,27,0) 68%)",
          }}
        />

        <svg
          viewBox="0 0 680 680"
          className="relative z-10 w-full h-full select-none"
          role="img"
          aria-label={`Precision Compiler Astrolabe showing 31 SQL dialects and 186 sqlglot files for ${activeCase.id}`}
        >
          <defs>
            <filter id="pcGlowCobalt" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="pcGlowEmerald" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="pcGlowLaser" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* L0: Precision Astrolabe Drafting Reticle (r=328) */}
          <g aria-hidden="true">
            <circle
              cx={CX}
              cy={CY}
              r={328}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="0.75"
            />
            <circle
              cx={CX}
              cy={CY}
              r={312}
              fill="none"
              stroke="rgba(96,165,250,0.08)"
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
                  stroke={
                    isMajor ? "rgba(148,163,184,0.4)" : "rgba(255,255,255,0.1)"
                  }
                  strokeWidth={isMajor ? "1.1" : "0.75"}
                />
              );
            })}
          </g>

          {/* L2 Background Obsidian Chamber */}
          <circle
            cx={CX}
            cy={CY}
            r={255}
            fill="#070B14"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="0.9"
          />
          {/* Orbital guide rings inside chamber */}
          <circle
            cx={CX}
            cy={CY}
            r={208}
            fill="none"
            stroke="rgba(255,255,255,0.045)"
            strokeWidth="0.75"
            strokeDasharray="3 5"
          />

          {/* L1: 31 SQL Dialect Sector Ring (r=256..304) */}
          <g>
            {dialectSectors.map((sector) => {
              const isTargeted = sector.status !== null;
              const isSelected = selectedDialect === sector.slug;

              let fill = "#0B101B";
              let stroke = "rgba(255,255,255,0.09)";
              let textColor = "#64748B";

              if (isTargeted && sector.status) {
                if (sheared && sector.status.dHits < sector.status.flips) {
                  fill = "rgba(239,68,68,0.10)";
                  stroke = "rgba(239,68,68,0.45)";
                  textColor = "#FCA5A5";
                } else if (oracleStamped) {
                  if (sector.status.aHits === sector.status.flips) {
                    fill = "rgba(16,185,129,0.18)";
                    stroke = "#10B981";
                    textColor = "#6EE7B7";
                  } else {
                    fill = "rgba(239,68,68,0.18)";
                    stroke = "#EF4444";
                    textColor = "#FCA5A5";
                  }
                } else {
                  fill = "rgba(59,130,246,0.18)";
                  stroke = "#3B82F6";
                  textColor = "#93C5FD";
                }
              }

              if (isSelected) {
                stroke = "#FFFFFF";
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
                    strokeWidth={isTargeted || isSelected ? 1.5 : 0.8}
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
                  : "#1E293B"
                : grp.color;
              const opacity = sheared && !inSlice ? 0.28 : 0.88;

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
                  stroke="#070B14"
                  strokeWidth="1.35"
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

            {/* Active mutated file wedge popped outward in glowing electric cobalt */}
            <path
              d={arcSectorPath(119, 169, mutStart, mutEnd)}
              fill="#3B82F6"
              stroke="#DBEAFE"
              strokeWidth="1.5"
              filter="url(#pcGlowCobalt)"
              className="cursor-pointer"
              onMouseEnter={() =>
                setHoveredReadout(
                  `Mutated file: ${activeCase.file}:${activeCase.line} (${activeCase.file_angle.chars.toLocaleString()} chars)`
                )
              }
              onMouseLeave={() => setHoveredReadout(null)}
            />
          </g>

          {/* 128K Shear Blade Overlay with Vermilion Laser Cut Lines */}
          {sheared && (
            <motion.g
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, ease: [0.65, 0, 0.35, 1] }}
            >
              <path
                d={arcSectorPath(116, 168, shearStartDeg, shearEndDeg)}
                fill="rgba(239,68,68,0.06)"
                stroke="#EF4444"
                strokeWidth="2.2"
                strokeDasharray="5 3"
                filter="url(#pcGlowLaser)"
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
                    stroke="#EF4444"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    filter="url(#pcGlowLaser)"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  />
                );
              })}
            </motion.g>
          )}

          {/* L2: Glowing Taut Bezier Causal Arcs */}
          <g>
            {causalArcs.map((arc) => {
              const isShearedSnap = sheared && arc.dMissed;
              const strokeColor = isShearedSnap
                ? "#475569"
                : oracleStamped
                  ? arc.aFullHit
                    ? "#10B981"
                    : "#EF4444"
                  : "#3B82F6";

              const filterUrl = isShearedSnap
                ? undefined
                : oracleStamped
                  ? arc.aFullHit
                    ? "url(#pcGlowEmerald)"
                    : "url(#pcGlowLaser)"
                  : "url(#pcGlowCobalt)";

              return (
                <g key={`${activeCase.id}-${arc.slug}`}>
                  <motion.path
                    d={arc.path}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isShearedSnap ? 1.4 : 2.25}
                    strokeDasharray={
                      isShearedSnap ? "4 5" : oracleStamped ? "none" : "6 5"
                    }
                    opacity={isShearedSnap ? 0.35 : 0.95}
                    filter={filterUrl}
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
                      r="5"
                      fill="#10B981"
                      initial={{ scale: 0.5, opacity: 0.9 }}
                      animate={{ scale: [1, 1.8, 1], opacity: [0.9, 0.25, 0.9] }}
                      transition={{ duration: 1.8, repeat: Infinity }}
                    />
                  )}

                  {/* Mid-arc dynamic dispatch dot OR vermilion shear break // */}
                  {isShearedSnap ? (
                    <g
                      transform={`translate(${arc.midX.toFixed(1)}, ${arc.midY.toFixed(1)})`}
                    >
                      <circle
                        r="8.5"
                        fill="#1F0A0C"
                        stroke="#EF4444"
                        strokeWidth="1.2"
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#F87171"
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
                      fill="#05070B"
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
              fill="#0B101B"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="1.25"
            />
            <circle
              cx={CX}
              cy={CY}
              r={gaugeRadius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="5.5"
            />
            <motion.circle
              cx={CX}
              cy={CY}
              r={gaugeRadius}
              fill="none"
              stroke={
                sheared
                  ? "#EF4444"
                  : oracleStamped
                    ? "#10B981"
                    : "#3B82F6"
              }
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={gaugeCirc}
              animate={{ strokeDashoffset: gaugeOffset }}
              transition={{ duration: 0.75, ease: [0.65, 0, 0.35, 1] }}
              transform={`rotate(-90 ${CX} ${CY})`}
              filter={
                sheared
                  ? "url(#pcGlowLaser)"
                  : oracleStamped
                    ? "url(#pcGlowEmerald)"
                    : "url(#pcGlowCobalt)"
              }
            />

            <text
              x={CX}
              y={CY - 44}
              textAnchor="middle"
              fill={sheared ? "#F87171" : "#60A5FA"}
              className="font-mono font-semibold"
              style={{ fontSize: "10.5px", letterSpacing: "0.05em" }}
            >
              {sheared ? `128K GREP (${retainedPct}%)` : "WHOLE 866K · 1 PASS"}
            </text>

            <text
              x={CX}
              y={CY + 3}
              textAnchor="middle"
              fill="#F8FAFC"
              className="font-sans font-bold pc-num"
              style={{ fontSize: "40px", letterSpacing: "-0.03em" }}
            >
              {displayF1.toFixed(1)}%
            </text>

            <text
              x={CX}
              y={CY + 25}
              textAnchor="middle"
              fill="#94A3B8"
              className="font-mono"
              style={{ fontSize: "10px" }}
            >
              {metricScope === "aggregate" ? "AGGREGATE F1" : `${activeCase.id} CASE F1`}
            </text>

            <text
              x={CX}
              y={CY + 47}
              textAnchor="middle"
              fill={sheared ? "#F87171" : "#34D399"}
              className="font-mono font-semibold pc-num"
              style={{ fontSize: "10.5px" }}
            >
              {hitRatioText}
            </text>
          </g>
        </svg>
      </div>

      {/* Single-line pinned telemetry readout below astrolabe */}
      <div className="mt-2.5 w-full rounded-xl border border-white/10 bg-[#05070B]/90 px-3.5 py-2.5 font-mono text-xs text-[#CBD5E1] pc-num flex items-center justify-between gap-2 overflow-hidden">
        <span className="truncate">{hoveredReadout ?? defaultReadout}</span>
        {selectedDialect && (
          <button
            type="button"
            onClick={() => onSelectDialect?.(null)}
            className="shrink-0 text-[#60A5FA] hover:underline"
          >
            Clear filter
          </button>
        )}
      </div>
    </div>
  );
}
