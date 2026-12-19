"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Play,
  RotateCcw,
} from "lucide-react";
import { BenchmarkData, PrecogCandidate } from "@/lib/types";
import { fmtNum } from "@/lib/benchmark";
import { DialectWheel } from "./DialectWheel";
import { ShearToggle } from "./ShearToggle";
import { JudgeTour, TOUR_STEPS } from "./JudgeTour";
import {
  GlyphExact,
  GlyphHit,
  GlyphMiss,
  GlyphNoPath,
} from "./StatusGlyphs";

type FilterMode = "all" | "deep" | "flips" | "decoys";
type CaseGroup = "all" | "mutants" | "reverts";

interface InteractiveWorkbenchSectionProps {
  data: BenchmarkData;
}

export function InteractiveWorkbenchSection({
  data,
}: InteractiveWorkbenchSectionProps) {
  const defaultCase = data.cases.find((c) => c.id === "M02") ?? data.cases[0];

  const [caseGroup, setCaseGroup] = useState<CaseGroup>("all");
  const [activeCaseId, setActiveCaseId] = useState<string>(defaultCase.id);
  const [sheared, setSheared] = useState<boolean>(false);
  const [metricScope, setMetricScope] = useState<"case" | "aggregate">("case");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [selectedDialect, setSelectedDialect] = useState<string | null>(null);
  const [expandedCandId, setExpandedCandId] = useState<string | null>(null);

  // Oracle Action Theatre state
  const [oracleRunning, setOracleRunning] = useState<boolean>(false);
  const [oracleStage, setOracleStage] = useState<number>(-1);
  const [oracleElapsed, setOracleElapsed] = useState<number>(0);
  const [oracleStamped, setOracleStamped] = useState<boolean>(false);

  // 6-Step Judge Tour state
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [tourStep, setTourStep] = useState<number>(0);

  const timersRef = useRef<number[]>([]);

  const visibleCases = useMemo(() => {
    if (caseGroup === "mutants")
      return data.cases.filter((c) => c.kind === "mutant");
    if (caseGroup === "reverts")
      return data.cases.filter((c) => c.kind === "real_revert");
    return data.cases;
  }, [data.cases, caseGroup]);

  const activeCase = useMemo(
    () => data.cases.find((c) => c.id === activeCaseId) ?? data.cases[0],
    [data.cases, activeCaseId]
  );

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const oracleStages = useMemo(
    () => [
      "1. Apply 1-line diff",
      `2. Execute ${fmtNum(data.corpus.oracle_cases)} SQL`,
      "3. Diff vs HEAD",
      "4. Stamp verdicts",
    ],
    [data.corpus.oracle_cases]
  );

  const handleSelectCase = (id: string) => {
    clearTimers();
    setActiveCaseId(id);
    setSelectedDialect(null);
    setExpandedCandId(null);
    setOracleRunning(false);
    setOracleStage(-1);
    setOracleElapsed(0);
    setOracleStamped(false);
  };

  const runOracleReplay = () => {
    clearTimers();
    setOracleRunning(true);
    setOracleStamped(false);
    setOracleStage(0);
    setOracleElapsed(0.2);

    const schedule: [number, () => void][] = [
      [
        320,
        () => {
          setOracleStage(1);
          setOracleElapsed(1.4);
        },
      ],
      [
        760,
        () => {
          setOracleStage(2);
          setOracleElapsed(3.2);
        },
      ],
      [
        1180,
        () => {
          setOracleStage(3);
          setOracleElapsed(data.corpus.oracle_runtime_s);
        },
      ],
      [
        1500,
        () => {
          setOracleRunning(false);
          setOracleStamped(true);
        },
      ],
    ];
    for (const [ms, fn] of schedule) {
      timersRef.current.push(window.setTimeout(fn, ms));
    }
  };

  const applyTourStep = (idx: number) => {
    setTourStep(idx);
    const step = TOUR_STEPS[idx];
    if (!step) return;
    if (step.action.selectCaseId && step.action.selectCaseId !== activeCaseId) {
      handleSelectCase(step.action.selectCaseId);
    }
    if (step.action.setSheared !== undefined) {
      setSheared(step.action.setSheared);
    }
    if (step.action.triggerOracle) {
      runOracleReplay();
    }
    if (step.action.scrollToId) {
      const el = document.getElementById(step.action.scrollToId);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const filteredCandidates = useMemo(() => {
    return activeCase.candidates.filter((c) => {
      if (selectedDialect) {
        const normDst = (c.dst ?? "").split(",")[0].trim() || "base";
        const normSrc = (c.src ?? "").split(",")[0].trim() || "base";
        if (normDst !== selectedDialect && normSrc !== selectedDialect) {
          return false;
        }
      }
      if (filterMode === "deep") return c.is_deep;
      if (filterMode === "flips") return c.oracle_changed;
      if (filterMode === "decoys") return c.is_coverage_decoy;
      return true;
    });
  }, [activeCase.candidates, filterMode, selectedDialect]);

  const renderVerdictBadge = (c: PrecogCandidate) => {
    const pred = sheared ? c.arm_d : c.arm_a;

    if (!oracleStamped) {
      if (sheared && c.oracle_changed && !pred.pred_changed) {
        return (
          <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#676767]">
            <GlyphNoPath className="h-3 w-3" />
            NO LEXICAL PATH
          </span>
        );
      }
      if (pred.pred_changed) {
        return (
          <span className="inline-flex items-center rounded-[6px] border border-[#FECBC0] bg-[#FFF4F1] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#E42B0C]">
            PREDICTED FLIP
          </span>
        );
      }
      return (
        <span className="inline-flex items-center rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-[10px] text-[#676767]">
          PREDICTED SAFE
        </span>
      );
    }

    if (c.oracle_changed && pred.pred_changed) {
      return (
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#047857]">
            <GlyphHit className="h-3 w-3" />
            HIT
          </span>
          {pred.exact_match && (
            <span className="inline-flex items-center gap-0.5 rounded-[6px] bg-[#047857] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
              <GlyphExact className="h-3 w-3" />
              EXACT
            </span>
          )}
        </div>
      );
    }
    if (c.oracle_changed && !pred.pred_changed) {
      return sheared ? (
        <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B91C1C]">
          <GlyphNoPath className="h-3 w-3" />
          MISS · NO PATH
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B91C1C]">
          <GlyphMiss className="h-3 w-3" />
          MISS
        </span>
      );
    }
    if (!c.oracle_changed && pred.pred_changed) {
      return (
        <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B91C1C]">
          FALSE ALARM
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-[10px] text-[#676767]">
        DECOY SAFE
      </span>
    );
  };

  return (
    <section
      id="workbench"
      className="scroll-mt-16 border-b border-[#E5E5E5] bg-[#FFFFFF] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5E5E5] pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#4A5565]">
              INTERACTIVE 19-CASE WORKBENCH · 456 REAL SQL QUERIES
            </p>
            <h2 className="mt-2 font-display text-[34px] font-normal leading-[1.1] tracking-[-0.025em] text-[#101828] sm:text-[44px]">
              Inspect every mutation, hop, and{" "}
              <span className="whitespace-nowrap">byte-equal</span> SQL diff.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Group filter pills */}
            <div className="inline-flex rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-1 font-mono text-[11px]">
              {(
                [
                  ["all", `All ${data.cases.length}`],
                  ["mutants", "13 Core Mutants"],
                  ["reverts", "6 Real Reverts"],
                ] as [CaseGroup, string][]
              ).map(([g, lbl]) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setCaseGroup(g)}
                  className={`rounded-[6px] px-2.5 py-1 transition-colors ${
                    caseGroup === g
                      ? "bg-[#FFFFFF] font-semibold text-[#101828] shadow-sm"
                      : "text-[#676767] hover:text-[#101828]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setTourOpen(true);
                applyTourStep(0);
              }}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#D4D4D4] bg-[#FFFFFF] px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1A1A1A] hover:border-[#FA4616] hover:text-[#FA4616] transition-colors"
            >
              <Compass className="h-3.5 w-3.5 text-[#FA4616]" />
              6-Step Tour
            </button>
          </div>
        </div>

        {/* 19-Case Selector Rail */}
        <div className="mt-6 flex gap-2 overflow-x-auto pb-2 pc-scroll">
          {visibleCases.map((c) => {
            const active = c.id === activeCase.id;
            const armABeatsD =
              c.arm_a_summary.overall.f1 > c.arm_d_summary.overall.f1;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCase(c.id)}
                className={`group flex shrink-0 items-center gap-2 rounded-[8px] border px-3 py-2 font-mono text-[11.5px] transition-all pc-num ${
                  active
                    ? "border-[#FA4616] bg-[#FFF4F1] font-semibold text-[#E42B0C] shadow-sm"
                    : "border-[#E5E5E5] bg-[#F5F5F5] text-[#364153] hover:border-[#1A1A1A] hover:bg-[#FFFFFF]"
                }`}
              >
                <span>{c.id}</span>
                <span className="text-[10px] opacity-75">
                  {c.file.split("/").pop()?.replace(".py", "")}:{c.line}
                </span>
                {armABeatsD && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#FA4616]"
                    title="Arm A (866K) outperforms Arm D (128K)"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* 1-Line Diff Strip + ShearToggle */}
        <div className="mt-5 rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#4A5565]">
                <span className="rounded-[6px] border border-[#D4D4D4] bg-[#FFFFFF] px-2 py-0.5 font-semibold text-[#101828]">
                  {activeCase.id}
                </span>
                <span className="font-semibold text-[#1A1A1A]">
                  {activeCase.file}:{activeCase.line}
                </span>
                <span className="text-[#8A8A8A]">·</span>
                <span>{activeCase.source_tag}</span>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-1.5 font-mono text-[12px] sm:grid-cols-2">
                <div className="truncate rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-[#B91C1C]">
                  - {activeCase.diff_removed.trim()}
                </div>
                <div className="truncate rounded-[6px] border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-[#047857]">
                  + {activeCase.diff_added.trim()}
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <ShearToggle
                sheared={sheared}
                onChange={setSheared}
                metricScope={metricScope}
                onScopeChange={setMetricScope}
                totalCases={data.cases.length}
              />
            </div>
          </div>
        </div>

        {/* Main 2-Column Workbench Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: DialectWheel Astrolabe + Causal Hops */}
          <div className="flex flex-col justify-between rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] p-5 shadow-subtle lg:col-span-6">
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4A5565]">
                  31-DIALECT PROPAGATION ASTROLABE
                </span>
                <span className="font-mono text-[11px] text-[#676767] pc-num">
                  {activeCase.n_flips} flips ({activeCase.n_deep_flips} DEEP)
                </span>
              </div>

              <DialectWheel
                data={data}
                activeCase={activeCase}
                sheared={sheared}
                oracleStamped={oracleStamped}
                metricScope={metricScope}
                selectedDialect={selectedDialect}
                onSelectDialect={setSelectedDialect}
              />
            </div>

            {/* Predicted Causal Hops Strip */}
            <div className="mt-5 border-t border-[#E5E5E5] pt-4">
              <div className="mb-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#676767]">
                PREDICTED CAUSAL HOPS
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeCase.hops.map((hop, idx) => (
                  <React.Fragment key={`${hop.file}-${hop.line}-${idx}`}>
                    <span
                      className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 font-mono text-[10.5px] ${
                        hop.is_dispatch
                          ? "border-[#FECBC0] bg-[#FFF4F1] font-semibold text-[#E42B0C]"
                          : "border-[#E5E5E5] bg-[#F5F5F5] text-[#364153]"
                      }`}
                    >
                      {hop.label}
                    </span>
                    {idx < activeCase.hops.length - 1 && (
                      <span className="font-mono text-[10px] text-[#8A8A8A]">
                        →
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Oracle Action Theatre + 24-Candidate Verdict Ledger */}
          <div className="flex flex-col rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] p-5 shadow-subtle lg:col-span-6">
            {/* Oracle Replay Control Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4">
              <div>
                <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4A5565]">
                  DETERMINISTIC ORACLE VERDICT LEDGER
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[#676767] pc-num">
                  {activeCase.candidates.length} candidates ·{" "}
                  {oracleStamped
                    ? `Stamped in ${data.corpus.oracle_runtime_s}s`
                    : "Click RUN ORACLE to stamp against 18,069 SQL behaviors"}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {oracleStamped && (
                  <button
                    type="button"
                    onClick={() => {
                      setOracleStamped(false);
                      setOracleStage(-1);
                      setOracleElapsed(0);
                    }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#D4D4D4] bg-[#FFFFFF] text-[#4A5565] hover:border-[#1A1A1A] hover:text-[#101828]"
                    title="Reset oracle stamps"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={runOracleReplay}
                  disabled={oracleRunning}
                  className="pc-btn-sheen pc-btn-vermillion px-4 py-2 text-[12px] uppercase disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>
                    {oracleRunning
                      ? `VERIFYING ${oracleElapsed.toFixed(1)}S`
                      : `RUN ORACLE (${fmtNum(data.corpus.oracle_cases)} SQL)`}
                  </span>
                </button>
              </div>
            </div>

            {/* 4-Stage Oracle Progress Rail */}
            {(oracleRunning || oracleStamped) && (
              <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {oracleStages.map((stage, idx) => {
                  const done = oracleStamped || oracleStage > idx;
                  const active = oracleRunning && oracleStage === idx;
                  return (
                    <div
                      key={stage}
                      className={`rounded-[6px] border px-2 py-1.5 font-mono text-[10px] transition-colors ${
                        active
                          ? "border-[#FA4616] bg-[#FFF4F1] font-semibold text-[#E42B0C]"
                          : done
                            ? "border-[#A7F3D0] bg-[#ECFDF5] font-semibold text-[#047857]"
                            : "border-[#E5E5E5] bg-[#F5F5F5] text-[#8A8A8A]"
                      }`}
                    >
                      {stage}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Filter Chips */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                {(
                  [
                    ["all", `All ${activeCase.candidates.length}`],
                    ["deep", "DEEP Only"],
                    ["flips", "Flips Only"],
                    ["decoys", "Coverage Decoys"],
                  ] as [FilterMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFilterMode(mode)}
                    className={`rounded-[8px] border px-2.5 py-1 transition-colors ${
                      filterMode === mode
                        ? "border-[#1A1A1A] bg-[#1A1A1A] font-semibold text-white"
                        : "border-[#E5E5E5] bg-[#F5F5F5] text-[#4A5565] hover:border-[#1A1A1A]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-[#676767] pc-num">
                Showing {filteredCandidates.length}
              </span>
            </div>

            {/* Scrollable Candidate List (All 24 real SQL queries per case = 456 total) */}
            <div className="mt-3 max-h-[470px] space-y-2 overflow-y-auto pr-1 pc-scroll">
              {filteredCandidates.map((c) => {
                const expanded = expandedCandId === c.id;
                const pred = sheared ? c.arm_d : c.arm_a;

                return (
                  <div
                    key={c.id}
                    className={`rounded-[8px] border transition-colors ${
                      expanded
                        ? "border-[#FA4616] bg-[#FFFFFF]"
                        : "border-[#E5E5E5] bg-[#FAFAFA] hover:border-[#D4D4D4] hover:bg-[#FFFFFF]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCandId(expanded ? null : c.id)
                      }
                      className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                          <span className="font-bold text-[#101828]">
                            {c.id}
                          </span>
                          <span className="rounded-[4px] border border-[#E5E5E5] bg-[#FFFFFF] px-1.5 py-0.5 text-[#364153]">
                            {c.src} → {c.dst}
                          </span>
                          {c.is_deep && (
                            <span className="rounded-[4px] border border-[#FECBC0] bg-[#FFF4F1] px-1.5 py-0.5 font-semibold text-[#E42B0C]">
                              DEEP
                            </span>
                          )}
                          {c.is_coverage_decoy && (
                            <span className="rounded-[4px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 text-[#676767]">
                              DECOY
                            </span>
                          )}
                        </div>
                        <div className="mt-1 truncate font-mono text-[11.5px] text-[#1A1A1A]">
                          {c.sql}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {renderVerdictBadge(c)}
                        {expanded ? (
                          <ChevronUp className="h-4 w-4 text-[#676767]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#676767]" />
                        )}
                      </div>
                    </button>

                    {/* Expandable Byte-Diff Inspector */}
                    {expanded && (
                      <div className="space-y-2 border-t border-[#E5E5E5] bg-[#FFFFFF] px-3.5 py-3 font-mono text-[11px]">
                        <div>
                          <div className="text-[9.5px] uppercase tracking-wider text-[#676767]">
                            INPUT SQL ({c.src} → {c.dst})
                          </div>
                          <pre className="mt-1 overflow-x-auto rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] p-2 text-[#101828]">
                            {c.sql}
                          </pre>
                        </div>

                        <div>
                          <div className="text-[9.5px] uppercase tracking-wider text-[#676767]">
                            HEAD OUTPUT (BASELINE)
                          </div>
                          <pre className="mt-1 overflow-x-auto rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] p-2 text-[#364153]">
                            {c.head_output}
                          </pre>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <div className="text-[9.5px] uppercase tracking-wider text-[#047857]">
                              ORACLE ACTUAL
                            </div>
                            <pre className="mt-1 overflow-x-auto rounded-[6px] border border-[#A7F3D0] bg-[#ECFDF5] p-2 text-[#065F46]">
                              {c.oracle_changed
                                ? (c.oracle_output ?? "(exception)")
                                : "(unchanged)"}
                            </pre>
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-[9.5px] uppercase tracking-wider text-[#E42B0C]">
                              <span>
                                {sheared ? "128K GREP PRED" : "SAVANT 866K PRED"}
                              </span>
                              {pred.exact_match && (
                                <span className="font-bold text-[#047857]">
                                  BYTE-EQUAL
                                </span>
                              )}
                            </div>
                            <pre className="mt-1 overflow-x-auto rounded-[6px] border border-[#FECBC0] bg-[#FFF4F1] p-2 text-[#101828]">
                              {pred.pred_changed
                                ? (pred.pred_output ?? "(predicted flip)")
                                : "(predicted unchanged)"}
                            </pre>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Preserved 6-Step Guided Judge Tour */}
      <JudgeTour
        open={tourOpen}
        stepIndex={tourStep}
        oracleCases={data.corpus.oracle_cases}
        onOpenChange={setTourOpen}
        onStepChange={applyTourStep}
      />
    </section>
  );
}
