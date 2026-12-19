"use client";

import React, { useMemo, useState } from "react";
import { BenchmarkData } from "@/lib/types";

interface HeroIsometricComposerProps {
  data: BenchmarkData;
}

const FEATURED_CASE_IDS = ["M02", "M04", "M12"] as const;

const GRID_DIALECTS = [
  { slug: "snowflake", label: "Snowflake" },
  { slug: "spark", label: "Spark" },
  { slug: "duckdb", label: "DuckDB" },
  { slug: "postgres", label: "Postgres" },
  { slug: "clickhouse", label: "ClickHouse" },
  { slug: "presto", label: "Presto" },
  { slug: "trino", label: "Trino" },
  { slug: "athena", label: "Athena" },
  { slug: "redshift", label: "Redshift" },
  { slug: "tsql", label: "TSQL" },
  { slug: "mysql", label: "MySQL" },
  { slug: "sqlite", label: "SQLite" },
  { slug: "oracle", label: "Oracle" },
  { slug: "databricks", label: "Databricks" },
  { slug: "doris", label: "Doris" },
  { slug: "exasol", label: "Exasol" },
] as const;

export function HeroIsometricComposer({ data }: HeroIsometricComposerProps) {
  const featuredCases = useMemo(() => {
    return FEATURED_CASE_IDS.map(
      (id) => data.cases.find((c) => c.id === id) ?? data.cases[0]
    );
  }, [data.cases]);

  const [selectedId, setSelectedId] = useState<string>(
    featuredCases[0]?.id ?? "M02"
  );
  const [selectedDialect, setSelectedDialect] = useState<string | null>(null);

  const activeCase = useMemo(
    () =>
      featuredCases.find((c) => c.id === selectedId) ??
      featuredCases[0] ??
      data.cases[0],
    [featuredCases, selectedId, data.cases]
  );

  // Map affected target dialect -> flip count for the active case
  const dialectCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of activeCase.candidates) {
      if (!c.oracle_changed) continue;
      const rawDst = (c.dst ?? "").split(",")[0].trim();
      const rawSrc = (c.src ?? "").split(",")[0].trim();
      const d =
        rawDst && rawDst !== "default"
          ? rawDst
          : rawSrc && rawSrc !== "default"
            ? rawSrc
            : "base";
      map.set(d, (map.get(d) ?? 0) + 1);
    }
    return map;
  }, [activeCase]);

  // Compute grid cell centers in SVG coordinates (viewBox 0 0 680 470)
  // Right 4x4 architectural dialect matrix occupies x: 356..652, y: 66..394
  const cellCoords = useMemo(() => {
    const startX = 364;
    const startY = 74;
    const cellW = 68;
    const cellH = 74;
    const gap = 6;
    return GRID_DIALECTS.map((d, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const x = startX + col * (cellW + gap);
      const y = startY + row * (cellH + gap);
      const hits = dialectCounts.get(d.slug) ?? 0;
      const isAffected = hits > 0;
      return {
        ...d,
        col,
        row,
        x,
        y,
        w: cellW,
        h: cellH,
        cx: x + cellW / 2,
        cy: y + cellH / 2,
        entryX: x,
        entryY: y + cellH / 2,
        hits,
        isAffected,
      };
    });
  }, [dialectCounts, activeCase]);

  const activeHitCells = cellCoords.filter((c) => c.isAffected);
  const aSum = activeCase.arm_a_summary;
  const shortFile = activeCase.file.replace("sqlglot/", "");
  const readoutText = selectedDialect
    ? `${activeCase.id.toLowerCase()} · ${selectedDialect} · ${dialectCounts.get(selectedDialect) ?? 0} oracle flip${(dialectCounts.get(selectedDialect) ?? 0) === 1 ? "" : "s"} · 865,882 tok`
    : `${activeCase.id.toLowerCase()} · ${shortFile}:${activeCase.line} · ${aSum.overall.tp}/${aSum.overall.pos} hits · ${(aSum.overall.f1 * 100).toFixed(1)}% f1`;

  return (
    <div className="relative rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] p-4 sm:p-5 shadow-subtle">
      {/* Top Technical Corner Captions */}
      <div className="mb-3 flex items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#676767]">
        <span>FIG 01 · MENTAL EXECUTION MATRIX</span>
        <span className="hidden sm:inline text-[#1A1A1A]">
          SQLGLOT 866K · 186 FILES
        </span>
      </div>

      {/* Case Switcher Pills */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {featuredCases.map((c) => {
          const active = c.id === activeCase.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedId(c.id);
                setSelectedDialect(null);
              }}
              className={`rounded-[8px] border px-2.5 py-1 font-mono text-[11px] transition-colors pc-num ${
                active
                  ? "border-[#FA4616] bg-[#FFF4F1] font-semibold text-[#E42B0C]"
                  : "border-[#E5E5E5] bg-[#FAFAFA] text-[#4A5565] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
              }`}
            >
              {c.id} · {c.file.split("/").pop()}:{c.line}
            </button>
          );
        })}
      </div>

      {/* Bespoke Interactive Isometric SVG Composition */}
      <div className="relative overflow-hidden rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA]">
        <svg
          viewBox="0 0 680 440"
          className="block h-auto w-full select-none"
          role="img"
          aria-label={`Isometric compiler panel connecting ${activeCase.id} diff to affected SQL dialect grid`}
        >
          <defs>
            <pattern
              id="heroIsoMicroGrid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#EAEAEA"
                strokeWidth="0.75"
              />
            </pattern>
            <linearGradient id="slabTopGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#262626" />
              <stop offset="100%" stopColor="#141414" />
            </linearGradient>
            <linearGradient id="slabFrontGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#121212" />
              <stop offset="100%" stopColor="#080808" />
            </linearGradient>
          </defs>

          {/* Subtle drafting grid */}
          <rect width="680" height="440" fill="url(#heroIsoMicroGrid)" />

          {/* ==============================================================
              CENTER OPTICAL THREADS (Inactive grey hairlines + Active #FA4616 sweeping rays)
             ============================================================== */}
          <g aria-hidden="true">
            {/* Passive bus lines from compiler slab to grid edge */}
            {[110, 190, 270, 350].map((y, idx) => (
              <path
                key={`bus-${idx}`}
                d={`M 278 ${195 + idx * 14} C 314 ${195 + idx * 14}, 322 ${y}, 354 ${y}`}
                fill="none"
                stroke="#D4D4D4"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {/* Animated #FA4616 active optical signal threads to affected dialect cells */}
            {activeHitCells.map((cell, idx) => {
              const startX = 278;
              const startY = 178 + (idx % 5) * 18;
              const cp1x = 318;
              const cp1y = startY;
              const cp2x = 326;
              const cp2y = cell.cy;
              const pathD = `M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${cell.entryX} ${cell.entryY}`;
              const isHighlighted =
                selectedDialect === null || selectedDialect === cell.slug;

              return (
                <g key={`ray-${activeCase.id}-${cell.slug}`}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#FA4616"
                    strokeWidth={isHighlighted ? 2 : 1.1}
                    strokeOpacity={isHighlighted ? 0.35 : 0.14}
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#FA4616"
                    strokeWidth={isHighlighted ? 2 : 1.2}
                    strokeDasharray="6 6"
                    strokeOpacity={isHighlighted ? 1 : 0.25}
                    className="pc-arc-flow"
                    vectorEffect="non-scaling-stroke"
                  />
                  <circle
                    cx={startX}
                    cy={startY}
                    r="3.2"
                    fill="#FA4616"
                  />
                  <circle
                    cx={cell.entryX}
                    cy={cell.entryY}
                    r="3.2"
                    fill="#FA4616"
                  />
                </g>
              );
            })}
          </g>

          {/* ==============================================================
              LEFT: ISOMETRIC DARK #0A0A0A PRECOG COMPILER MONOLITH SLAB
             ============================================================== */}
          <g>
            {/* Isometric shadow footprint */}
            <polygon
              points="36,368 274,368 294,352 56,352"
              fill="#000000"
              opacity="0.1"
            />

            {/* Top isometric bevel plane */}
            <polygon
              points="30,86 54,64 294,64 270,86"
              fill="url(#slabTopGrad)"
              stroke="#2E2E2E"
              strokeWidth="1"
            />

            {/* Right isometric side plane */}
            <polygon
              points="270,86 294,64 294,334 270,356"
              fill="#181818"
              stroke="#2E2E2E"
              strokeWidth="1"
            />

            {/* Side wafer stack grooves (6 compiler layers) */}
            {[112, 152, 192, 232, 272, 312].map((y, idx) => (
              <line
                key={`groove-${idx}`}
                x1="270"
                y1={y}
                x2="294"
                y2={y - 22}
                stroke={idx === 3 ? "#FA4616" : "#303030"}
                strokeWidth={idx === 3 ? "1.6" : "1"}
              />
            ))}

            {/* Front slab face (#0A0A0A) */}
            <rect
              x="30"
              y="86"
              width="240"
              height="270"
              rx="4"
              fill="url(#slabFrontGrad)"
              stroke="#262626"
              strokeWidth="1"
            />

            {/* Top hairline bar inside slab */}
            <rect x="44" y="102" width="6" height="6" rx="1" fill="#FA4616" />
            <text
              x="58"
              y="108"
              fill="#E5E5E5"
              className="font-mono"
              style={{ fontSize: "9.5px", letterSpacing: "0.08em" }}
            >
              PRECOG · SAVANT 1.4
            </text>
            <text
              x="256"
              y="108"
              textAnchor="end"
              fill="#FA4616"
              className="font-mono font-semibold"
              style={{ fontSize: "9.5px" }}
            >
              866K TOK
            </text>

            <line
              x1="44"
              y1="120"
              x2="256"
              y2="120"
              stroke="#262626"
              strokeWidth="1"
            />

            {/* Active file + line header */}
            <text
              x="44"
              y="138"
              fill="#99A1AF"
              className="font-mono"
              style={{ fontSize: "9px" }}
            >
              {shortFile.length > 28
                ? "…" + shortFile.slice(-27)
                : shortFile}
              :{activeCase.line}
            </text>

            {/* 1-Line Diff Well inside dark slab */}
            <rect
              x="44"
              y="148"
              width="212"
              height="52"
              rx="4"
              fill="#171717"
              stroke="#2E2E2E"
              strokeWidth="1"
            />
            <text
              x="52"
              y="168"
              fill="#F87171"
              className="font-mono"
              style={{ fontSize: "9.5px" }}
            >
              - {activeCase.diff_removed.trim().slice(0, 26)}
            </text>
            <text
              x="52"
              y="188"
              fill="#34D399"
              className="font-mono"
              style={{ fontSize: "9.5px" }}
            >
              + {activeCase.diff_added.trim().slice(0, 26)}
            </text>

            {/* 6-Layer Compiler Refraction Bar */}
            <text
              x="44"
              y="222"
              fill="#8A8A8A"
              className="font-mono"
              style={{ fontSize: "8.5px", letterSpacing: "0.08em" }}
            >
              6-LAYER REFRACTION · 1 PASS
            </text>
            {["LEX", "PAR", "AST", "OPT", "GEN", "31D"].map((lbl, idx) => (
              <g key={lbl} transform={`translate(${44 + idx * 36}, 230)`}>
                <rect
                  width="32"
                  height="22"
                  rx="3"
                  fill={idx === 3 || idx === 5 ? "#2B140E" : "#161616"}
                  stroke={idx === 3 || idx === 5 ? "#FA4616" : "#2E2E2E"}
                  strokeWidth="1"
                />
                <text
                  x="16"
                  y="14.5"
                  textAnchor="middle"
                  fill={idx === 3 || idx === 5 ? "#FF8460" : "#A3A3A3"}
                  className="font-mono font-semibold"
                  style={{ fontSize: "8px" }}
                >
                  {lbl}
                </text>
              </g>
            ))}

            {/* Bottom Live Metric Readout Strip inside Slab */}
            <line
              x1="44"
              y1="270"
              x2="256"
              y2="270"
              stroke="#262626"
              strokeWidth="1"
            />
            <text
              x="44"
              y="292"
              fill="#8A8A8A"
              className="font-mono"
              style={{ fontSize: "8.5px", letterSpacing: "0.06em" }}
            >
              BENCHMARK F1
            </text>
            <text
              x="44"
              y="324"
              fill="#FFFFFF"
              className="font-display font-semibold pc-num"
              style={{ fontSize: "28px", letterSpacing: "-0.02em" }}
            >
              {(data.arms.A.overall.f1 * 100).toFixed(1)}%
            </text>
            <text
              x="162"
              y="292"
              fill="#8A8A8A"
              className="font-mono"
              style={{ fontSize: "8.5px", letterSpacing: "0.06em" }}
            >
              CASE HITS
            </text>
            <text
              x="162"
              y="324"
              fill="#FA4616"
              className="font-display font-semibold pc-num"
              style={{ fontSize: "26px", letterSpacing: "-0.02em" }}
            >
              {aSum.overall.tp}/{aSum.overall.pos}
            </text>
            <text
              x="44"
              y="344"
              fill="#71717A"
              className="font-mono"
              style={{ fontSize: "8.5px" }}
            >
              0 TESTS EXECUTED · 18,069 ORACLE
            </text>
          </g>

          {/* ==============================================================
              RIGHT: RIGID 4×4 ARCHITECTURAL MONOCHROME SQL DIALECT GRID
              Framed in 1.5px #FA4616 outer border (8px radius)
             ============================================================== */}
          <g>
            <rect
              x="354"
              y="62"
              width="308"
              height="338"
              rx="8"
              fill="#FFFFFF"
              stroke="#FA4616"
              strokeWidth="1.5"
            />

            {cellCoords.map((cell) => {
              const isSelected = selectedDialect === cell.slug;
              const borderStroke = isSelected
                ? "#000000"
                : cell.isAffected
                  ? "#FA4616"
                  : "#E5E5E5";
              const bgFill = cell.isAffected ? "#FFF4F1" : "#FFFFFF";

              return (
                <g
                  key={cell.slug}
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedDialect(
                      selectedDialect === cell.slug ? null : cell.slug
                    )
                  }
                >
                  <rect
                    x={cell.x}
                    y={cell.y}
                    width={cell.w}
                    height={cell.h}
                    rx="6"
                    fill={bgFill}
                    stroke={borderStroke}
                    strokeWidth={cell.isAffected || isSelected ? 1.4 : 1}
                  />

                  {/* Minimal geometric dialect node glyph */}
                  <rect
                    x={cell.x + 8}
                    y={cell.y + 8}
                    width="6"
                    height="6"
                    rx="1.5"
                    fill={cell.isAffected ? "#FA4616" : "#D4D4D4"}
                  />

                  {/* Hit count badge if affected */}
                  {cell.hits > 0 && (
                    <g>
                      <rect
                        x={cell.x + cell.w - 24}
                        y={cell.y + 6}
                        width="18"
                        height="13"
                        rx="3"
                        fill="#FA4616"
                      />
                      <text
                        x={cell.x + cell.w - 15}
                        y={cell.y + 15}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        className="font-mono font-bold"
                        style={{ fontSize: "8px" }}
                      >
                        +{cell.hits}
                      </text>
                    </g>
                  )}

                  {/* Dialect wordmark */}
                  <text
                    x={cell.cx}
                    y={cell.y + 44}
                    textAnchor="middle"
                    fill={cell.isAffected ? "#101828" : "#4A5565"}
                    className="font-display font-semibold"
                    style={{ fontSize: "9.5px" }}
                  >
                    {cell.label}
                  </text>

                  {/* Sub-status */}
                  <text
                    x={cell.cx}
                    y={cell.y + 60}
                    textAnchor="middle"
                    fill={cell.isAffected ? "#E42B0C" : "#99A1AF"}
                    className="font-mono"
                    style={{ fontSize: "7.5px", letterSpacing: "0.04em" }}
                  >
                    {cell.isAffected ? "FLIPPED" : "SAFE"}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Bottom Technical Captions & Live Readout */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#676767] pc-num">
        <span>CLICK ANY CASE OR DIALECT NODE</span>
        <span className="font-semibold text-[#1A1A1A]">{readoutText}</span>
      </div>
    </div>
  );
}
