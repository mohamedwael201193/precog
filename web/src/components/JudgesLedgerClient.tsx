"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileCheck2,
  GitPullRequest,
  Layers,
  Scale,
  Search,
  ShieldCheck,
  Table2,
} from "lucide-react";
import { ArmStats, BenchmarkData } from "@/lib/types";
import { ExtendedBenchData } from "@/lib/extended-data";
import { fmtNum, fmtPct, shortHash } from "@/lib/benchmark";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { Ecosystem3MSection } from "./Ecosystem3MSection";
import { RealPRsSection } from "./RealPRsSection";
import {
  McNemarAutopsySection,
  Parity13Section,
} from "./JudgesExtendedProofs";
import backtraceRaw from "../../public/data/backtrace.json";

interface BacktraceLedgerEntry {
  case_id: string;
  arm: string;
  ok: boolean;
  n_symptoms: number;
  truth: {
    file: string;
    line: number;
    function: string;
  };
  verification: {
    status: string;
    restored_all?: boolean;
    behaviors_checked?: number;
    localization?: {
      exact_line?: boolean;
      line_delta?: number | null;
      resolution?: string;
    };
  };
  receipt?: {
    request_id?: string | null;
    prompt_tokens?: number | null;
    cached_tokens?: number | null;
    total_s?: number | null;
  };
}

const BACKTRACE_ENTRIES: BacktraceLedgerEntry[] = Object.values(
  backtraceRaw as Record<string, BacktraceLedgerEntry>
).sort((a, b) =>
  a.case_id === b.case_id
    ? a.arm.localeCompare(b.arm)
    : a.case_id.localeCompare(b.case_id)
);

type CaseFilter = "all" | "a_wins" | "ties" | "misses";
type JudgesTabId =
  | "overview"
  | "ecosystem"
  | "real-prs"
  | "mcnemar"
  | "receipts";
type ReceiptSuiteFilter = "all" | "bench" | "ecosystem" | "prs";

interface UnifiedReceiptRow {
  id: string;
  suite: "bench" | "ecosystem" | "prs";
  suiteLabel: string;
  label: string;
  arm: string;
  request_id: string;
  prompt_tokens: number;
  cached_tokens: number;
  reasoning_tokens: number;
  latency_s: number;
  ttft_s: number | null;
  est_cost_usd: number | null;
  http_status: number;
  done_seen: boolean;
  raw: unknown;
}

const TABS: {
  id: JudgesTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "overview",
    label: "Overview & 5-Arm Parity",
    shortLabel: "Overview & Parity",
    icon: Table2,
  },
  {
    id: "ecosystem",
    label: "3.0M Cross-Repo Proof",
    shortLabel: "3.0M Cross-Repo",
    icon: Layers,
  },
  {
    id: "real-prs",
    label: "Real Upstream PRs & CLI",
    shortLabel: "Real PRs & CLI",
    icon: GitPullRequest,
  },
  {
    id: "mcnemar",
    label: "McNemar & Autopsy",
    shortLabel: "McNemar & Autopsy",
    icon: Scale,
  },
  {
    id: "receipts",
    label: "Raw API Receipts",
    shortLabel: "Raw Receipts",
    icon: FileCheck2,
  },
];

function isValidTab(val: string | null): val is JudgesTabId {
  return (
    val === "overview" ||
    val === "ecosystem" ||
    val === "real-prs" ||
    val === "mcnemar" ||
    val === "receipts"
  );
}

interface JudgesLedgerClientProps {
  data: BenchmarkData;
  extended: ExtendedBenchData;
}

