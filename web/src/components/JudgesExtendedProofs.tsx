"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, Copy, ShieldCheck } from "lucide-react";
import { ExtendedBenchData } from "@/lib/extended-data";
import { fmtNum } from "@/lib/benchmark";

interface JudgesExtendedProofsProps {
  extended: ExtendedBenchData;
}

export function JudgesExtendedProofs({ extended }: JudgesExtendedProofsProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { armEComplete, mcnemar, autopsy, ecosystem, realPrs } = extended;
  const parity = armEComplete.parity_summary_13_mutants;

  const parityRows = [
    {
      key: "A",
      label: "Arm A — Whole Compiler (866K)",
      sub: "1 cached pass · 0 tests/",
      highlight: true,
      entry: parity.A,
    },
    {
      key: "D",
      label: "Arm D — 128K BM25 + Grep",
      sub: "Lexical retrieval baseline",
      entry: parity.D,
    },
    {
      key: "E",
      label: "Arm E — Agentic Grep (13/13)",
      sub: `≤${armEComplete.arm_e_config.max_tool_calls} tool calls · ≤128K`,
      entry: parity.E,
    },
    {
      key: "blind",
      label: "Blind Control",
      sub: "Diff only · 0 repo tokens",
      entry: parity.blind,
    },
    {
      key: "coverage",
      label: "Coverage Control",
      sub: "Predicts all candidates change",
      entry: parity.coverage,
    },
  ];

  const mcnemarRows = [
    {
      cohort: "All 19 Cases (77 DEEP)",
      comp: "Arm A vs Arm D (DEEP Flips)",
      data: mcnemar.cohorts.all_19_cases.comparisons.A_vs_D.deep_flips,
    },
    {
      cohort: "All 19 Cases (130 Flips)",
      comp: "Arm A vs Arm D (All Flips)",
      data: mcnemar.cohorts.all_19_cases.comparisons.A_vs_D.all_flips,
    },
    {
      cohort: "All 19 Cases (77 DEEP)",
      comp: "Arm A vs Blind (DEEP Flips)",
      data: mcnemar.cohorts.all_19_cases.comparisons.A_vs_blind.deep_flips,
    },
    {
      cohort: "Matched 13 Mutants (75 DEEP)",
      comp: "Arm A vs Arm E (DEEP Flips)",
      data: mcnemar.cohorts.matched_13_mutants.comparisons.A_vs_E.deep_flips,
    },
    {
      cohort: "Matched 13 Mutants (90 Flips)",
      comp: "Arm A vs Arm E (All Flips)",
      data: mcnemar.cohorts.matched_13_mutants.comparisons.A_vs_E.all_flips,
    },
    {
      cohort: "Matched 13 Mutants (312 Cands)",
      comp: "Arm A vs Arm E (All Candidates)",
      data: mcnemar.cohorts.matched_13_mutants.comparisons.A_vs_E
        .all_candidates,
    },
  ];

  const copyReq = async (reqId: string) => {
    try {
      await navigator.clipboard.writeText(reqId);
      setCopiedId(reqId);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-12">
      {/* 04 · 100% 13-MUTANT 5-ARM PARITY */}
      <section id="parity-13" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-sans text-2xl font-semibold text-[#101828]">
            04 · Complete 13/13 Mutant 5-Arm Parity
          </h2>
          <span className="font-mono text-xs text-[#676767]">
            Source: web/public/data/arm_e_complete.json · M01–M13 (312
            candidates, 90 flips, 75 DEEP)
          </span>
        </div>

        <div className="overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle">
          <table className="w-full border-collapse text-left font-mono text-xs pc-num">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                <th className="px-4 py-3 font-semibold">Arm</th>
                <th className="px-3 py-3 text-right">TP / FP / FN</th>
                <th className="px-3 py-3 text-right">Overall P / R</th>
                <th className="px-3 py-3 text-right">Overall F1</th>
                <th className="px-3 py-3 text-right">MCC</th>
                <th className="px-3 py-3 text-right">DEEP Recall</th>
                <th className="px-3 py-3 text-right">DEEP F1</th>
                <th className="px-3 py-3 text-right">Total Cost</th>
                <th className="px-4 py-3 text-right">Mean Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              {parityRows.map((row) => (
                <tr
                  key={row.key}
                  className={
                    row.highlight
                      ? "border-l-2 border-l-[#E42B0C] bg-[#FFF4F1]/60"
                      : "hover:bg-[#FAFAFA]"
                  }
                >
                  <td className="px-4 py-3">
                    <div className="font-sans text-sm font-semibold text-[#101828]">
                      {row.label}
                    </div>
                    <div className="text-[11px] text-[#676767]">{row.sub}</div>
                  </td>
                  <td className="px-3 py-3 text-right text-[#364153]">
                    {row.entry.overall.tp} / {row.entry.overall.fp} /{" "}
                    {row.entry.overall.fn}
                  </td>
                  <td className="px-3 py-3 text-right text-[#364153]">
                    {(row.entry.overall.precision * 100).toFixed(1)}% /{" "}
                    {(row.entry.overall.recall * 100).toFixed(1)}%
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-bold ${
                      row.highlight ? "text-[#E42B0C]" : "text-[#101828]"
                    }`}
                  >
                    {row.entry.overall.f1.toFixed(4)}
                  </td>
                  <td className="px-3 py-3 text-right text-[#364153]">
                    {row.entry.overall.mcc.toFixed(4)}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-[#101828]">
                    {(row.entry.deep.recall * 100).toFixed(1)}%
                  </td>
                  <td className="px-3 py-3 text-right text-[#364153]">
                    {row.entry.deep.f1.toFixed(4)}
                  </td>
                  <td className="px-3 py-3 text-right text-[#364153]">
                    ${row.entry.total_est_cost_usd.toFixed(3)}
                  </td>
                  <td className="px-4 py-3 text-right text-[#364153]">
                    {row.entry.mean_latency_s.toFixed(1)} s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 05 · EXACT TWO-SIDED MCNEMAR SIGNIFICANCE TABLE */}
      <section id="mcnemar" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-sans text-2xl font-semibold text-[#101828]">
            05 · Exact Two-Sided McNemar Significance
          </h2>
          <span className="font-mono text-xs text-[#676767]">
            Source: web/public/data/stats_mcnemar.json · Exact binomial tail on
            discordant pairs (b, c)
          </span>
        </div>

        <div className="overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle">
          <table className="w-full border-collapse text-left font-mono text-xs pc-num">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                <th className="px-4 py-3 font-semibold">Cohort</th>
                <th className="px-3 py-3 font-semibold">Comparison</th>
                <th className="px-3 py-3 text-right">Arm A Correct</th>
                <th className="px-3 py-3 text-right">Comparator</th>
                <th className="px-3 py-3 text-right">Discordant (b / c)</th>
                <th className="px-3 py-3 text-right">Delta</th>
                <th className="px-4 py-3 text-right">Exact Two-Sided p</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              {mcnemarRows.map((row) => (
                <tr key={row.comp + row.cohort} className="hover:bg-[#FAFAFA]">
                  <td className="px-4 py-3 text-[#4A5565]">{row.cohort}</td>
                  <td className="px-3 py-3 font-sans text-xs font-semibold text-[#101828]">
                    {row.comp}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-[#101828]">
                    {row.data.arm_a_correct}/{row.data.n_items} (
                    {(row.data.arm_a_rate * 100).toFixed(1)}%)
                  </td>
                  <td className="px-3 py-3 text-right text-[#4A5565]">
                    {row.data.comparator_correct}/{row.data.n_items} (
                    {(row.data.comparator_rate * 100).toFixed(1)}%)
                  </td>
                  <td className="px-3 py-3 text-right text-[#364153]">
                    b={row.data.b_arm_a_only} / c={row.data.c_comparator_only}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-[#047857]">
                    +{row.data.diff_pts.toFixed(2)} pts
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-[#E42B0C]">
                    p = {row.data.p_sci}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 06 · HONEST FAILURE AUTOPSY (M13 & M10) */}
      <section id="autopsy" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-sans text-2xl font-semibold text-[#101828]">
            06 · Honest Failure Autopsy (M13 &amp; M10)
          </h2>
          <span className="font-mono text-xs text-[#676767]">
            Source: web/public/data/failure_autopsy.json · Receipt-grounded
            disclosure
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {(["M13", "M10"] as const).map((cid) => {
            const c = autopsy.cases[cid];
            if (!c) return null;
            const armA = c.arms.A;
            const armD = c.arms.D;
            const armE = c.arms.E;
            const isM13 = cid === "M13";
            return (
              <div
                key={cid}
                className="rounded-[8px] border border-[#E5E5E5] bg-white p-5 shadow-subtle space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#E42B0C]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {cid} · {c.file}:{c.line} ({c.function})
                    </div>
                    <div className="mt-1 font-sans text-xs text-[#4A5565]">
                      {isM13
                        ? "Complete Arm A false-negative miss (0/9 flips detected; Arm D & E caught 2/9)."
                        : "10/10 ParseError flips detected (1.0000 F1), but 0/10 exact string matches due to column-offset formatting; BACKTRACE timed out."}
                    </div>
                  </div>
                  <span className="rounded-[6px] bg-[#F5F5F5] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#364153]">
                    {c.n_flips} flips · {c.n_deep_flips} DEEP
                  </span>
                </div>

                <pre className="overflow-x-auto rounded-[8px] bg-[#1F1F1F] p-3 font-mono text-[10.5px] leading-relaxed text-[#F5F5F5]">
                  {c.diff}
                </pre>

                <div className="grid grid-cols-3 gap-2 font-mono text-[11px] pc-num">
                  {[
                    { label: "Arm A", m: armA },
                    { label: "Arm D", m: armD },
                    { label: "Arm E", m: armE },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-2.5"
                    >
                      <div className="font-semibold text-[#101828]">
                        {item.label}
                      </div>
                      <div className="mt-1 text-[#4A5565]">
                        F1: {item.m.f1.toFixed(4)}
                      </div>
                      <div className="text-[#4A5565]">
                        TP/FN: {item.m.tp}/{item.m.fn}
                      </div>
                      <div className="text-[#4A5565]">
                        Exact: {item.m.exact_hits}/{item.m.exact_total}
                      </div>
                    </div>
                  ))}
                </div>

                {armA.receipt?.request_id && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5E5] pt-3 font-mono text-[11px] text-[#4A5565] pc-num">
                    <span>
                      Arm A receipt:{" "}
                      <strong className="text-[#101828]">
                        {armA.receipt.request_id}
                      </strong>
                    </span>
                    <span>
                      {fmtNum(armA.receipt.prompt_tokens ?? 0)} tok ·{" "}
                      {(armA.receipt.total_s ?? 0).toFixed(1)} s
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 07 · COMPACT 3.0M CROSS-REPO & POST-CUTOFF PR RECEIPTS LEDGER */}
      <section id="extended-receipts" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-sans text-2xl font-semibold text-[#101828]">
            07 · 3.0M Cross-Repo &amp; Post-Cutoff PR Receipts
          </h2>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#047857]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Every request_id verified HTTP 200 · [DONE]
          </span>
        </div>

        <div className="overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle">
          <table className="w-full border-collapse text-left font-mono text-xs pc-num">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                <th className="px-4 py-3 font-semibold">Suite / Case</th>
                <th className="px-3 py-3 font-semibold">Arm / Mode</th>
                <th className="px-3 py-3 font-semibold">x-request-id</th>
                <th className="px-3 py-3 text-right">Prompt Tokens</th>
                <th className="px-3 py-3 text-right">Cached Tokens</th>
                <th className="px-3 py-3 text-right">Latency</th>
                <th className="px-4 py-3 text-right">Est. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              {ecosystem.cases.flatMap((c) =>
                (["A", "D"] as const).map((armKey) => {
                  const rec = c.arms[armKey].receipt;
                  return (
                    <tr
                      key={`${c.id}-${armKey}`}
                      className={
                        armKey === "A"
                          ? "bg-[#FFF4F1]/40 hover:bg-[#FFF4F1]/70"
                          : "hover:bg-[#FAFAFA]"
                      }
                    >
                      <td className="px-4 py-2.5 font-semibold text-[#101828]">
                        3.0M Eco · {c.id} ({c.symbol})
                      </td>
                      <td className="px-3 py-2.5 text-[#4A5565]">
                        Arm {armKey} (F1 {c.arms[armKey].score.f1.toFixed(4)})
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => copyReq(rec.request_id)}
                          className="inline-flex items-center gap-1 text-[#E42B0C] hover:underline"
                        >
                          {rec.request_id}
                          {copiedId === rec.request_id ? (
                            <Check className="h-3 w-3 text-[#047857]" />
                          ) : (
                            <Copy className="h-3 w-3 text-[#8A8A8A]" />
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-right text-[#101828]">
                        {fmtNum(rec.prompt_tokens)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-[#047857]">
                        {fmtNum(rec.cached_tokens)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[#364153]">
                        {(rec.latency_ms / 1000).toFixed(1)} s
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#364153]">
                        ${rec.est_cost_usd.toFixed(4)}
                      </td>
                    </tr>
                  );
                })
              )}
              {realPrs.prs.map((pr) => (
                <tr key={pr.pr_number} className="hover:bg-[#FAFAFA]">
                  <td className="px-4 py-2.5 font-semibold text-[#101828]">
                    Post-Cutoff · PR #{pr.pr_number}
                  </td>
                  <td className="px-3 py-2.5 text-[#4A5565]">
                    {pr.kind === "typing_only_control"
                      ? "Control (Flag ✓)"
                      : "Behavioral Fix (Flag ✓)"}
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => copyReq(pr.receipt.request_id)}
                      className="inline-flex items-center gap-1 text-[#E42B0C] hover:underline"
                    >
                      {pr.receipt.request_id}
                      {copiedId === pr.receipt.request_id ? (
                        <Check className="h-3 w-3 text-[#047857]" />
                      ) : (
                        <Copy className="h-3 w-3 text-[#8A8A8A]" />
                      )}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#101828]">
                    {fmtNum(pr.receipt.prompt_tokens)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-[#047857]">
                    {fmtNum(pr.receipt.cached_tokens)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#364153]">
                    {pr.receipt.total_s.toFixed(1)} s
                  </td>
                  <td className="px-4 py-2.5 text-right text-[#364153]">
                    ${pr.receipt.est_cost_usd.toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
