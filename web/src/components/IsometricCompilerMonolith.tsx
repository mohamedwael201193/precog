"use client";

import React, { useRef } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
} from "framer-motion";
import { fmtNum } from "@/lib/benchmark";

const WAFERS = [
  {
    id: "01",
    label: "Tokenizer",
    tokens: "49K",
    files: 19,
    color: "#1D4ED8",
    lightFill: "#EFF6FF",
    desc: "Lexer, token tables, schema core",
  },
  {
    id: "02",
    label: "Parser",
    tokens: "261K",
    files: 8,
    color: "#1E40AF",
    lightFill: "#DBEAFE",
    desc: "Recursive descent + 35 dialect parsers",
  },
  {
    id: "03",
    label: "Expressions / AST",
    tokens: "92K",
    files: 1,
    color: "#2563EB",
    lightFill: "#BFDBFE",
    desc: "Typed expression node hierarchy",
  },
  {
    id: "04",
    label: "Optimizer",
    tokens: "98K",
    files: 16,
    color: "#3B82F6",
    lightFill: "#93C5FD",
    desc: "Simplify, qualify, pushdown, transforms",
  },
  {
    id: "05",
    label: "Generator",
    tokens: "176K",
    files: 32,
    color: "#60A5FA",
    lightFill: "#BFDBFE",
    desc: "Dynamic dispatch SQL emitters",
  },
  {
    id: "06",
    label: "31 Dialects",
    tokens: "190K",
    files: 110,
    color: "#93C5FD",
    lightFill: "#DBEAFE",
    desc: "Dialect subclasses + type annotations",
  },
] as const;

const TOTAL_TOKENS = 865882;

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;

function isoProject(
  x: number,
  y: number,
  z: number,
  ox: number,
  oy: number
): [number, number] {
  return [
    ox + (x - y) * COS30,
    oy + (x + y) * SIN30 - z,
  ];
}

function isoPlate(
  w: number,
  d: number,
  h: number,
  z: number,
  ox: number,
  oy: number
) {
  const hw = w / 2;
  const hd = d / 2;

  const t0 = isoProject(-hw, -hd, z + h, ox, oy);
  const t1 = isoProject(hw, -hd, z + h, ox, oy);
  const t2 = isoProject(hw, hd, z + h, ox, oy);
  const t3 = isoProject(-hw, hd, z + h, ox, oy);
  const top = `M${t0[0]},${t0[1]} L${t1[0]},${t1[1]} L${t2[0]},${t2[1]} L${t3[0]},${t3[1]}Z`;

  const f0 = isoProject(-hw, hd, z, ox, oy);
  const f1 = isoProject(hw, hd, z, ox, oy);
  const f2 = isoProject(hw, hd, z + h, ox, oy);
  const f3 = isoProject(-hw, hd, z + h, ox, oy);
  const front = `M${f0[0]},${f0[1]} L${f1[0]},${f1[1]} L${f2[0]},${f2[1]} L${f3[0]},${f3[1]}Z`;

  const s0 = isoProject(hw, -hd, z, ox, oy);
  const s1 = isoProject(hw, hd, z, ox, oy);
  const s2 = isoProject(hw, hd, z + h, ox, oy);
  const s3 = isoProject(hw, -hd, z + h, ox, oy);
  const side = `M${s0[0]},${s0[1]} L${s1[0]},${s1[1]} L${s2[0]},${s2[1]} L${s3[0]},${s3[1]}Z`;

  return { top, front, side };
}