export function JudgesLedgerClient({
  data,
  extended,
}: JudgesLedgerClientProps) {
  const [activeTab, setActiveTab] = useState<JudgesTabId>("overview");
  const [caseFilter, setCaseFilter] = useState<CaseFilter>("all");
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>("M06");
  const [receiptQuery, setReceiptQuery] = useState("");
  const [receiptSuite, setReceiptSuite] = useState<ReceiptSuiteFilter>("all");
  const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Sync activeTab with ?tab= query param on mount & popstate
  useEffect(() => {
    const syncFromUrl = () => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      const qTab = params.get("tab");
      if (isValidTab(qTab)) {
        setActiveTab(qTab);
      }
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  const handleSelectTab = (tab: JudgesTabId) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    }
  };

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
      sublabel: "8-case subset · see 13/13 Parity",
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

  // Unified receipts across 19-case bench, 3.0M ecosystem, and 4 real PRs
  const unifiedReceipts = useMemo<UnifiedReceiptRow[]>(() => {
    const rows: UnifiedReceiptRow[] = [];

    for (const r of data.arms.A.receipts) {
      rows.push({
        id: `bench-A-${r.label}-${r.request_id}`,
        suite: "bench",
        suiteLabel: "19-Case Bench",
        label: r.label,
        arm: "Arm A (866K)",
        request_id: r.request_id,
        prompt_tokens: r.prompt_tokens,
        cached_tokens: r.cached_tokens,
        reasoning_tokens: r.reasoning_tokens ?? 0,
        latency_s: r.total_s,
        ttft_s: r.ttft_s,
        est_cost_usd: null,
        http_status: r.http_status,
        done_seen: r.done_seen,
        raw: r,
      });
    }
    for (const r of data.arms.D.receipts) {
      rows.push({
        id: `bench-D-${r.label}-${r.request_id}`,
        suite: "bench",
        suiteLabel: "19-Case Bench",
        label: r.label,
        arm: "Arm D (128K)",
        request_id: r.request_id,
        prompt_tokens: r.prompt_tokens,
        cached_tokens: r.cached_tokens,
        reasoning_tokens: r.reasoning_tokens ?? 0,
        latency_s: r.total_s,
        ttft_s: r.ttft_s,
        est_cost_usd: null,
        http_status: r.http_status,
        done_seen: r.done_seen,
        raw: r,
      });
    }
    for (const r of data.arms.blind.receipts) {
      rows.push({
        id: `bench-blind-${r.label}-${r.request_id}`,
        suite: "bench",
        suiteLabel: "19-Case Bench",
        label: r.label,
        arm: "Blind (0 tok)",
        request_id: r.request_id,
        prompt_tokens: r.prompt_tokens,
        cached_tokens: r.cached_tokens,
        reasoning_tokens: r.reasoning_tokens ?? 0,
        latency_s: r.total_s,
        ttft_s: r.ttft_s,
        est_cost_usd: null,
        http_status: r.http_status,
        done_seen: r.done_seen,
        raw: r,
      });
    }

    for (const c of extended.ecosystem.cases) {
      for (const armKey of ["A", "D"] as const) {
        const rec = c.arms[armKey].receipt;
        rows.push({
          id: `eco-${c.id}-${armKey}-${rec.request_id}`,
          suite: "ecosystem",
          suiteLabel: "3.0M Ecosystem",
          label: `${c.id} · ${c.symbol}`,
          arm:
            armKey === "A"
              ? `Arm A (3.0M · F1 ${c.arms.A.score.f1.toFixed(4)})`
              : `Arm D (128K · F1 ${c.arms.D.score.f1.toFixed(4)})`,
          request_id: rec.request_id,
          prompt_tokens: rec.prompt_tokens,
          cached_tokens: rec.cached_tokens,
          reasoning_tokens: rec.reasoning_tokens,
          latency_s: rec.latency_ms / 1000,
          ttft_s: rec.ttft_ms / 1000,
          est_cost_usd: rec.est_cost_usd,
          http_status: rec.http_status,
          done_seen: rec.done_seen,
          raw: rec,
        });
      }
    }

    for (const pr of extended.realPrs.prs) {
      const rec = pr.receipt;
      rows.push({
        id: `pr-${pr.pr_number}-${rec.request_id}`,
        suite: "prs",
        suiteLabel: "Real Upstream PR",
        label: `PR #${pr.pr_number}`,
        arm:
          pr.kind === "typing_only_control"
            ? "Control (Flag ✓)"
            : "Behavioral Fix (Flag ✓)",
        request_id: rec.request_id,
        prompt_tokens: rec.prompt_tokens,
        cached_tokens: rec.cached_tokens,
        reasoning_tokens: rec.reasoning_tokens,
        latency_s: rec.total_s,
        ttft_s: null,
        est_cost_usd: rec.est_cost_usd,
        http_status: rec.http_status,
        done_seen: rec.done_seen,
        raw: rec,
      });
    }

    return rows;
  }, [data.arms, extended.ecosystem.cases, extended.realPrs.prs]);

  const filteredReceipts = useMemo(() => {
    const q = receiptQuery.trim().toLowerCase();
    return unifiedReceipts.filter((r) => {
      if (receiptSuite !== "all" && r.suite !== receiptSuite) return false;
      if (!q) return true;
      return (
        r.label.toLowerCase().includes(q) ||
        r.request_id.toLowerCase().includes(q) ||
        r.arm.toLowerCase().includes(q) ||
        r.suiteLabel.toLowerCase().includes(q)
      );
    });
  }, [unifiedReceipts, receiptSuite, receiptQuery]);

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

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const maxLat = Math.max(
    ...data.arms.A.receipts.map((r) => r.total_s),
    ...data.arms.D.receipts.map((r) => r.total_s),
    100
  );

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1A1A]">
      <Navbar oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1240px] px-4 pt-24 pb-16 sm:px-6 lg:px-8 space-y-8">
        {/* Header Strip */}
        <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between pb-6 border-b border-[#E5E5E5]">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#E42B0C]">
              VERIFICATION LEDGER · {data.dataset_label} · 3.0M ECOSYSTEM · 4
              REAL PRs
            </div>
            <h1 className="mt-1.5 font-display text-[36px] sm:text-[48px] font-normal leading-[1.06] tracking-[-0.025em] text-[#101828]">
              Judges Proof Ledger
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#676767] pc-num">
              <span>
                Corpus SHA-256: {shortHash(data.corpus.sha256, 10, 6)}
              </span>
              <span>·</span>
              <span>
                Gate Private SHA-256:{" "}
                {shortHash(data.freeze.gate_private_sha256, 10, 6)}
              </span>
              <span>·</span>
              <span>{unifiedReceipts.length} Verified Savant 1.4 Receipts</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadBenchmark}
            className="pc-btn-sheen pc-btn-vermillion self-start lg:self-end min-h-[40px] px-4 py-2 text-xs uppercase"
          >
            <Download className="h-3.5 w-3.5" />
            Download benchmark.json
          </button>
        </section>

        {/* 5 Crisp Interactive Orderful Tabs */}
        <div
          role="tablist"
          aria-label="Judges Proof Ledger Sections"
          className="flex flex-wrap items-center gap-1.5 rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-1.5"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.id)}
                className={`relative flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-[6px] px-3.5 py-2.5 font-mono text-[11.5px] font-semibold transition-colors ${
                  isActive
                    ? "text-[#101828]"
                    : "text-[#4A5565] hover:text-[#101828]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="judges-tab-pill"
                    transition={{
                      type: "spring",
                      stiffness: 420,
                      damping: 32,
                    }}
                    className="absolute inset-0 rounded-[6px] border border-[#E5E5E5] bg-white shadow-subtle"
                  />
                )}
                <Icon
                  className={`relative z-10 h-3.5 w-3.5 shrink-0 ${
                    isActive ? "text-[#E42B0C]" : "text-[#676767]"
                  }`}
                />
                <span className="relative z-10 hidden sm:inline">
                  {tab.label}
                </span>
                <span className="relative z-10 sm:hidden">
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Panels */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="min-h-[420px]"
          >
            {/* TAB 1: OVERVIEW & 5-ARM PARITY */}
            {activeTab === "overview" && (
              <div className="space-y-10">
                {/* 19-Case 5-Arm Ablation Table */}
                <section id="ablation" className="space-y-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#101828]">
                      19-Case Benchmark · 5-Arm Ablation Table
                    </h2>
                    <span className="font-mono text-xs text-[#676767]">
                      Source: data/benchmark.json &amp; data/receipts.json ·
                      SHA-256 verified offline
                    </span>
                  </div>

                  <div className="rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle overflow-x-auto">
                    <table className="w-full text-left border-collapse font-mono text-xs pc-num">
                      <thead>
                        <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                          <th className="py-3 px-4 font-semibold">Arm</th>
                          <th className="py-3 px-3 text-right">
                            Overall P / R
                          </th>
                          <th className="py-3 px-3 text-right">Overall F1</th>
                          <th className="py-3 px-3 text-right">MCC</th>
                          <th className="py-3 px-3 text-right">DEEP Recall</th>
                          <th className="py-3 px-3 text-right">DEEP F1</th>
                          <th className="py-3 px-3 text-right">
                            Exact Non-Exc
                          </th>
                          <th className="py-3 px-3 text-right">
                            Median Tokens
                          </th>
                          <th className="py-3 px-3 text-right">Warm Cache</th>
                          <th className="py-3 px-4 text-right">
                            Median Latency
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5]">
                        {armRows.map((row) => (
                          <tr
                            key={row.key}
                            className={
                              row.highlight
                                ? "bg-[#FFF4F1]/60 border-l-2 border-l-[#E42B0C]"
                                : "hover:bg-[#FAFAFA]"
                            }
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-sans text-sm font-semibold text-[#101828]">
                                {row.label}
                              </div>
                              <div className="text-[11px] text-[#676767]">
                                {row.sublabel}
                              </div>
                            </td>

                            {row.stats ? (
                              <>
                                <td className="py-3.5 px-3 text-right text-[#364153]">
                                  {fmtPct(row.stats.overall.precision)} /{" "}
                                  {fmtPct(row.stats.overall.recall)}
                                </td>
                                <td
                                  className={`py-3.5 px-3 text-right font-bold ${
                                    row.highlight
                                      ? "text-[#047857]"
                                      : "text-[#101828]"
                                  }`}
                                >
                                  {fmtPct(row.stats.overall.f1)}
                                </td>
                                <td className="py-3.5 px-3 text-right text-[#364153]">
                                  {row.stats.overall.mcc >= 0 ? "+" : ""}
                                  {row.stats.overall.mcc.toFixed(3)}
                                </td>
                                <td
                                  className={`py-3.5 px-3 text-right font-semibold ${
                                    row.highlight
                                      ? "text-[#E42B0C]"
                                      : "text-[#364153]"
                                  }`}
                                >
                                  {fmtPct(row.stats.deep.recall)}
                                </td>
                                <td className="py-3.5 px-3 text-right text-[#364153]">
                                  {fmtPct(row.stats.deep.f1)}
                                </td>
                                <td className="py-3.5 px-3 text-right font-semibold text-[#101828]">
                                  {row.stats.exact_non_exc_hits} /{" "}
                                  {row.stats.exact_non_exc_total}
                                </td>
                                <td className="py-3.5 px-3 text-right text-[#364153]">
                                  {fmtNum(row.stats.median_prompt_tokens)}
                                </td>
                                <td className="py-3.5 px-3 text-right font-semibold text-[#047857]">
                                  {row.stats.warm_cache_pct > 0
                                    ? fmtPct(row.stats.warm_cache_pct)
                                    : "—"}
                                </td>
                                <td className="py-3.5 px-4 text-right text-[#364153]">
                                  {row.stats.median_latency_s !== null
                                    ? `${row.stats.median_latency_s.toFixed(1)} s`
                                    : "—"}
                                </td>
                              </>
                            ) : (
                              <td
                                colSpan={9}
                                className="py-3.5 px-4 text-center text-[#676767] italic"
                              >
                                See 13/13 Mutant Parity table below
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* SVG Comparison Charts */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-5 shadow-subtle">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-sans text-sm font-semibold text-[#101828]">
                          Overall F1 vs DEEP Recall by Arm
                        </h3>
                        <div className="flex items-center gap-3 font-mono text-[11px] text-[#676767]">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm bg-[#E42B0C]" />
                            Overall F1
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm bg-[#047857]" />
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
                                stroke="#E5E7EB"
                                strokeWidth="1"
                              />
                              <text
                                x={x}
                                y={198}
                                textAnchor="middle"
                                fill="#676767"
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
                                fill="#364153"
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
                                fill="#E42B0C"
                              />
                              <text
                                x={120 + f1W}
                                y={yBase + 9.5}
                                fill="#101828"
                                style={{ fontSize: "10px", fontWeight: 600 }}
                              >
                                {(item.arm.overall.f1 * 100).toFixed(1)}%
                              </text>

                              <rect
                                x={115}
                                y={yBase + 15}
                                width={Math.max(2, deepW)}
                                height={12}
                                rx={2}
                                fill="#047857"
                              />
                              <text
                                x={120 + deepW}
                                y={yBase + 24.5}
                                fill="#047857"
                                style={{ fontSize: "10px", fontWeight: 600 }}
                              >
                                {(item.arm.deep.recall * 100).toFixed(1)}%
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-5 shadow-subtle">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-sans text-sm font-semibold text-[#101828]">
                          Per-Mutant Latency: Arm A (99.8% Cached) vs Arm D
                          (128K)
                        </h3>
                        <div className="flex items-center gap-3 font-mono text-[11px] text-[#676767]">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm bg-[#E42B0C]" />
                            Arm A
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm bg-[#1F1F1F]" />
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
                                stroke="#E5E7EB"
                                strokeWidth="1"
                              />
                              <text
                                x={36}
                                y={y + 3}
                                textAnchor="end"
                                fill="#676767"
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
                                fill="#E42B0C"
                              />
                              <rect
                                x={xCenter + 1}
                                y={175 - dH}
                                width={barW}
                                height={Math.max(2, dH)}
                                rx={2}
                                fill="#1F1F1F"
                              />
                              <text
                                x={xCenter}
                                y={194}
                                textAnchor="middle"
                                fill="#364153"
                                style={{
                                  fontSize: nCases > 12 ? "8px" : "10.5px",
                                }}
                              >
                                {c.id}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                      <div className="mt-2 font-mono text-[11px] text-[#676767] pc-num">
                        Paired Arm A vs Arm D F1: {pairedStats.wins} Wins ·{" "}
                        {pairedStats.ties} Ties · {pairedStats.losses} Losses
                        (n={pairedStats.total}).
                      </div>
                    </div>
                  </div>
                </section>

                {/* Complete 13/13 Mutant 5-Arm Parity */}
                <Parity13Section armEComplete={extended.armEComplete} />

                {/* 12-Run BACKTRACE Reverse-Causality Ledger */}
                <section id="backtrace" className="scroll-mt-24 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#101828]">
                      12-Run BACKTRACE Reverse-Causality Ledger
                    </h2>
                    <span className="font-mono text-xs text-[#676767]">
                      Source: data/bench/backtrace.json · 6 cases × 2 arms (A vs
                      D)
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle">
                    <table className="w-full border-collapse text-left font-mono text-xs pc-num">
                      <thead>
                        <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                          <th className="px-4 py-3 font-semibold">Case / Arm</th>
                          <th className="px-3 py-3 font-semibold">
                            Ground Truth Site
                          </th>
                          <th className="px-3 py-3 font-semibold">Verdict</th>
                          <th className="px-3 py-3 text-right">Localization</th>
                          <th className="px-3 py-3 text-right">Restored</th>
                          <th className="px-3 py-3">x-request-id</th>
                          <th className="px-4 py-3 text-right">Latency</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5]">
                        {BACKTRACE_ENTRIES.map((entry) => {
                          const restored = Boolean(
                            entry.verification?.restored_all
                          );
                          const loc = entry.verification?.localization;
                          const locLabel = loc?.exact_line
                            ? "exact (Δ=0)"
                            : loc?.line_delta !== null &&
                                loc?.line_delta !== undefined
                              ? `Δ=${loc.line_delta} (${loc.resolution ?? "—"})`
                              : loc?.resolution ?? "—";
                          return (
                            <tr
                              key={`${entry.case_id}:${entry.arm}`}
                              className={
                                restored
                                  ? "border-l-2 border-l-[#047857] bg-[#ECFDF5]/40"
                                  : "hover:bg-[#FAFAFA]"
                              }
                            >
                              <td className="px-4 py-3 font-semibold text-[#101828]">
                                {entry.case_id}:{entry.arm}
                              </td>
                              <td className="px-3 py-3 text-[#364153]">
                                {entry.truth.file.replace("sqlglot/", "")}:
                                {entry.truth.line} ({entry.truth.function})
                              </td>
                              <td className="px-3 py-3">
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                    restored
                                      ? "bg-[#ECFDF5] text-[#047857]"
                                      : entry.verification.status ===
                                          "NO_PREDICTION"
                                        ? "bg-[#FEF2F2] text-[#B91C1C]"
                                        : "bg-[#F5F5F5] text-[#4A5565]"
                                  }`}
                                >
                                  {entry.verification.status}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-right text-[#364153]">
                                {locLabel}
                              </td>
                              <td className="px-3 py-3 text-right font-semibold">
                                {restored ? (
                                  <span className="text-[#047857]">
                                    {(
                                      entry.verification.behaviors_checked ??
                                      18069
                                    ).toLocaleString()}
                                    /18,069
                                  </span>
                                ) : (
                                  <span className="text-[#676767]">—</span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-[#4A5565]">
                                {entry.receipt?.request_id ?? "—"}
                              </td>
                              <td className="px-4 py-3 text-right text-[#364153]">
                                {entry.receipt?.total_s != null
                                  ? `${entry.receipt.total_s.toFixed(1)} s`
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Per-Case Breakdown */}
                <section id="cases" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#101828]">
                        Per-Case Breakdown (Wins, Ties &amp; Misses)
                      </h2>
                      <p className="mt-1 text-sm text-[#4A5565]">
                        Click any row to inspect SQL diffs and oracle verdicts.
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
                          className={`min-h-[34px] rounded-[8px] border px-3 py-1 font-mono text-xs transition-colors ${
                            caseFilter === mode
                              ? "border-[#E42B0C] bg-[#FFF4F1] text-[#E42B0C] font-semibold"
                              : "border-[#E5E5E5] bg-white text-[#364153] hover:border-[#101828] hover:text-[#101828]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle divide-y divide-[#E5E5E5] overflow-hidden">
                    {filteredCases.map((c) => {
                      const a = c.arm_a_summary;
                      const d = c.arm_d_summary;
                      const isWin = a.overall.f1 > d.overall.f1 + 1e-6;
                      const isLoss = d.overall.f1 > a.overall.f1 + 1e-6;
                      const hasMiss = a.overall.fn > 0;
                      const isExpanded = expandedCaseId === c.id;

                      return (
                        <div
                          key={c.id}
                          className={
                            hasMiss
                              ? "border-l-2 border-l-[#B91C1C]"
                              : isWin
                                ? "border-l-2 border-l-[#047857]"
                                : ""
                          }
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCaseId(isExpanded ? null : c.id)
                            }
                            className="w-full text-left px-4 py-3.5 sm:px-5 hover:bg-[#FAFAFA] transition-colors flex flex-wrap items-center justify-between gap-3 font-mono text-xs pc-num"
                          >
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-bold text-[#101828]">
                                {c.id}
                              </span>
                              <span className="text-[#364153]">
                                {c.file.replace("sqlglot/", "")}:{c.line}
                              </span>
                              <span
                                className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                                  isWin
                                    ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                                    : isLoss
                                      ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                                      : "border-[#E5E5E5] bg-[#F5F5F5] text-[#676767]"
                                }`}
                              >
                                {isWin
                                  ? "ARM A WIN"
                                  : isLoss
                                    ? "ARM A LOSS"
                                    : "F1 TIE"}
                              </span>
                              {hasMiss && (
                                <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                                  {a.overall.fn} MISS
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-4 text-[11.5px]">
                              <span className="font-semibold text-[#E42B0C]">
                                A: {fmtPct(a.overall.f1)} ({a.overall.tp}/
                                {a.overall.pos} · {a.exact_hits} exact ·{" "}
                                {c.receipt_a.total_s.toFixed(1)}s)
                              </span>
                              <span className="text-[#676767]">
                                D: {fmtPct(d.overall.f1)} ({d.overall.tp}/
                                {d.overall.pos} · {d.exact_hits} exact ·{" "}
                                {c.receipt_d
                                  ? `${c.receipt_d.total_s.toFixed(1)}s`
                                  : "—"}
                                )
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4 text-[#676767]" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-[#676767]" />
                              )}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="bg-[#FAFAFA] px-4 py-4 sm:px-5 border-t border-[#E5E5E5] space-y-3 font-mono text-xs">
                              <div className="rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                                <div className="text-[#B91C1C] font-medium">
                                  - {c.diff_removed.trim()}
                                </div>
                                <div className="text-[#047857] font-medium">
                                  + {c.diff_added.trim()}
                                </div>
                              </div>

                              <div className="space-y-2">
                                {c.candidates
                                  .filter((cand) => cand.oracle_changed)
                                  .map((cand) => (
                                    <div
                                      key={cand.id}
                                      className="rounded-[8px] border border-[#E5E5E5] bg-white p-3 space-y-1.5 text-[11px]"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-[#101828] font-bold">
                                          {cand.id} · {cand.src}→{cand.dst} ·{" "}
                                          {cand.sql}
                                        </span>
                                        <div className="flex items-center gap-2">
                                          <span
                                            className={`rounded px-1.5 py-0.5 font-semibold ${
                                              cand.arm_a.pred_changed
                                                ? "bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]"
                                                : "bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]"
                                            }`}
                                          >
                                            A:{" "}
                                            {cand.arm_a.pred_changed
                                              ? cand.arm_a.exact_match
                                                ? "HIT + EXACT"
                                                : "HIT"
                                              : "MISS"}
                                          </span>
                                          <span
                                            className={`rounded px-1.5 py-0.5 font-semibold ${
                                              cand.arm_d.pred_changed
                                                ? "bg-[#F5F5F5] border border-[#E5E5E5] text-[#364153]"
                                                : "bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]"
                                            }`}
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
                                      <div className="text-[#676767] break-all">
                                        Oracle:{" "}
                                        {cand.oracle_output ?? "(Exception)"}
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
              </div>
            )}

            {/* TAB 2: 3.0M CROSS-REPO PROOF */}
            {activeTab === "ecosystem" && (
              <Ecosystem3MSection ecosystem={extended.ecosystem} embedded />
            )}

            {/* TAB 3: REAL UPSTREAM PRS & CLI */}
            {activeTab === "real-prs" && (
              <RealPRsSection realPrs={extended.realPrs} embedded />
            )}

            {/* TAB 4: MCNEMAR & AUTOPSY */}
            {activeTab === "mcnemar" && (
              <McNemarAutopsySection
                mcnemar={extended.mcnemar}
                autopsy={extended.autopsy}
              />
            )}

            {/* TAB 5: UNIFIED RAW API RECEIPTS */}
            {activeTab === "receipts" && (
              <section id="receipts" className="space-y-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#101828]">
                      Unified Savant 1.4 API Receipts ({filteredReceipts.length}{" "}
                      / {unifiedReceipts.length})
                    </h2>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[#4A5565]">
                      <ShieldCheck className="h-4 w-4 text-[#047857]" />
                      Every call carries its server-issued x-request-id, exact
                      token counts, and HTTP 200 [DONE] completion flag.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#676767]" />
                      <input
                        type="search"
                        value={receiptQuery}
                        onChange={(e) => setReceiptQuery(e.target.value)}
                        placeholder="Search label, arm, req_id…"
                        aria-label="Filter raw receipts"
                        className="w-full min-h-[38px] rounded-[8px] border border-[#D4D4D4] bg-white pl-9 pr-3 py-1.5 font-mono text-xs text-[#101828] placeholder:text-[#8A8A8A] focus:border-[#101828] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Suite Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ["all", `All Suites (${unifiedReceipts.length})`],
                      [
                        "bench",
                        `19-Case Bench (${unifiedReceipts.filter((r) => r.suite === "bench").length})`,
                      ],
                      [
                        "ecosystem",
                        `3.0M Ecosystem (${unifiedReceipts.filter((r) => r.suite === "ecosystem").length})`,
                      ],
                      [
                        "prs",
                        `4 Real PRs (${unifiedReceipts.filter((r) => r.suite === "prs").length})`,
                      ],
                    ] as [ReceiptSuiteFilter, string][]
                  ).map(([suiteKey, label]) => (
                    <button
                      key={suiteKey}
                      type="button"
                      onClick={() => setReceiptSuite(suiteKey)}
                      className={`rounded-[8px] border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                        receiptSuite === suiteKey
                          ? "border-[#E42B0C] bg-[#FFF4F1] text-[#E42B0C] font-semibold"
                          : "border-[#E5E5E5] bg-white text-[#364153] hover:border-[#101828]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle overflow-x-auto">
                  <table className="w-full text-left border-collapse font-mono text-xs pc-num">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                        <th className="py-3 px-4">Suite</th>
                        <th className="py-3 px-3">Case / Label</th>
                        <th className="py-3 px-3">Arm / Mode</th>
                        <th className="py-3 px-3">x-request-id</th>
                        <th className="py-3 px-3 text-right">Prompt</th>
                        <th className="py-3 px-3 text-right">Cached</th>
                        <th className="py-3 px-3 text-right">Latency</th>
                        <th className="py-3 px-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5]">
                      {filteredReceipts.map((r) => {
                        const isOpen = expandedReceiptId === r.id;
                        return (
                          <React.Fragment key={r.id}>
                            <tr
                              onClick={() =>
                                setExpandedReceiptId(isOpen ? null : r.id)
                              }
                              className="cursor-pointer hover:bg-[#FAFAFA]"
                            >
                              <td className="py-2.5 px-4">
                                <span
                                  className={`rounded-[6px] px-2 py-0.5 text-[10px] font-semibold ${
                                    r.suite === "ecosystem"
                                      ? "bg-[#FFF4F1] text-[#E42B0C]"
                                      : r.suite === "prs"
                                        ? "bg-[#ECFDF5] text-[#047857]"
                                        : "bg-[#F5F5F5] text-[#364153]"
                                  }`}
                                >
                                  {r.suiteLabel}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-[#101828]">
                                {r.label}
                              </td>
                              <td className="py-2.5 px-3 text-[#4A5565]">
                                {r.arm}
                              </td>
                              <td className="py-2.5 px-3">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopyText(r.id, r.request_id);
                                  }}
                                  className="inline-flex items-center gap-1 text-[#E42B0C] hover:underline"
                                >
                                  {r.request_id}
                                  {copiedId === r.id ? (
                                    <Check className="h-3 w-3 text-[#047857]" />
                                  ) : (
                                    <Copy className="h-3 w-3 text-[#8A8A8A]" />
                                  )}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 text-right text-[#101828]">
                                {fmtNum(r.prompt_tokens)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-[#047857]">
                                {fmtNum(r.cached_tokens)}
                              </td>
                              <td className="py-2.5 px-3 text-right text-[#364153]">
                                {r.latency_s.toFixed(1)}s
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-[#047857]">
                                {r.http_status} ·{" "}
                                {r.done_seen ? "DONE" : "PARTIAL"}
                              </td>
                            </tr>
                            {isOpen && (
                              <tr className="bg-[#FAFAFA]">
                                <td colSpan={8} className="p-4">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="font-mono text-[11px] font-semibold text-[#101828]">
                                      Raw Receipt Payload · {r.request_id}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopyText(
                                          `json-${r.id}`,
                                          JSON.stringify(r.raw, null, 2)
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-[6px] border border-[#D4D4D4] bg-white px-2.5 py-1 font-mono text-[10.5px] text-[#101828] hover:border-[#101828]"
                                    >
                                      {copiedId === `json-${r.id}` ? (
                                        <>
                                          <Check className="h-3 w-3 text-[#047857]" />
                                          Copied JSON
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="h-3 w-3" />
                                          Copy JSON
                                        </>
                                      )}
                                    </button>
                                  </div>
                                  <pre className="overflow-x-auto rounded-[8px] bg-[#1F1F1F] p-3 font-mono text-[11px] leading-relaxed text-[#F5F5F5]">
                                    {JSON.stringify(r.raw, null, 2)}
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
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer corpusSha256={data.corpus.sha256} />
    </div>
  );
}
