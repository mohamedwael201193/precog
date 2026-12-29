"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import {
  ArmECompleteData,
  FailureAutopsyData,
  StatsMcNemarData,
} from "@/lib/extended-data";
import errata from "../../public/data/errata_stats.json";
import { fmtNum } from "@/lib/benchmark";

export function Parity13Section({
  armEComplete,
}: {
  armEComplete: ArmECompleteData;
}) {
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

  return (
    <section id="parity-13" className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#101828]">
          Complete 13/13 Mutant 5-Arm Parity
        </h2>
        <span className="font-mono text-xs text-[#676767]">
          Source: arm_e_complete.json · M01–M13 (312 candidates, 90 flips, 75
          DEEP)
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
  );
}

export function McNemarAutopsySection({
  mcnemar,
  autopsy,
}: {
  mcnemar: StatsMcNemarData;
  autopsy: FailureAutopsyData;
}) {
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

  const t = errata.case_level_sign_tests;
  const caseRows = [
    { comp: "Arm A vs Arm D (128K retrieval)", s: t.A_vs_D, cohort: "All 19 cases" },
    { comp: "Arm A vs Arm E (agentic grep)", s: t.A_vs_E_13, cohort: "13 mutants" },
    { comp: "Arm A vs Blind (no repository)", s: t.A_vs_blind, cohort: "All 19 cases" },
    { comp: "Arm A vs Arm D (128K retrieval)", s: t.A_vs_D_reverts, cohort: "6 historical reverts" },
    { comp: "Arm A vs Blind (no repository)", s: t.A_vs_blind_reverts, cohort: "6 historical reverts" },
  ];
  const groups = [
    { name: "Synthetic mutants", g: errata.groups.mutants },
    { name: "Historical reverts", g: errata.groups.reverts },
  ];

  return (
    <div className="space-y-10">
      <section id="mcnemar" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#101828]">
            Case-Level Sign Tests
          </h2>
          <span className="font-mono text-xs text-[#676767]">
            Source: errata_stats.json · Exact two-sided sign test on per-case F1
          </span>
        </div>
        <div className="overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle">
          <table className="w-full border-collapse text-left font-mono text-xs pc-num">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                <th className="px-4 py-3 font-semibold">Cohort</th>
                <th className="px-3 py-3 font-semibold">Comparison</th>
                <th className="px-3 py-3 text-right">Wins / Losses / Ties</th>
                <th className="px-4 py-3 text-right">Exact Two-Sided p</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              {caseRows.map((row) => (
                <tr key={row.comp + row.cohort}>
                  <td className="px-4 py-3 text-[#4A5565]">{row.cohort}</td>
                  <td className="px-3 py-3 font-sans text-xs font-semibold text-[#101828]">{row.comp}</td>
                  <td className="px-3 py-3 text-right text-[#101828]">{row.s.display}</td>
                  <td className="px-4 py-3 text-right font-bold text-[#101828]">p = {row.s.p_display}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle">
          <table className="w-full border-collapse text-left font-mono text-xs pc-num">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                <th className="px-4 py-3 font-semibold">Group</th>
                <th className="px-3 py-3 text-right">Arm A caught</th>
                <th className="px-3 py-3 text-right">Arm D caught</th>
                <th className="px-4 py-3 text-right">Blind caught</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              {groups.map(({ name, g }) => (
                <tr key={name}>
                  <td className="px-4 py-3 text-[#4A5565]">{name} ({g.cases})</td>
                  <td className="px-3 py-3 text-right">{g.A.tp}/{g.flips}</td>
                  <td className="px-3 py-3 text-right">{g.D.tp}/{g.flips}</td>
                  <td className="px-4 py-3 text-right">{g.blind.tp}/{g.flips} ({g.blind.fp} FP)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Per-flip McNemar table, kept for reference */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#101828]">
            Per-Flip McNemar (reference only)
          </h2>
          <span className="font-mono text-xs text-[#676767]">
            Source: stats_mcnemar.json · Exact binomial tail on discordant pairs
            (b, c)
          </span>
        </div>
        <p className="text-sm leading-relaxed text-[#4A5565]">
          These tests treat flips from the same case as independent, so they
          overstate the evidence. {errata.per_flip_mcnemar.top_cases.join(" and ")}{" "}
          supply {errata.per_flip_mcnemar.top_cases_deep_a_only} of the{" "}
          {errata.per_flip_mcnemar.deep_a_only} DEEP flips only Arm A caught
          against Arm D.
        </p>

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
                  <td className="px-4 py-3 text-right text-[#4A5565]">
                    p = {row.data.p_sci}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Honest Failure Autopsy (M13 & M10) */}
      <section id="autopsy" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#101828]">
            Honest Failure Autopsy (M13 &amp; M10)
          </h2>
          <span className="font-mono text-xs text-[#676767]">
            Source: failure_autopsy.json · Receipt-grounded disclosure
          </span>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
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
                className="flex min-w-0 flex-col justify-between rounded-[8px] border border-[#E5E5E5] bg-white p-5 shadow-subtle gap-4"
              >
                <div className="min-w-0 space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-[#E5E5E5] pb-3 lg:min-h-[82px]">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#E42B0C] break-all">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {cid} · {c.file}:{c.line} ({c.function})
                        </span>
                      </div>
                      <div className="mt-1 font-sans text-xs leading-relaxed text-[#4A5565]">
                        {isM13
                          ? "Complete Arm A false-negative miss (0/9 flips detected; Arm D & E caught 2/9)."
                          : "10/10 ParseError flips detected (1.0000 F1), but 0/10 exact string matches due to column-offset formatting; BACKTRACE timed out."}
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-[6px] bg-[#F5F5F5] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#364153]">
                      {c.n_flips} flips · {c.n_deep_flips} DEEP
                    </span>
                  </div>

                  <pre className="max-w-full min-w-0 overflow-x-auto whitespace-pre-wrap break-words rounded-[8px] bg-[#1F1F1F] p-3 font-mono text-[10.5px] leading-relaxed text-[#F5F5F5]">
                    {c.diff}
                  </pre>
                </div>

                <div className="space-y-4">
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
                      <span className="truncate">
                        Arm A receipt:{" "}
                        <strong className="text-[#101828]">
                          {armA.receipt.request_id}
                        </strong>
                      </span>
                      <span className="shrink-0">
                        {fmtNum(armA.receipt.prompt_tokens ?? 0)} tok ·{" "}
                        {(armA.receipt.total_s ?? 0).toFixed(1)} s
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
