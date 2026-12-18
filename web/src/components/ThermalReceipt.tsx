"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";
import { PrecogCase } from "@/lib/types";
import { fmtNum, shortHash } from "@/lib/benchmark";
import { PrecogMark } from "./PrecogMark";

interface ThermalReceiptProps {
  activeCase: PrecogCase;
  corpusCommit: string;
  corpusFiles: number;
  oracleCases: number;
  oracleRuntimeS: number;
  extrudeKey?: string | number;
}

export function ThermalReceipt({
  activeCase,
  corpusCommit,
  corpusFiles,
  oracleCases,
  oracleRuntimeS,
  extrudeKey,
}: ThermalReceiptProps) {
  const [copied, setCopied] = useState(false);

  const rec = activeCase.receipt_a;
  const aSum = activeCase.arm_a_summary;
  const dSum = activeCase.arm_d_summary;
  const cachePct =
    rec.prompt_tokens > 0
      ? ((rec.cached_tokens / rec.prompt_tokens) * 100).toFixed(1)
      : "0.0";

  const receiptLines: [string, string][] = [
    ["CASE", `${activeCase.id} · ${activeCase.file.replace("sqlglot/", "")}:${activeCase.line}`],
    ["CORPUS", `sqlglot @ ${corpusCommit.slice(0, 8)} (${corpusFiles} files)`],
    ["ORACLE", `${fmtNum(oracleCases)} SQL · ${oracleRuntimeS} s`],
    ["---", "---"],
    ["PREDICTED FLIPS", `${aSum.overall.pred_pos} / ${aSum.overall.n}`],
    ["ACTUAL ORACLE FLIPS", `${aSum.overall.pos} / ${aSum.overall.n}`],
    ["ORACLE HITS (866K)", `${aSum.overall.tp} / ${aSum.overall.pos} [${aSum.overall.fn === 0 ? "OK" : "PARTIAL"}]`],
    ["EXACT BYTE-EQUAL", `${aSum.exact_hits} / ${aSum.exact_total} [==]`],
    ["128K GREP BASELINE", `${dSum.overall.tp} / ${dSum.overall.pos}`],
    ["---", "---"],
    ["PROMPT TOKENS", fmtNum(rec.prompt_tokens)],
    ["CACHED TOKENS", `${fmtNum(rec.cached_tokens)} (${cachePct}%)`],
    ["REASONING TOKENS", fmtNum(rec.reasoning_tokens ?? 0)],
    ["TTFT / TOTAL", `${rec.ttft_s.toFixed(1)} s / ${rec.total_s.toFixed(1)} s`],
    ...(rec.cost_usd !== undefined && rec.cost_usd !== null
      ? ([["COST (USD)", `$${rec.cost_usd.toFixed(4)}`]] as [string, string][])
      : []),
    ["X-REQUEST-ID", rec.request_id],
    ["GATE SHA-256", shortHash(rec.gate_sha256, 12, 8)],
    ["CORPUS SHA-256", shortHash(rec.corpus_sha256, 12, 8)],
  ];

  const handleCopy = async () => {
    const text = [
      "PRECOG · ORACLE VERIFICATION RECEIPT",
      activeCase.source_tag,
      "------------------------------------------",
      ...receiptLines.map(([k, v]) =>
        k === "---"
          ? "------------------------------------------"
          : `${k.padEnd(20)} ${v}`
      ),
      "------------------------------------------",
      "VERIFIED · DETERMINISTIC ORACLE",
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleDownloadPng = () => {
    const scale = 2;
    const width = 440;
    const lineH = 22;
    const headerH = 92;
    const footerH = 74;
    const bodyH = receiptLines.length * lineH + 24;
    const totalH = headerH + bodyH + footerH;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(scale, scale);

    // Background paper with serrated bottom edge
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, totalH - 12);
    const teeth = 28;
    const toothW = width / teeth;
    for (let i = teeth; i > 0; i--) {
      const xMid = (i - 0.5) * toothW;
      const xLeft = (i - 1) * toothW;
      ctx.lineTo(xMid, totalH);
      ctx.lineTo(xLeft, totalH - 12);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle border
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Header
    ctx.fillStyle = "#0F172A";
    ctx.font = "700 14px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("PRECOG · ORACLE VERIFICATION", 24, 34);

    ctx.fillStyle = "#1D4ED8";
    ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(activeCase.source_tag, 24, 54);

    ctx.strokeStyle = "#CBD5E1";
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(24, 72);
    ctx.lineTo(width - 24, 72);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rows
    let y = headerH + 8;
    for (const [k, v] of receiptLines) {
      if (k === "---") {
        ctx.strokeStyle = "#CBD5E1";
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(24, y - 6);
        ctx.lineTo(width - 24, y - 6);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = "#475569";
        ctx.font = "500 11px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "left";
        ctx.fillText(k, 24, y);

        ctx.fillStyle = k.includes("128K")
          ? "#B91C1C"
          : k.includes("ORACLE HITS") || k.includes("EXACT")
            ? "#047857"
            : "#0F172A";
        ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "right";
        ctx.fillText(v, width - 24, y);
      }
      y += lineH;
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#047857";
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("[ VERIFIED · DETERMINISTIC ORACLE ]", width / 2, totalH - 32);

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `precog-receipt-${activeCase.id.toLowerCase()}.png`;
    a.click();
  };

  return (
    <div className="w-full max-w-[440px] mx-auto">
      {/* Machined slate printer slot housing */}
      <div className="rounded-t-xl bg-[#0F172A] px-4 pt-3 pb-2.5 shadow-md">
        <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8] mb-2">
          <span>PRECOG THERMAL VERIFIER · 80MM</span>
          <span className="inline-flex items-center gap-1.5 text-[#34D399]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            READY
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-[#020617] shadow-inner" />
      </div>

      {/* Extruding paper roll */}
      <div className="overflow-hidden px-2 -mt-1">
        <motion.div
          key={extrudeKey ?? activeCase.id}
          initial={{ y: -48, opacity: 0.92 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="relative bg-white text-[#0F172A] border-x border-[#E2E8F0] shadow-lg"
        >
          <div className="px-5 pt-5 pb-4 font-mono text-xs pc-num">
            {/* Receipt Header */}
            <div className="flex items-center justify-between pb-3 border-b border-dashed border-[#CBD5E1]">
              <div className="flex items-center gap-2">
                <PrecogMark size={20} />
                <div>
                  <div className="font-bold tracking-wider text-[12px]">
                    PRECOG · VERIFICATION
                  </div>
                  <div className="text-[10px] text-[#1D4ED8] font-semibold">
                    {activeCase.source_tag}
                  </div>
                </div>
              </div>
              <span className="rounded bg-[#ECFDF5] border border-[#A7F3D0] px-1.5 py-0.5 text-[10px] font-bold text-[#047857]">
                HTTP {rec.http_status}
              </span>
            </div>

            {/* Key-Value Table */}
            <div className="py-3 space-y-1.5 text-[11px]">
              {receiptLines.map(([label, val], idx) =>
                label === "---" ? (
                  <div
                    key={`div-${idx}`}
                    className="my-2 border-t border-dashed border-[#CBD5E1]"
                  />
                ) : (
                  <div
                    key={label}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <span className="text-[#475569] shrink-0">{label}</span>
                    <span
                      className={`text-right truncate font-semibold ${
                        label.includes("128K")
                          ? "text-[#B91C1C]"
                          : label.includes("ORACLE HITS") ||
                              label.includes("EXACT")
                            ? "text-[#047857]"
                            : "text-[#0F172A]"
                      }`}
                      title={val}
                    >
                      {val}
                    </span>
                  </div>
                )
              )}
            </div>

            {/* Footer Stamp */}
            <div className="pt-2.5 border-t border-dashed border-[#CBD5E1] text-center">
              <div className="inline-block rounded border border-[#059669] bg-[#ECFDF5] px-2.5 py-1 text-[10.5px] font-bold tracking-wider text-[#047857]">
                VERIFIED · DETERMINISTIC ORACLE
              </div>
            </div>
          </div>

          {/* Serrated SVG tear edge */}
          <svg
            viewBox="0 0 360 12"
            preserveAspectRatio="none"
            className="block w-full h-3 text-white drop-shadow-sm"
            aria-hidden="true"
          >
            <path
              d={Array.from({ length: 30 })
                .map((_, i) => `L ${i * 12 + 6} 11 L ${(i + 1) * 12} 0`)
                .reduce((acc, seg) => `${acc} ${seg}`, "M 0 0") + " L 360 0 Z"}
              fill="#FFFFFF"
              stroke="#E2E8F0"
              strokeWidth="0.75"
            />
          </svg>
        </motion.div>
      </div>

      {/* Actions below tear edge */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--pc-cobalt)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Download PNG
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--pc-line-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--pc-ink)] hover:border-[var(--pc-cobalt)] transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--pc-emerald)]" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Receipt
            </>
          )}
        </button>
        <Link
          href="/judges#receipts"
          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--pc-line)] bg-white px-3 py-2 text-xs font-medium text-[var(--pc-muted)] hover:text-[var(--pc-ink)] transition-colors"
        >
          Raw JSON
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