/* Each wafer needs its own component to safely call useTransform */
function WaferLayer({
  wafer,
  index,
  explosion,
  ox,
  oy,
}: {
  wafer: (typeof WAFERS)[number];
  index: number;
  explosion: ReturnType<typeof useSpring>;
  ox: number;
  oy: number;
}) {
  const [hovering, setHovering] = React.useState(false);

  const waferW = 90;
  const waferD = 60;
  const waferH = 8;
  const baseStackZ = 20;

  const explosionOffset = index * 32;
  const y = useTransform(explosion, [0, 1], [0, -explosionOffset]);
  const traceOpacity = useTransform(explosion, [0, 0.3, 1], [0, 0.3, 0.6]);

  const z = baseStackZ + index * (waferH + 2);
  const plate = isoPlate(waferW, waferD, waferH, z, ox, oy);
  const center = isoProject(0, 0, z + waferH, ox, oy);
  const anchorPt = isoProject(waferW / 2, 0, z + waferH / 2, ox, oy);
  const leaderEndX = index % 2 === 0 ? ox + 150 : ox - 170;
  const leaderEndY = anchorPt[1] - 4;

  const labelText = `${wafer.files} files`;
  const valueText = wafer.tokens;
  const labelWidth = Math.max(labelText.length, valueText.length) * 5.5 + 16;

  return (
    <>
      {/* Trace line to previous wafer */}
      {index > 0 && (
        <motion.line
          x1={ox}
          x2={ox}
          y1={oy - z - waferH}
          y2={oy - (baseStackZ + (index - 1) * (waferH + 2))}
          stroke="#1D4ED8"
          strokeWidth={0.6}
          strokeDasharray="3 2"
          style={{ opacity: traceOpacity, y }}
        />
      )}

      <motion.g
        style={{ y }}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        className="cursor-pointer"
      >
        {/* Front face */}
        <path
          d={plate.front}
          fill={hovering ? wafer.color : wafer.lightFill}
          fillOpacity={hovering ? 0.3 : 0.6}
          stroke={wafer.color}
          strokeWidth={hovering ? 1.2 : 0.8}
          strokeOpacity={hovering ? 1 : 0.5}
        />
        {/* Side face */}
        <path
          d={plate.side}
          fill={hovering ? wafer.color : wafer.lightFill}
          fillOpacity={hovering ? 0.25 : 0.4}
          stroke={wafer.color}
          strokeWidth={hovering ? 1.2 : 0.8}
          strokeOpacity={hovering ? 1 : 0.4}
        />
        {/* Top face */}
        <path
          d={plate.top}
          fill={hovering ? wafer.color : wafer.lightFill}
          fillOpacity={hovering ? 0.2 : 0.8}
          stroke={wafer.color}
          strokeWidth={hovering ? 1.5 : 1}
          strokeOpacity={hovering ? 1 : 0.6}
        />
        {/* Label on top face */}
        <text
          x={center[0]}
          y={center[1] + 3}
          textAnchor="middle"
          fontSize={8}
          fontWeight={700}
          fontFamily="monospace"
          fill={hovering ? wafer.color : "#71717A"}
        >
          {wafer.label}
        </text>

        {/* Leader annotation */}
        <g opacity={hovering ? 1 : 0.4}>
          <line
            x1={anchorPt[0]}
            y1={anchorPt[1]}
            x2={leaderEndX}
            y2={leaderEndY}
            stroke={hovering ? "#1D4ED8" : "#A1A1AA"}
            strokeWidth={0.8}
          />
          <circle
            cx={anchorPt[0]}
            cy={anchorPt[1]}
            r={2.5}
            fill={hovering ? "#1D4ED8" : "#D4D4D8"}
          />
          <rect
            x={leaderEndX + 4}
            y={leaderEndY - 10}
            width={labelWidth}
            height={22}
            rx={4}
            fill={hovering ? "#EFF6FF" : "#F4F4F5"}
            stroke={hovering ? "#BFDBFE" : "#E4E4E7"}
            strokeWidth={0.8}
          />
          <text
            x={leaderEndX + 12}
            y={leaderEndY - 1}
            fontSize={7}
            fontWeight={600}
            fontFamily="monospace"
            fill={hovering ? "#1D4ED8" : "#71717A"}
          >
            {labelText}
          </text>
          <text
            x={leaderEndX + 12 + labelText.length * 4.2 + 6}
            y={leaderEndY - 1}
            fontSize={7}
            fontWeight={700}
            fontFamily="monospace"
            fill={hovering ? "#09090B" : "#A1A1AA"}
          >
            {valueText}
          </text>
        </g>
      </motion.g>
    </>
  );
}

interface IsometricCompilerMonolithProps {
  promptTokensFull: number;
  corpusFiles: number;
  oracleCases: number;
}

export function IsometricCompilerMonolith({
  promptTokensFull,
  corpusFiles,
  oracleCases,
}: IsometricCompilerMonolithProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const rawExplosion = useTransform(scrollYProgress, [0.15, 0.55], [0, 1]);
  const explosion = useSpring(rawExplosion, { stiffness: 120, damping: 28 });

  const viewBoxW = 500;
  const viewBoxH = 420;
  const ox = viewBoxW / 2;
  const oy = viewBoxH * 0.75;

  return (
    <div ref={containerRef} className="relative">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[var(--pc-shadow-panel)] overflow-hidden"
      >
        {/* Header */}
        <div className="border-b border-[#E4E4E7] bg-[#FAF9F6] px-5 py-4 sm:px-6 flex items-center justify-between">
          <div>
            <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
              Compiler Architecture
            </div>
            <h3 className="mt-1 font-sans text-[20px] sm:text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#09090B]">
              6-wafer isometric stack · scroll to explode
            </h3>
          </div>
          <div className="hidden sm:flex items-center gap-3 font-mono text-[11px] pc-num">
            <span className="text-[#71717A]">
              <strong className="text-[#09090B]">{fmtNum(promptTokensFull)}</strong> tokens
            </span>
            <span className="text-[#71717A]">
              <strong className="text-[#09090B]">{corpusFiles}</strong> files
            </span>
          </div>
        </div>

        {/* SVG Canvas */}
        <div className="relative bg-white p-4 sm:p-6 overflow-hidden">
          <svg
            viewBox={`0 0 ${viewBoxW} ${viewBoxH}`}
            className="w-full h-auto max-h-[480px]"
            role="img"
            aria-label={`Isometric 6-wafer compiler stack: ${WAFERS.map((w) => w.label).join(", ")}`}
          >
            {WAFERS.map((wafer, i) => (
              <WaferLayer
                key={wafer.id}
                wafer={wafer}
                index={i}
                explosion={explosion}
                ox={ox}
                oy={oy}
              />
            ))}
          </svg>
        </div>

        {/* Bottom stats strip */}
        <div className="border-t border-[#E4E4E7] bg-[#FAF9F6] px-5 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] pc-num">
            <span className="text-[#3F3F46]">
              Summed: <strong className="text-[#09090B]">{fmtNum(TOTAL_TOKENS)}</strong> prompt tokens
              across <strong className="text-[#09090B]">{corpusFiles}</strong> files
            </span>
            <span className="text-[#71717A]">
              {fmtNum(oracleCases)} oracle behaviors · 99.8% warm cache hit
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
