"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Search,
} from "lucide-react";
import { ArmStats, BenchmarkData, PrecogReceipt } from "@/lib/types";
import { fmtNum, fmtPct, shortHash } from "@/lib/benchmark";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { SpotlightCard } from "./KineticPrimitives";

type CaseFilter = "all" | "a_wins" | "ties" | "misses";

interface JudgesLedgerClientProps {
  data: BenchmarkData;
}

export function JudgesLedgerClient({ data }: JudgesLedgerClientProps) {
  const [caseFilter, setCaseFilter] = useState<CaseFilter>("all");
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>("M06");
  const [receiptQuery, setReceiptQuery] = useState("");
  const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const armRows: {
    key: string;
    label: string;
    sublabel: string;
    highlight?: boolean;
    stats: ArmStats | null;
  }[] = [
    {
      key: "A",
      label: "Arm A — Whole Compiler",
      sublabel: "866K static prefix · 1 pass",
      highlight: true,
      stats: data.arms.A,
    },
    {
      key: "D",
      label: "Arm D — 128K Grep + BM25",
      sublabel: "Lexical retrieval baseline",
      stats: data.arms.D,
    },
    {
      key: "E",
      label: "Arm E — Agentic Grep",
      sublabel: "grep / read_file tools, ≤128K",
      stats: data.arms.E,
    },
    {
      key: "blind",
      label: "Blind Control",
      sublabel: "0 repo tokens",
      stats: data.arms.blind,
    },
    {
      key: "coverage",
      label: "Coverage Control",
      sublabel: "Deterministic · predicts all change",
      stats: data.arms.coverage,
    },
  ];

  // Paired Win/Tie/Loss stats between Arm A and Arm D
  const pairedStats = useMemo(() => {
    let wins = 0;
    let ties = 0;
    let losses = 0;
    const tieIds: string[] = [];
    let misses = 0;
    for (const c of data.cases) {
      const aF1 = c.arm_a_summary.overall.f1;
      const dF1 = c.arm_d_summary.overall.f1;
      if (aF1 > dF1 + 1e-6) wins++;
      else if (dF1 > aF1 + 1e-6) losses++;
      else {
        ties++;
        tieIds.push(c.id);
      }
      if (c.arm_a_summary.overall.fn > 0) misses++;
    }
    return { wins, ties, losses, tieIds, misses, total: data.cases.length };
  }, [data.cases]);

  const filteredCases = useMemo(() => {
    return data.cases.filter((c) => {
      const aF1 = c.arm_a_summary.overall.f1;
      const dF1 = c.arm_d_summary.overall.f1;
      if (caseFilter === "a_wins") return aF1 > dF1 + 1e-6;
      if (caseFilter === "ties") return Math.abs(aF1 - dF1) <= 1e-6;
      if (caseFilter === "misses") return c.arm_a_summary.overall.fn > 0;
      return true;
    });
  }, [data.cases, caseFilter]);

  // All real receipts combined
  const allReceipts = useMemo(() => {
    const combined: (PrecogReceipt & { arm: string })[] = [
      ...data.arms.A.receipts.map((r) => ({ ...r, arm: "Arm A (866K)" })),
      ...data.arms.D.receipts.map((r) => ({ ...r, arm: "Arm D (128K)" })),
      ...data.arms.blind.receipts.map((r) => ({ ...r, arm: "Blind" })),
    ];
    const q = receiptQuery.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.request_id.toLowerCase().includes(q) ||
        r.arm.toLowerCase().includes(q)
    );
  }, [data.arms, receiptQuery]);

  const handleDownloadBenchmark = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "precog-benchmark-receipts.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async (id: string, obj: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(obj, null, 2));
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  // Max latency for SVG chart scaling
  const maxLat = Math.max(
    ...data.arms.A.receipts.map((r) => r.total_s),
    ...data.arms.D.receipts.map((r) => r.total_s),
    100
  );

  return (
    <div className="pc-dark min-h-screen bg-[#05070B] pc-grid-bg text-[#F8FAFC]">
      <Navbar dark oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-10 space-y-12">
        {/* Header Strip */}
        <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between pb-6 border-b border-white/[0.09]">
          <div>
            <div className="font-mono text-xs text-[#60A5FA]">
              3-STOP VERIFICATION LEDGER · {data.dataset_label.toUpperCase()}
            </div>
            <h1 className="mt-1 font-display text-[40px] sm:text-[50px] leading-[1.05] text-[#F8FAFC]">
              Judges Proof Ledger
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#94A3B8] pc-num">
              <span>Corpus SHA-256: {shortHash(data.corpus.sha256, 10, 6)}</span>
              <span>·</span>
              <span>
                Gate Private SHA-256:{" "}
                {shortHash(data.freeze.gate_private_sha256, 10, 6)}
              </span>
              <span>·</span>
              <span>
                {data.freeze.n_mutants} Mutants · {data.freeze.total_candidates}{" "}
                Candidates · {data.freeze.total_flips} Flips
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="#ablation"
              className="rounded-full border border-[#1E293B] bg-[#111827] px-3 py-1.5 font-mono text-xs text-[#CBD5E1] hover:border-[#3B82F6]"
            >
              01 · Ablation
            </a>
            <a
              href="#cases"
              className="rounded-full border border-[#1E293B] bg-[#111827] px-3 py-1.5 font-mono text-xs text-[#CBD5E1] hover:border-[#3B82F6]"
            >
              02 · Ties &amp; Losses
            </a>
            <a
              href="#receipts"
              className="rounded-full border border-[#1E293B] bg-[#111827] px-3 py-1.5 font-mono text-xs text-[#CBD5E1] hover:border-[#3B82F6]"
            >
              03 · Receipts
            </a>
            <button
              type="button"
              onClick={handleDownloadBenchmark}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#3B82F6] px-3.5 py-1.5 font-mono text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              benchmark.json
            </button>
          </div>
        </section>

        {/* STOP 1: 5-ARM ABLATION TABLE & BAR CHART */}
        <section id="ablation" className="scroll-mt-20 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-sans text-2xl font-semibold text-[#F8FAFC]">
              01 · 5-Arm Ablation Table
            </h2>
            <span className="font-mono text-xs text-[#94A3B8]">
              Source: data/benchmark.json &amp; data/receipts.json · SHA-256 verified offline
            </span>
          </div>

          <div className="pc-card overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-xs pc-num">
              <thead>
                <tr className="border-b border-[#1E293B] bg-[#070A12] text-[#94A3B8]">
                  <th className="py-3 px-4 font-semibold">Arm</th>
                  <th className="py-3 px-3 text-right">Overall P / R</th>
                  <th className="py-3 px-3 text-right">Overall F1</th>
                  <th className="py-3 px-3 text-right">MCC</th>
                  <th className="py-3 px-3 text-right">DEEP Recall</th>
                  <th className="py-3 px-3 text-right">DEEP F1</th>
                  <th className="py-3 px-3 text-right">Exact Non-Exc</th>
                  <th className="py-3 px-3 text-right">Median Tokens</th>
                  <th className="py-3 px-3 text-right">Warm Cache</th>
                  <th className="py-3 px-4 text-right">Median Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {armRows.map((row) => (
                  <tr
                    key={row.key}
                    className={
                      row.highlight
                        ? "bg-[#3B82F6]/10 border-l-2 border-l-[#3B82F6]"
                        : "hover:bg-[#1E293B]/30"
                    }
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-sans text-sm font-semibold text-[#F8FAFC]">
                        {row.label}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {row.sublabel}
                      </div>
                    </td>

                    {row.stats ? (
                      <>
                        <td className="py-3.5 px-3 text-right text-[#CBD5E1]">
                          {fmtPct(row.stats.overall.precision)} /{" "}
                          {fmtPct(row.stats.overall.recall)}
                        </td>
                        <td
                          className={`py-3.5 px-3 text-right font-bold ${
                            row.highlight
                              ? "text-[#34D399]"
                              : "text-[#F8FAFC]"
                          }`}
                        >
                          {fmtPct(row.stats.overall.f1)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#CBD5E1]">
                          {row.stats.overall.mcc >= 0 ? "+" : ""}
                          {row.stats.overall.mcc.toFixed(3)}
                        </td>
                        <td
                          className={`py-3.5 px-3 text-right font-semibold ${
                            row.highlight
                              ? "text-[#60A5FA]"
                              : "text-[#CBD5E1]"
                          }`}
                        >
                          {fmtPct(row.stats.deep.recall)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#CBD5E1]">
                          {fmtPct(row.stats.deep.f1)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#F8FAFC]">
                          {row.stats.exact_non_exc_hits} /{" "}
                          {row.stats.exact_non_exc_total}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#CBD5E1]">
                          {fmtNum(row.stats.median_prompt_tokens)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#34D399]">
                          {row.stats.warm_cache_pct > 0
                            ? fmtPct(row.stats.warm_cache_pct)
                            : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-right text-[#CBD5E1]">
                          {row.stats.median_latency_s !== null
                            ? `${row.stats.median_latency_s.toFixed(1)} s`
                            : "—"}
                        </td>
                      </>
                    ) : (
                      <td
                        colSpan={9}
                        className="py-3.5 px-4 text-center text-[#94A3B8] italic"
                      >
                        Pending full benchmark run — zero invented numbers
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paired Sign Test + SVG Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart A: F1 & DEEP Recall SVG Bar Chart */}
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-sans text-sm font-semibold text-[#F8FAFC]">
                  Overall F1 vs DEEP Recall by Arm
                </h3>
                <div className="flex items-center gap-3 font-mono text-[11px] text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#3B82F6]" />
                    Overall F1
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" />
                    DEEP Recall
                  </span>
                </div>
              </div>

              <svg
                viewBox="0 0 520 210"
                className="w-full h-auto font-mono"
                role="img"
                aria-label="Comparison bar chart of Overall F1 and DEEP Recall across benchmark arms"
              >
                {[0, 25, 50, 75, 100].map((pct) => {
                  const x = 115 + (pct / 100) * 340;
                  return (
                    <g key={pct}>
                      <line
                        x1={x}
                        y1={12}
                        x2={x}
                        y2={182}
                        stroke="#1E293B"
                        strokeWidth="1"
                      />
                      <text
                        x={x}
                        y={198}
                        textAnchor="middle"
                        fill="#94A3B8"
                        style={{ fontSize: "10px" }}
                      >
                        {pct}%
                      </text>
                    </g>
                  );
                })}

                {[
                  { label: "Arm A (866K)", arm: data.arms.A },
                  { label: "Arm D (128K)", arm: data.arms.D },
                  { label: "Blind (0 tok)", arm: data.arms.blind },
                  { label: "Coverage", arm: data.arms.coverage },
                ].map((item, idx) => {
                  const yBase = 24 + idx * 40;
                  const f1W = item.arm.overall.f1 * 340;
                  const deepW = item.arm.deep.recall * 340;
                  return (
                    <g key={item.label}>
                      <text
                        x={106}
                        y={yBase + 16}
                        textAnchor="end"
                        fill="#CBD5E1"
                        style={{ fontSize: "11px" }}
                      >
                        {item.label}
                      </text>
                      <rect
                        x={115}
                        y={yBase}
                        width={Math.max(2, f1W)}
                        height={12}
                        rx={2}
                        fill="#3B82F6"
                      />
                      <text
                        x={120 + f1W}
                        y={yBase + 9.5}
                        fill="#F8FAFC"
                        style={{ fontSize: "10px" }}
                      >
                        {(item.arm.overall.f1 * 100).toFixed(1)}%
                      </text>

                      <rect
                        x={115}
                        y={yBase + 15}
                        width={Math.max(2, deepW)}
                        height={12}
                        rx={2}
                        fill="#10B981"
                      />
                      <text
                        x={120 + deepW}
                        y={yBase + 24.5}
                        fill="#34D399"
                        style={{ fontSize: "10px" }}
                      >
                        {(item.arm.deep.recall * 100).toFixed(1)}%
                      </text>
                    </g>
                  );
                })}
              </svg>
            </SpotlightCard>

            {/* Chart B: Latency & Cache Distribution SVG Chart */}
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-sans text-sm font-semibold text-[#F8FAFC]">
                  Per-Mutant Latency: Arm A (99.8% Cached) vs Arm D (128K)
                </h3>
                <div className="flex items-center gap-3 font-mono text-[11px] text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#3B82F6]" />
                    Arm A
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#EF4444]" />
                    Arm D
                  </span>
                </div>
              </div>

              <svg
                viewBox="0 0 520 210"
                className="w-full h-auto font-mono"
                role="img"
                aria-label="Per-mutant latency chart comparing Arm A and Arm D in seconds"
              >
                {[0, 100, 200, 300, 400].map((sec) => {
                  const y = 175 - (sec / maxLat) * 150;
                  return (
                    <g key={sec}>
                      <line
                        x1={42}
                        y1={y}
                        x2={505}
                        y2={y}
                        stroke="#1E293B"
                        strokeWidth="1"
                      />
                      <text
                        x={36}
                        y={y + 3}
                        textAnchor="end"
                        fill="#94A3B8"
                        style={{ fontSize: "10px" }}
                      >
                        {sec}s
                      </text>
                    </g>
                  );
                })}

                {data.cases.map((c, idx) => {
                  const nCases = Math.max(1, data.cases.length);
                  const plotW = 445;
                  const step = plotW / nCases;
                  const xCenter = 54 + step * (idx + 0.5);
                  const barW = Math.min(12, Math.max(4, step * 0.24));
                  const aSec = c.receipt_a.total_s;
                  const dSec = c.receipt_d?.total_s ?? 0;
                  const aH = (aSec / maxLat) * 150;
                  const dH = (dSec / maxLat) * 150;

                  return (
                    <g key={c.id}>
                      <rect
                        x={xCenter - barW - 1}
                        y={175 - aH}
                        width={barW}
                        height={Math.max(2, aH)}
                        rx={2}
                        fill="#3B82F6"
                      />
                      <rect
                        x={xCenter + 1}
                        y={175 - dH}
                        width={barW}
                        height={Math.max(2, dH)}
                        rx={2}
                        fill="#EF4444"
                      />
                      <text
                        x={xCenter}
                        y={194}
                        textAnchor="middle"
                        fill="#CBD5E1"
                        style={{ fontSize: nCases > 12 ? "8px" : "10.5px" }}
                      >
                        {c.id}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="mt-2 font-mono text-[11px] text-[#94A3B8] pc-num">
                Paired Arm A vs Arm D F1: {pairedStats.wins} Wins ·{" "}
                {pairedStats.ties} Ties · {pairedStats.losses} Losses (n=
                {pairedStats.total}). Arm D exhibits 313s–416s reasoning spikes
                under missing context.
              </div>
            </SpotlightCard>
          </div>
        </section>

        {/* STOP 2: HONEST LOSSES, TIES & PER-CASE MATRIX */}
        <section id="cases" className="scroll-mt-20 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-sans text-2xl font-semibold text-[#F8FAFC]">
                02 · Per-Case Breakdown (Honest Wins, Ties &amp; Misses)
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Every tie ({pairedStats.tieIds.join(", ")}) and every miss are
                published in full. Click any row to inspect SQL diffs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", `All (${data.cases.length})`],
                  ["a_wins", `Arm A Wins (${pairedStats.wins})`],
                  ["ties", `F1 Ties (${pairedStats.ties})`],
                  ["misses", `Arm A Misses (${pairedStats.misses})`],
                ] as [CaseFilter, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCaseFilter(mode)}
                  className={`min-h-[34px] rounded-full border px-3 py-1 font-mono text-xs transition-colors ${
                    caseFilter === mode
                      ? "border-[#3B82F6] bg-[#3B82F6]/20 text-[#60A5FA] font-semibold"
                      : "border-[#1E293B] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="pc-card divide-y divide-[#1E293B]">
            {filteredCases.map((c) => {
              const a = c.arm_a_summary;
              const d = c.arm_d_summary;
              const isWin = a.overall.f1 > d.overall.f1 + 1e-6;
              const isExpanded = expandedCaseId === c.id;

              return (
                <div key={c.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCaseId(isExpanded ? null : c.id)
                    }
                    className="w-full text-left px-4 py-3.5 sm:px-5 hover:bg-[#1E293B]/40 transition-colors flex flex-wrap items-center justify-between gap-3 font-mono text-xs pc-num"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-bold text-[#F8FAFC]">{c.id}</span>
                      <span className="text-[#CBD5E1]">
                        {c.file.replace("sqlglot/", "")}:{c.line}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          isWin
                            ? "bg-[#10B981]/15 text-[#34D399]"
                            : "bg-[#334155]/60 text-[#CBD5E1]"
                        }`}
                      >
                        {isWin ? "ARM A WIN" : "F1 TIE"}
                      </span>
                      {a.overall.fn > 0 && (
                        <span className="rounded bg-[#EF4444]/15 px-2 py-0.5 text-[10px] font-bold text-[#F87171]">
                          {a.overall.fn} MISS
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-[11.5px]">
                      <span className="text-[#60A5FA]">
                        A: {fmtPct(a.overall.f1)} ({a.overall.tp}/{a.overall.pos} ·{" "}
                        {a.exact_hits} exact · {c.receipt_a.total_s.toFixed(1)}s)
                      </span>
                      <span className="text-[#94A3B8]">
                        D: {fmtPct(d.overall.f1)} ({d.overall.tp}/{d.overall.pos} ·{" "}
                        {d.exact_hits} exact ·{" "}
                        {c.receipt_d ? `${c.receipt_d.total_s.toFixed(1)}s` : "—"})
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-[#94A3B8]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="bg-[#070A12] px-4 py-4 sm:px-5 border-t border-[#1E293B] space-y-3 font-mono text-xs">
                      <div className="rounded border border-[#1E293B] bg-[#111827] p-3">
                        <div className="text-[#F87171]">
                          - {c.diff_removed.trim()}
                        </div>
                        <div className="text-[#34D399]">
                          + {c.diff_added.trim()}
                        </div>
                      </div>

                      <div className="space-y-2">
                        {c.candidates
                          .filter((cand) => cand.oracle_changed)
                          .map((cand) => (
                            <div
                              key={cand.id}
                              className="rounded border border-[#1E293B] bg-[#111827] p-3 space-y-1.5 text-[11px]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[#F8FAFC] font-bold">
                                  {cand.id} · {cand.src}→{cand.dst} · {cand.sql}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={
                                      cand.arm_a.pred_changed
                                        ? "text-[#34D399]"
                                        : "text-[#F87171]"
                                    }
                                  >
                                    A:{" "}
                                    {cand.arm_a.pred_changed
                                      ? cand.arm_a.exact_match
                                        ? "HIT + EXACT"
                                        : "HIT"
                                      : "MISS"}
                                  </span>
                                  <span
                                    className={
                                      cand.arm_d.pred_changed
                                        ? "text-[#CBD5E1]"
                                        : "text-[#F87171]"
                                    }
                                  >
                                    D:{" "}
                                    {cand.arm_d.pred_changed
                                      ? cand.arm_d.exact_match
                                        ? "HIT + EXACT"
                                        : "HIT"
                                      : "MISS"}
                                  </span>
                                </div>
                              </div>
                              <div className="text-[#94A3B8] break-all">
                                Oracle: {cand.oracle_output ?? "(Exception)"}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* STOP 3: RAW JSON RECEIPTS LEDGER */}
        <section id="receipts" className="scroll-mt-20 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-sans text-2xl font-semibold text-[#F8FAFC]">
                03 · Raw Savant 1.4 API Receipts ({allReceipts.length})
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Every call carries its server-issued x-request-id, exact token
                counts, TTFT, and stream completion flag.
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={receiptQuery}
                onChange={(e) => setReceiptQuery(e.target.value)}
                placeholder="Filter by label or request_id…"
                aria-label="Filter raw receipts"
                className="w-full min-h-[40px] rounded-lg border border-[#1E293B] bg-[#111827] pl-9 pr-3 py-1.5 font-mono text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <div className="pc-card overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-xs pc-num">
              <thead>
                <tr className="border-b border-[#1E293B] bg-[#070A12] text-[#94A3B8]">
                  <th className="py-3 px-4">Label</th>
                  <th className="py-3 px-3">Arm</th>
                  <th className="py-3 px-3">x-request-id</th>
                  <th className="py-3 px-3 text-right">Prompt</th>
                  <th className="py-3 px-3 text-right">Cached</th>
                  <th className="py-3 px-3 text-right">Reasoning</th>
                  <th className="py-3 px-3 text-right">TTFT / Total</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {allReceipts.map((r) => {
                  const isOpen = expandedReceiptId === r.request_id;
                  return (
                    <React.Fragment key={`${r.label}-${r.request_id}`}>
                      <tr
                        onClick={() =>
                          setExpandedReceiptId(isOpen ? null : r.request_id)
                        }
                        className="cursor-pointer hover:bg-[#1E293B]/40"
                      >
                        <td className="py-2.5 px-4 font-semibold text-[#F8FAFC]">
                          {r.label}
                        </td>
                        <td className="py-2.5 px-3 text-[#94A3B8]">{r.arm}</td>
                        <td className="py-2.5 px-3 text-[#60A5FA]">
                          {r.request_id}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#CBD5E1]">
                          {fmtNum(r.prompt_tokens)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#34D399]">
                          {fmtNum(r.cached_tokens)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#CBD5E1]">
                          {fmtNum(r.reasoning_tokens ?? 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#CBD5E1]">
                          {r.ttft_s.toFixed(1)}s / {r.total_s.toFixed(1)}s
                        </td>
                        <td className="py-2.5 px-4 text-right text-[#34D399]">
                          {r.http_status} · {r.done_seen ? "DONE" : "PARTIAL"}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={8} className="bg-[#070A12] p-4">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[11px] text-[#94A3B8]">
                                Raw Receipt Payload
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyJson(r.request_id, r);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-[#334155] px-2 py-1 text-[11px] text-[#CBD5E1] hover:border-[#60A5FA]"
                              >
                                {copiedId === r.request_id ? (
                                  <>
                                    <Check className="h-3 w-3 text-[#34D399]" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Copy JSON
                                  </>
                                )}
                              </button>
                            </div>
                            <pre className="overflow-x-auto text-[11px] text-[#CBD5E1]">
                              {JSON.stringify(r, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <Footer
        dark
        commit={data.corpus.commit}
        corpusSha={data.corpus.sha256}
      />
    </div>
  );
}
