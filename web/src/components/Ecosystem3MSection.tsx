"use client";

import React, { useState } from "react";
import { Check, Copy, FileCode2, Layers, ShieldCheck } from "lucide-react";
import { Ecosystem3MData } from "@/lib/extended-data";
import { fmtNum, shortHash } from "@/lib/benchmark";

interface Ecosystem3MSectionProps {
  ecosystem: Ecosystem3MData;
  embedded?: boolean;
}

export function Ecosystem3MSection({
  ecosystem,
  embedded = false,
}: Ecosystem3MSectionProps) {
  const [selectedId, setSelectedId] = useState<string>(
    ecosystem.cases[0]?.id ?? "E01"
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeCase =
    ecosystem.cases.find((c) => c.id === selectedId) ?? ecosystem.cases[0];

  const ecoA = ecosystem.summary.arm_A;
  const ecoD = ecosystem.summary.arm_D;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const actualSet = new Set(activeCase.actual_failing_tests);
  const aPredSet = new Set(activeCase.arms.A.score.predicted_failing_tests);
  const dPredSet = new Set(activeCase.arms.D.score.predicted_failing_tests);
  const unionTests = Array.from(
    new Set([
      ...activeCase.actual_failing_tests,
      ...activeCase.arms.A.score.predicted_failing_tests,
      ...activeCase.arms.D.score.predicted_failing_tests,
    ])
  ).sort();

  return (
    <section
      id="ecosystem-3m"
      className={
        embedded ? "bg-transparent" : "border-t border-[#E5E5E5] bg-[#FFFFFF] py-20"
      }
    >
      <div
        className={
          embedded ? "" : "mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8"
        }
      >
        {/* Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[740px]">
            <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#D4D4D4] bg-[#F5F5F5] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#4A5565]">
              <Layers className="h-3.5 w-3.5 text-[#E42B0C]" />
              3.0M-TOKEN CROSS-REPO DEMONSTRATION
            </div>
            <h2 className="mt-4 font-display text-[36px] sm:text-[48px] font-light leading-[1.1] tracking-[-0.025em] text-[#101828]">
              Predict downstream{" "}
              <span className="font-normal">sqlmesh</span> test failures from an
              upstream <span className="font-normal">sqlglot</span> diff.
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[#4A5565]">
              Both repositories packed verbatim into one{" "}
              <strong className="font-medium text-[#101828]">
                {fmtNum(ecoA.avg_prompt_tokens)}-token
              </strong>{" "}
              SubQ Savant 1.4 prefix ({ecosystem.corpus.total_files} Python
              files: {ecosystem.corpus.counts["sqlglot/sqlglot"]} sqlglot +{" "}
              {ecosystem.corpus.counts["sqlmesh/sqlmesh"]} sqlmesh +{" "}
              {ecosystem.corpus.counts["sqlmesh/tests"]} sqlmesh tests). Graded
              against real{" "}
              <code className="rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#101828]">
                pytest
              </code>{" "}
              execution ({ecosystem.baseline_pytest.total_tests}/
              {ecosystem.baseline_pytest.passed} baseline passing).
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-[#4A5565]">
              A demonstration on {ecoA.cases} curated mutations. Both arms chose
              from the fixed list of {ecosystem.baseline_pytest.total_tests}{" "}
              tests, the test files were in the full prompt, and the retrieval
              query included the test names. Full context cost $
              {ecoA.total_est_cost_usd.toFixed(4)} in total against $
              {ecoD.total_est_cost_usd.toFixed(4)}.
            </p>
          </div>

          <div className="rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-3 font-mono text-[11px] text-[#4A5565] pc-num">
            <div>
              Upstream:{" "}
              <span className="font-semibold text-[#101828]">
                {ecosystem.repos.upstream.repo}
              </span>{" "}
              @ {ecosystem.repos.upstream.commit.slice(0, 8)}
            </div>
            <div className="mt-1">
              Downstream:{" "}
              <span className="font-semibold text-[#101828]">
                {ecosystem.repos.downstream.repo}
              </span>{" "}
              @ {ecosystem.repos.downstream.commit.slice(0, 8)}
            </div>
            <div className="mt-1">
              Corpus SHA-256:{" "}
              <span className="text-[#101828]">
                {shortHash(ecosystem.corpus.sha256, 10, 6)}
              </span>
            </div>
          </div>
        </div>

        {/* Arm A vs Arm D Comparison Table */}
        <div className="mt-8 overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-white shadow-subtle">
          <table className="w-full border-collapse text-left font-mono text-xs pc-num">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565]">
                <th className="px-4 py-3 font-semibold">Arm</th>
                <th className="px-3 py-3 text-right">Avg Prompt Tokens</th>
                <th className="px-3 py-3 text-right">TP / FP / FN</th>
                <th className="px-3 py-3 text-right">Micro P / R</th>
                <th className="px-3 py-3 text-right">Micro F1</th>
                <th className="px-3 py-3 text-right">Exact Match</th>
                <th className="px-3 py-3 text-right">Warm Cache</th>
                <th className="px-3 py-3 text-right">Avg Latency</th>
                <th className="px-4 py-3 text-right">Total Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              <tr className="border-l-2 border-l-[#E42B0C] bg-[#FFF4F1]/60">
                <td className="px-4 py-3.5">
                  <div className="font-sans text-sm font-semibold text-[#101828]">
                    Arm A — Whole-Ecosystem (3.0M)
                  </div>
                  <div className="text-[11px] text-[#4A5565]">
                    {ecosystem.corpus.total_files} files · 1 cached prefix
                  </div>
                </td>
                <td className="px-3 py-3.5 text-right font-semibold text-[#101828]">
                  {fmtNum(ecoA.avg_prompt_tokens)}
                </td>
                <td className="px-3 py-3.5 text-right text-[#101828]">
                  {ecoA.tp} / {ecoA.fp} / {ecoA.fn}
                </td>
                <td className="px-3 py-3.5 text-right text-[#101828]">
                  {(ecoA.micro_precision * 100).toFixed(1)}% /{" "}
                  {(ecoA.micro_recall * 100).toFixed(1)}%
                </td>
                <td className="px-3 py-3.5 text-right text-sm font-bold text-[#E42B0C]">
                  {ecoA.micro_f1.toFixed(4)}
                </td>
                <td className="px-3 py-3.5 text-right font-semibold text-[#047857]">
                  {ecoA.exact_matches}/{ecoA.cases} (
                  {(ecoA.exact_match_rate * 100).toFixed(0)}%)
                </td>
                <td className="px-3 py-3.5 text-right font-semibold text-[#101828]">
                  {(ecoA.warm_calls_cache_hit_rate * 100).toFixed(2)}%
                </td>
                <td className="px-3 py-3.5 text-right text-[#101828]">
                  {(ecoA.avg_latency_ms / 1000).toFixed(1)} s
                </td>
                <td className="px-4 py-3.5 text-right text-[#101828]">
                  ${ecoA.total_est_cost_usd.toFixed(4)}
                </td>
              </tr>
              <tr className="hover:bg-[#FAFAFA]">
                <td className="px-4 py-3.5">
                  <div className="font-sans text-sm font-semibold text-[#101828]">
                    Arm D — 128K BM25 Retrieval
                  </div>
                  <div className="text-[11px] text-[#4A5565]">
                    Lexical top-k files capped at 128K
                  </div>
                </td>
                <td className="px-3 py-3.5 text-right text-[#4A5565]">
                  {fmtNum(ecoD.avg_prompt_tokens)}
                </td>
                <td className="px-3 py-3.5 text-right text-[#4A5565]">
                  {ecoD.tp} / {ecoD.fp} / {ecoD.fn}
                </td>
                <td className="px-3 py-3.5 text-right text-[#4A5565]">
                  {(ecoD.micro_precision * 100).toFixed(1)}% /{" "}
                  {(ecoD.micro_recall * 100).toFixed(1)}%
                </td>
                <td className="px-3 py-3.5 text-right text-sm font-semibold text-[#101828]">
                  {ecoD.micro_f1.toFixed(4)}
                </td>
                <td className="px-3 py-3.5 text-right text-[#4A5565]">
                  {ecoD.exact_matches}/{ecoD.cases} (
                  {(ecoD.exact_match_rate * 100).toFixed(1)}%)
                </td>
                <td className="px-3 py-3.5 text-right text-[#4A5565]">
                  {(ecoD.warm_calls_cache_hit_rate * 100).toFixed(1)}%
                </td>
                <td className="px-3 py-3.5 text-right text-[#4A5565]">
                  {(ecoD.avg_latency_ms / 1000).toFixed(1)} s
                </td>
                <td className="px-4 py-3.5 text-right text-[#4A5565]">
                  ${ecoD.total_est_cost_usd.toFixed(4)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Per-Case Interactive Inspector (E01, E02, E03) */}
        <div className="mt-8 rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {ecosystem.cases.map((c) => {
                const active = c.id === activeCase.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`rounded-[8px] border px-4 py-2 font-mono text-xs transition-colors ${
                      active
                        ? "border-[#E42B0C] bg-[#E42B0C] text-white font-semibold"
                        : "border-[#D4D4D4] bg-white text-[#101828] hover:border-[#101828]"
                    }`}
                  >
                    {c.id} · {c.symbol} ({c.n_flips} flips)
                  </button>
                );
              })}
            </div>
            <div className="font-mono text-[11px] text-[#4A5565] pc-num">
              pytest oracle: {activeCase.n_flips} failing tests in{" "}
              {activeCase.pytest_elapsed_s.toFixed(2)} s
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Diff & Receipt Verification */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.03em] text-[#4A5565]">
                  <FileCode2 className="h-3.5 w-3.5 text-[#E42B0C]" />
                  Curated Mutation · {activeCase.rel}:{activeCase.line_hint}
                </div>
                <div className="mt-1.5 font-sans text-sm font-semibold text-[#101828]">
                  {activeCase.title}
                </div>
                <pre className="mt-3 overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-[#1F1F1F] p-3 font-mono text-[11px] leading-relaxed text-[#F5F5F5]">
                  {activeCase.diff}
                </pre>
              </div>

              {/* Verified Receipts Card */}
              <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.03em] text-[#101828]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
                    Frozen Savant 1.4 Receipts ({activeCase.id})
                  </span>
                </div>

                {(["A", "D"] as const).map((armKey) => {
                  const rec = activeCase.arms[armKey].receipt;
                  const score = activeCase.arms[armKey].score;
                  const isA = armKey === "A";
                  return (
                    <div
                      key={armKey}
                      className={`rounded-[8px] border p-3 font-mono text-[11px] pc-num ${
                        isA
                          ? "border-[#FECBC0] bg-[#FFF4F1]/50"
                          : "border-[#E5E5E5] bg-[#F5F5F5]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#101828]">
                          Arm {armKey} · F1 {score.f1.toFixed(4)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(rec.request_id, rec.request_id)
                          }
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[#D4D4D4] bg-white px-2 py-0.5 text-[10px] text-[#364153] hover:border-[#101828]"
                        >
                          {copiedId === rec.request_id ? (
                            <Check className="h-3 w-3 text-[#047857]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {rec.request_id}
                        </button>
                      </div>
                      <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[#4A5565]">
                        <span>
                          prompt: {fmtNum(rec.prompt_tokens)} tok
                        </span>
                        <span>
                          cached: {fmtNum(rec.cached_tokens)} (
                          {(rec.cache_hit_rate * 100).toFixed(2)}%)
                        </span>
                        <span>
                          latency: {(rec.latency_ms / 1000).toFixed(1)} s
                        </span>
                        <span>cost: ${rec.est_cost_usd.toFixed(4)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Per-Test Oracle vs Arm A vs Arm D Matrix */}
            <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.03em] text-[#101828]">
                  Downstream sqlmesh Test Predictions ({unionTests.length}{" "}
                  tests)
                </div>
                <div className="font-mono text-[11px] text-[#4A5565] pc-num">
                  Arm A: {activeCase.arms.A.score.tp} TP /{" "}
                  {activeCase.arms.A.score.fp} FP / {activeCase.arms.A.score.fn}{" "}
                  FN · Arm D: {activeCase.arms.D.score.tp} TP /{" "}
                  {activeCase.arms.D.score.fp} FP / {activeCase.arms.D.score.fn}{" "}
                  FN
                </div>
              </div>

              <div className="mt-3 divide-y divide-[#E5E5E5]">
                {unionTests.map((t) => {
                  const isTruth = actualSet.has(t);
                  const aHit = aPredSet.has(t);
                  const dHit = dPredSet.has(t);
                  const badge = (pred: boolean, truth: boolean) => {
                    if (pred && truth)
                      return (
                        <span className="rounded-[6px] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
                          TP
                        </span>
                      );
                    if (pred && !truth)
                      return (
                        <span className="rounded-[6px] bg-[#FFF4F1] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#E42B0C]">
                          FP
                        </span>
                      );
                    if (!pred && truth)
                      return (
                        <span className="rounded-[6px] bg-[#FEF2F2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B91C1C]">
                          FN
                        </span>
                      );
                    return (
                      <span className="rounded-[6px] bg-[#F5F5F5] px-2 py-0.5 font-mono text-[10px] text-[#676767]">
                        TN
                      </span>
                    );
                  };
                  return (
                    <div
                      key={t}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <code className="break-all font-mono text-[11px] text-[#101828]">
                        {t}
                      </code>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[10px] text-[#676767]">
                          Oracle: {isTruth ? "FAIL" : "PASS"}
                        </span>
                        <span className="font-mono text-[10px] text-[#676767]">
                          A:
                        </span>
                        {badge(aHit, isTruth)}
                        <span className="font-mono text-[10px] text-[#676767]">
                          D:
                        </span>
                        {badge(dHit, isTruth)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
