"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, ExternalLink, Printer } from "lucide-react";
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
  compact?: boolean;
  onReprint?: () => void;
}

export function ThermalReceipt({
  activeCase,
  corpusCommit,
  corpusFiles,
  oracleCases,
  oracleRuntimeS,
  extrudeKey,
  compact = false,
  onReprint,
}: ThermalReceiptProps) {
  const [copied, setCopied] = useState(false);
  const [localPrintTick, setLocalPrintTick] = useState(0);

  const rec = activeCase.receipt_a;
  const aSum = activeCase.arm_a_summary;
  const dSum = activeCase.arm_d_summary;
  const cachePct =
    rec.prompt_tokens > 0
      ? ((rec.cached_tokens / rec.prompt_tokens) * 100).toFixed(1)
      : "0.0";

  const receiptLines: [string, string][] = compact
    ? [
        [
          "CASE",
          `${activeCase.id} · ${activeCase.file.replace("sqlglot/", "")}:${activeCase.line}`,
        ],
        [
          "HITS (866K)",
          `${aSum.overall.tp}/${aSum.overall.pos} · ${aSum.exact_hits}/${aSum.exact_total} EXACT`,
        ],
        ["PREFIX CACHE", `${cachePct}% (${fmtNum(rec.cached_tokens)})`],
        ["X-REQUEST-ID", rec.request_id.slice(0, 18) + "…"],
      ]
    : [
        [
          "CASE",
          `${activeCase.id} · ${activeCase.file.replace("sqlglot/", "")}:${activeCase.line}`,
        ],
        ["CORPUS", `sqlglot @ ${corpusCommit.slice(0, 8)} (${corpusFiles} files)`],
        ["ORACLE", `${fmtNum(oracleCases)} SQL · ${oracleRuntimeS} s`],
        ["---", "---"],
        ["PREDICTED FLIPS", `${aSum.overall.pred_pos} / ${aSum.overall.n}`],
        ["ACTUAL ORACLE FLIPS", `${aSum.overall.pos} / ${aSum.overall.n}`],
        [
          "ORACLE HITS (866K)",
          `${aSum.overall.tp} / ${aSum.overall.pos} [${aSum.overall.fn === 0 ? "OK" : "PARTIAL"}]`,
        ],
        ["EXACT BYTE-EQUAL", `${aSum.exact_hits} / ${aSum.exact_total} [==]`],
        ["128K GREP BASELINE", `${dSum.overall.tp} / ${dSum.overall.pos}`],
        ["---", "---"],
        ["PROMPT TOKENS", fmtNum(rec.prompt_tokens)],
        ["CACHED TOKENS", `${fmtNum(rec.cached_tokens)} (${cachePct}%)`],
        ["REASONING TOKENS", fmtNum(rec.reasoning_tokens ?? 0)],
        ["TTFT / TOTAL", `${rec.ttft_s.toFixed(1)} s / ${rec.total_s.toFixed(1)} s`],
        ...(rec.cost_usd !== undefined && rec.cost_usd !== null
          ? ([["COST (USD)", `$${rec.cost_usd.toFixed(4)}`]] as [
              string,
              string,
            ][])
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
    const fullLines: [string, string][] = [
      [
        "CASE",
        `${activeCase.id} · ${activeCase.file.replace("sqlglot/", "")}:${activeCase.line}`,
      ],
      ["CORPUS", `sqlglot @ ${corpusCommit.slice(0, 8)} (${corpusFiles} files)`],
      ["ORACLE", `${fmtNum(oracleCases)} SQL · ${oracleRuntimeS} s`],
      ["---", "---"],
      ["PREDICTED FLIPS", `${aSum.overall.pred_pos} / ${aSum.overall.n}`],
      ["ACTUAL ORACLE FLIPS", `${aSum.overall.pos} / ${aSum.overall.n}`],
      ["ORACLE HITS (866K)", `${aSum.overall.tp} / ${aSum.overall.pos}`],
      ["EXACT BYTE-EQUAL", `${aSum.exact_hits} / ${aSum.exact_total} [==]`],
      ["128K GREP BASELINE", `${dSum.overall.tp} / ${dSum.overall.pos}`],
      ["---", "---"],
      ["PROMPT TOKENS", fmtNum(rec.prompt_tokens)],
      ["CACHED TOKENS", `${fmtNum(rec.cached_tokens)} (${cachePct}%)`],
      ["X-REQUEST-ID", rec.request_id],
      ["GATE SHA-256", shortHash(rec.gate_sha256, 12, 8)],
    ];
    const bodyH = fullLines.length * lineH + 24;
    const totalH = headerH + bodyH + footerH;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(scale, scale);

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

    ctx.strokeStyle = "#E5E5E5";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#101828";
    ctx.font = "700 14px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("PRECOG · ORACLE VERIFICATION", 24, 34);

    ctx.fillStyle = "#FA4616";
    ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(activeCase.source_tag, 24, 54);

    ctx.strokeStyle = "#E5E5E5";
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(24, 72);
    ctx.lineTo(width - 24, 72);
    ctx.stroke();
    ctx.setLineDash([]);

    let y = headerH + 8;
    for (const [k, v] of fullLines) {
      if (k === "---") {
        ctx.strokeStyle = "#E5E5E5";
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(24, y - 6);
        ctx.lineTo(width - 24, y - 6);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = "#676767";
        ctx.font = "500 11px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "left";
        ctx.fillText(k, 24, y);

        ctx.fillStyle = k.includes("128K")
          ? "#B91C1C"
          : k.includes("ORACLE HITS") || k.includes("EXACT")
            ? "#047857"
            : "#101828";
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

  const triggerReprint = () => {
    setLocalPrintTick((t) => t + 1);
    onReprint?.();
  };

  const animKey = `${extrudeKey ?? activeCase.id}-${localPrintTick}`;

  return (
    <div className={`w-full ${compact ? "max-w-full" : "mx-auto max-w-[440px]"}`}>
      <div className="drop-shadow-[0_16px_28px_rgba(10,10,10,0.14)]">
        {/* Machined #0A0A0A hardware printer slot */}
        <div className="rounded-t-[8px] border border-[#262626] bg-[#0A0A0A] px-3.5 pt-2.5 pb-2">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[9.5px] text-[#A3A3A3]">
            <span className="tracking-wider">
              {compact
                ? "THERMAL SLOT · SAVANT 1.4"
                : "PRECOG THERMAL VERIFIER · 80MM"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#34D399]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              EJECTED
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full border border-white/10 bg-[#000000] shadow-[inset_0_2px_6px_rgba(0,0,0,0.95)]" />
        </div>

        {/* Extruding stark #FFFFFF monospace receipt paper */}
        <div className="-mt-1.5 overflow-hidden px-2">
          <motion.div
            key={animKey}
            initial={{ y: compact ? -90 : -140, opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{
              duration: compact ? 0.72 : 0.85,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative border-x border-[#E5E5E5] bg-[#FFFFFF] text-[#1A1A1A]"
          >
            <div
              aria-hidden="true"
              className="h-2.5 w-full bg-gradient-to-b from-black/15 to-transparent"
            />

            <div
              className={`${
                compact ? "px-3.5 pt-1 pb-2.5 text-[10.5px]" : "px-5 pt-2.5 pb-4 text-xs"
              } font-mono pc-num`}
            >
              <div className="flex items-center justify-between border-b border-dashed border-[#E5E5E5] pb-2">
                <div className="flex items-center gap-2">
                  <PrecogMark size={compact ? 15 : 20} />
                  <div>
                    <div
                      className={`font-bold tracking-wider text-[#101828] ${
                        compact ? "text-[10px]" : "text-[12px]"
                      }`}
                    >
                      SUBQ SAVANT 1.4
                    </div>
                    {!compact && (
                      <div className="text-[10px] font-semibold text-[#FA4616]">
                        {activeCase.source_tag}
                      </div>
                    )}
                  </div>
                </div>
                <span className="rounded-[4px] border border-[#FECBC0] bg-[#FFF4F1] px-1.5 py-0.5 text-[9.5px] font-bold text-[#E42B0C]">
                  {cachePct}% CACHE
                </span>
              </div>

              <div
                className={`${compact ? "space-y-1 py-2" : "space-y-1.5 py-3"} text-[10.5px]`}
              >
                {receiptLines.map(([label, val], idx) =>
                  label === "---" ? (
                    <div
                      key={`div-${idx}`}
                      className="my-2 border-t border-dashed border-[#E5E5E5]"
                    />
                  ) : (
                    <div
                      key={label}
                      className="flex items-baseline justify-between gap-2"
                    >
                      <span className="shrink-0 text-[#676767]">{label}</span>
                      <span
                        className={`truncate text-right font-semibold ${
                          label.includes("128K")
                            ? "text-[#B91C1C]"
                            : label.includes("HITS") ||
                                label.includes("EXACT")
                              ? "text-[#047857]"
                              : label.includes("CACHE")
                                ? "text-[#FA4616]"
                                : "text-[#101828]"
                        }`}
                        title={val}
                      >
                        {val}
                      </span>
                    </div>
                  )
                )}
              </div>

              {!compact && (
                <div className="border-t border-dashed border-[#E5E5E5] pt-2.5 text-center">
                  <div className="inline-block rounded-[4px] border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[10.5px] font-bold tracking-wider text-[#047857]">
                    VERIFIED · DETERMINISTIC ORACLE
                  </div>
                </div>
              )}
            </div>

            <svg
              viewBox="0 0 360 12"
              preserveAspectRatio="none"
              className="block h-3 w-full"
              aria-hidden="true"
            >
              <path
                d={
                  Array.from({ length: 30 })
                    .map((_, i) => `L ${i * 12 + 6} 11 L ${(i + 1) * 12} 0`)
                    .reduce((acc, seg) => `${acc} ${seg}`, "M 0 0") +
                  " L 360 0 Z"
                }
                fill="#FFFFFF"
                stroke="#E5E5E5"
                strokeWidth="0.7"
              />
            </svg>
          </motion.div>
        </div>
      </div>

      {/* Actions below tear edge */}
      {compact ? (
        <div className="mt-3 flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={triggerReprint}
            className="inline-flex items-center gap-1 rounded-[8px] border border-[#FECBC0] bg-[#FFF4F1] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-[#E42B0C] hover:bg-[#FFE6DF] transition-colors"
          >
            <Printer className="h-3 w-3" />
            Re-Print Receipt
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1 rounded-[8px] border border-[#D4D4D4] bg-white px-2.5 py-1 font-mono text-[10.5px] text-[#364153] hover:border-[#1A1A1A] hover:text-[#101828] transition-colors"
          >
            <Download className="h-3 w-3" />
            PNG
          </button>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={triggerReprint}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-[#FECBC0] bg-[#FFF4F1] px-4 py-2 text-xs font-semibold text-[#E42B0C] hover:bg-[#FFE6DF] transition-colors"
          >
            <Printer className="h-3.5 w-3.5" />
            Re-Print Receipt
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="pc-btn-sheen pc-btn-vermillion min-h-[40px] px-4 py-2 text-xs uppercase"
          >
            <Download className="h-3.5 w-3.5" />
            Download 2× PNG
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-[#D4D4D4] bg-white px-3.5 py-2 text-xs font-semibold text-[#364153] hover:border-[#1A1A1A] hover:text-[#101828] transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#047857]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>
          <Link
            href="/judges#receipts"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#676767] hover:border-[#1A1A1A] hover:text-[#101828] transition-colors"
          >
            Raw JSON
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      )}
    </div>
  );
}
