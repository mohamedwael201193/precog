"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Cpu,
  KeyRound,
  Play,
  Shuffle,
  Terminal,
  Zap,
} from "lucide-react";
import { BenchmarkData } from "@/lib/types";
import { fmtNum, fmtPct } from "@/lib/benchmark";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { SpotlightCard } from "./KineticPrimitives";

type LabMode = "forward" | "backtrace";

interface MutationSite {
  id: string;
  rel: string;
  line: number;
  fn: string;
  old_op: string;
  default_new_op: string;
  allowed_ops: string[];
  old_line: string;
  subdir: string;
  surveyed_flips?: number | null;
  gate_mutant?: string | null;
}

const FALLBACK_SITES: MutationSite[] = [
  {
    id: "S01",
    rel: "sqlglot/dialects/athena.py",
    line: 150,
    fn: "_tokenize_as_hive",
    old_op: "!=",
    default_new_op: "==",
    allowed_ops: ["==", "<", "<=", ">", ">="],
    old_line: "        return all(t.token_type != TokenType.SELECT for t in rest)",
    subdir: "dialects",
    surveyed_flips: 4,
    gate_mutant: null,
  },
  {
    id: "S02",
    rel: "sqlglot/dialects/dialect.py",
    line: 385,
    fn: "__new__",
    old_op: "or",
    default_new_op: "and",
    allowed_ops: ["and"],
    old_line: "        if klass.STRINGS_SUPPORT_ESCAPED_SEQUENCES or klass.BYTE_STRINGS_SUPPORT_ESCAPED_SEQUENCES:",
    subdir: "dialects",
    surveyed_flips: 7,
    gate_mutant: "M03",
  },
  {
    id: "S03",
    rel: "sqlglot/dialects/dialect.py",
    line: 1823,
    fn: "array_concat_sql",
    old_op: "==",
    default_new_op: "!=",
    allowed_ops: ["!=", "<", "<=", ">", ">="],
    old_line: "        elif len(args) == 1:",
    subdir: "dialects",
    surveyed_flips: 3,
    gate_mutant: null,
  },
  {
    id: "S04",
    rel: "sqlglot/dialects/dialect.py",
    line: 2792,
    fn: "build_json_extract_path",
    old_op: "or",
    default_new_op: "and",
    allowed_ops: ["and"],
    old_line: "            if is_int(text) and (not arrow_req_json_type or not arg.is_string):",
    subdir: "dialects",
    surveyed_flips: 12,
    gate_mutant: null,
  },
  {
    id: "S05",
    rel: "sqlglot/dialects/dialect.py",
    line: 2991,
    fn: "sequence_sql",
    old_op: "or",
    default_new_op: "and",
    allowed_ops: ["and"],
    old_line: "            step_value = step or exp.Literal.number(1)",
    subdir: "dialects",
    surveyed_flips: 9,
    gate_mutant: null,
  },
  {
    id: "S06",
    rel: "sqlglot/expressions/query.py",
    line: 746,
    fn: "is_semi_or_anti_join",
    old_op: "in",
    default_new_op: "not in",
    allowed_ops: ["not in"],
    old_line: '        return self.kind in ("SEMI", "ANTI")',
    subdir: "expressions",
    surveyed_flips: 17,
    gate_mutant: null,
  },
  {
    id: "S07",
    rel: "sqlglot/expressions/query.py",
    line: 2312,
    fn: "union",
    old_op: ">=",
    default_new_op: ">",
    allowed_ops: ["==", "!=", "<", "<=", ">"],
    old_line: '    assert len(expressions) >= 2, "At least two expressions are required by `union`."',
    subdir: "expressions",
    surveyed_flips: 35,
    gate_mutant: null,
  },
  {
    id: "S08",
    rel: "sqlglot/expressions/query.py",
    line: 2343,
    fn: "intersect",
    old_op: ">=",
    default_new_op: ">",
    allowed_ops: ["==", "!=", "<", "<=", ">"],
    old_line: '    assert len(expressions) >= 2, "At least two expressions are required by `intersect`."',
    subdir: "expressions",
    surveyed_flips: 1,
    gate_mutant: null,
  },
  {
    id: "S09",
    rel: "sqlglot/generator.py",
    line: 3383,
    fn: "withfill_sql",
    old_op: "or",
    default_new_op: "and",
    allowed_ops: ["and"],
    old_line: '            for e in expression.args.get("interpolate") or []',
    subdir: "sqlglot",
    surveyed_flips: 8,
    gate_mutant: "M08",
  },
  {
    id: "S10",
    rel: "sqlglot/generator.py",
    line: 5091,
    fn: "use_sql",
    old_op: "or",
    default_new_op: "and",
    allowed_ops: ["and"],
    old_line: '        this = self.sql(expression, "this") or self.expressions(expression, flat=True)',
    subdir: "sqlglot",
    surveyed_flips: 4,
    gate_mutant: null,
  },
];

interface LiveCandidateRow {
  id: string;
  src: string;
  dst: string;
  sql: string;
  current_output?: string;
  truth?: { changes: boolean; new_output?: string | null; is_exception?: boolean };
  prediction?: { changes: boolean; new_output?: string | null };
  grade?: string;
}

interface OracleOnlyResult {
  kind: "oracle";
  site_id: string;
  new_op: string;
  n_flipped: number;
  n_exceptions: number;
  behaviors_checked: number;
  oracle_ms: number;
  diff?: string;
  sample_flips?: {
    src: string;
    dst: string;
    sql: string;
    before: string;
    after: string;
  }[];
}

interface LivePredictResult {
  kind: "predict";
  arm: "A" | "D";
  case_id: string;
  diff: string;
  ok: boolean;
  receipt?: {
    request_id?: string;
    prompt_tokens?: number;
    cached_tokens?: number;
    total_s?: number;
    ttft_s?: number;
    error?: string | null;
  };
  oracle?: {
    n_flipped: number;
    n_exceptions: number;
    behaviors_checked: number;
    oracle_ms: number;
  };
  metrics?: {
    overall?: { f1: number; precision: number; recall: number; tp: number; pos: number };
    exact_hits?: number;
    exact_total?: number;
  };
  candidates?: LiveCandidateRow[];
}

interface LiveBacktraceResult {
  kind: "backtrace";
  case_id: string;
  ok: boolean;
  prediction?: {
    file: string;
    line: number;
    function: string;
    broken_line: string;
    replacement_line: string;
    rationale: string;
    confidence: number;
  };
  truth?: {
    file: string;
    line: number;
    function: string;
    broken_line: string;
    head_line: string;
  };
  verification?: {
    status: string;
    applied_at_line?: number;
    restored_all?: boolean;
    remaining_flips?: number | null;
    oracle_ms?: number;
    restores_head_line?: boolean;
  };
  receipt?: {
    request_id?: string;
    prompt_tokens?: number;
    cached_tokens?: number;
    total_s?: number;
    error?: string | null;
  };
  elapsed_ms?: number;
}

type LabResult = OracleOnlyResult | LivePredictResult | LiveBacktraceResult;

function isIdentChar(ch: string | undefined): boolean {
  return Boolean(ch && /[A-Za-z0-9_]/.test(ch));
}

/**
 * Token-boundary and string-literal aware Python operator replacement.
 * Prevents naive substring collisions like replacing "in" inside "self.kind"
 * or "or" inside "for".
 */
function replacePythonOperator(
  line: string,
  oldOp: string,
  newOp: string
): string {
  if (!oldOp) return line;
  const startsWord = /[A-Za-z0-9_]/.test(oldOp[0]);
  const endsWord = /[A-Za-z0-9_]/.test(oldOp[oldOp.length - 1]);

  let inSingle = false;
  let inDouble = false;
  const matches: number[] = [];

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inSingle) {
      if (ch === "\\") {
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      if (ch === "\\") {
        i++;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }
    if (ch === "#") break;
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }

    if (line.startsWith(oldOp, i)) {
      const prev = i > 0 ? line[i - 1] : undefined;
      const next = i + oldOp.length < line.length ? line[i + oldOp.length] : undefined;
      if (startsWord && isIdentChar(prev)) continue;
      if (endsWord && isIdentChar(next)) continue;
      // Avoid matching "=" inside "==", "!=", "<=", ">="
      if (!startsWord && !endsWord) {
        if (oldOp === "<" && next === "=") continue;
        if (oldOp === ">" && next === "=") continue;
      }
      matches.push(i);
    }
  }

  if (matches.length === 0) return line;
  // Prefer a match surrounded by whitespace when multiple exist
  const preferred =
    matches.find((idx) => {
      const prev = idx > 0 ? line[idx - 1] : " ";
      const next = idx + oldOp.length < line.length ? line[idx + oldOp.length] : " ";
      return /\s/.test(prev) && /\s/.test(next);
    }) ?? matches[0];

  return (
    line.slice(0, preferred) +
    newOp +
    line.slice(preferred + oldOp.length)
  );
}

const DEFAULT_API_URL = "https://precog-api-rhx4.onrender.com";

interface LiveLabClientProps {
  data: BenchmarkData;
}

export function LiveLabClient({ data }: LiveLabClientProps) {
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || DEFAULT_API_URL
  );

  const [mode, setMode] = useState<LabMode>("forward");
  const [arm, setArm] = useState<"A" | "D">("A");
  const [proxyStatus, setProxyStatus] = useState<
    "checking" | "online" | "offline"
  >("checking");
  const [liveKeyConfigured, setLiveKeyConfigured] = useState<boolean>(true);

  // Forward mode state — S01..S48
  const [sites, setSites] = useState<MutationSite[]>(FALLBACK_SITES);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSiteId, setSelectedSiteId] = useState<string>(FALLBACK_SITES[0].id);
  const [selectedOp, setSelectedOp] = useState<string>(FALLBACK_SITES[0].default_new_op);

  // Reverse BACKTRACE mode state
  const symptomBundles = useMemo(
    () => data.cases.filter((c) => c.n_flips > 0),
    [data.cases]
  );
  const [selectedSymptomId, setSelectedSymptomId] = useState<string>(
    symptomBundles.find((c) => c.id === "M02")?.id ?? symptomBundles[0]?.id ?? "M02"
  );
  const [revealGroundTruth, setRevealGroundTruth] = useState(false);

  // BYO key (memory only)
  const [byoOpen, setByoOpen] = useState(false);
  const [byoKey, setByoKey] = useState("");

  // Execution state
  const [running, setRunning] = useState<false | "oracle" | "predict" | "backtrace">(false);
  const [stageIdx, setStageIdx] = useState(-1);
  const [elapsed, setElapsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<LabResult | null>(null);
  const [expandedLiveCandId, setExpandedLiveCandId] = useState<string | null>(null);
  const [healthTick, setHealthTick] = useState(0);

  const oracleLabel = fmtNum(data.corpus.oracle_cases);

  const forwardStages = useMemo(
    () => [
      "1. Validate AST swap",
      "2. Hit cached 866K prefix",
      "3. Stream Savant 1.4",
      `4. Run ${oracleLabel} SQL oracle`,
      "5. Grade & stamp receipt",
    ],
    [oracleLabel]
  );

  const oracleOnlyStages = useMemo(
    () => [
      "1. Validate AST swap",
      `2. Run ${oracleLabel} SQL oracle`,
      "3. Diff vs HEAD & return flips",
    ],
    [oracleLabel]
  );

  const backtraceStages = useMemo(
    () => [
      "1. Load SQL symptoms",
      "2. Search cached 866K prefix",
      "3. Locate file:line & patch",
      `4. Apply & run ${oracleLabel} SQL`,
      `5. Verify ${oracleLabel}/${oracleLabel} green`,
    ],
    [oracleLabel]
  );

  // Read ?mode=backtrace from URL
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "backtrace") {
      setMode("backtrace");
    }
  }, []);

  // Health + live S01..S48 mutation-sites fetch
  useEffect(() => {
    let cancelled = false;
    setProxyStatus("checking");
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/health`, {
          signal: AbortSignal.timeout(45000),
        });
        if (!cancelled) {
          if (res.ok) {
            const hJson = await res.json();
            setProxyStatus("online");
            setLiveKeyConfigured(Boolean(hJson.live_key_configured ?? true));
          } else {
            setProxyStatus("offline");
          }
        }
        if (res.ok) {
          const sitesRes = await fetch(`${apiUrl}/api/mutation-sites`, {
            signal: AbortSignal.timeout(20000),
          });
          if (sitesRes.ok) {
            const sitesJson = await sitesRes.json();
            if (Array.isArray(sitesJson.sites) && sitesJson.sites.length > 0 && !cancelled) {
              setSites(sitesJson.sites);
              const first = sitesJson.sites[0] as MutationSite;
              setSelectedSiteId((prev) =>
                sitesJson.sites.some((s: MutationSite) => s.id === prev) ? prev : first.id
              );
            }
          }
        }
      } catch {
        if (!cancelled) setProxyStatus("offline");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiUrl, healthTick]);

  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const id = window.setInterval(() => {
      setElapsed((Date.now() - start) / 1000);
    }, 100);
    return () => window.clearInterval(id);
  }, [running]);

  const filteredSites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter(
      (item) =>
        item.id.toLowerCase().includes(q) ||
        item.rel.toLowerCase().includes(q) ||
        item.fn.toLowerCase().includes(q) ||
        item.old_op.toLowerCase().includes(q) ||
        item.old_line.toLowerCase().includes(q)
    );
  }, [sites, searchQuery]);

  const selectedSite = useMemo(
    () => sites.find((s) => s.id === selectedSiteId) ?? sites[0],
    [sites, selectedSiteId]
  );

  useEffect(() => {
    if (selectedSite && !selectedSite.allowed_ops.includes(selectedOp)) {
      setSelectedOp(selectedSite.default_new_op);
    }
  }, [selectedSite, selectedOp]);

  const previewNewLine = useMemo(() => {
    if (!selectedSite) return "";
    return replacePythonOperator(
      selectedSite.old_line,
      selectedSite.old_op,
      selectedOp
    );
  }, [selectedSite, selectedOp]);

  const selectedSymptom = useMemo(
    () =>
      symptomBundles.find((c) => c.id === selectedSymptomId) ??
      symptomBundles[0],
    [symptomBundles, selectedSymptomId]
  );

  const handleRandomize = () => {
    if (sites.length === 0) return;
    const pool = sites.filter((s) => s.id !== selectedSiteId);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? sites[0];
    setSelectedSiteId(pick.id);
    setSelectedOp(pick.default_new_op);
    setResult(null);
    setErrorMsg(null);
  };

  const handleRunOracleOnly = async () => {
    if (!selectedSite) return;
    setErrorMsg(null);
    setResult(null);
    setExpandedLiveCandId(null);
    setRunning("oracle");
    setStageIdx(1);
    setElapsed(0);

    try {
      const res = await fetch(`${apiUrl}/api/oracle/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site_id: selectedSite.id,
          new_op: selectedOp,
        }),
        signal: AbortSignal.timeout(180000),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.detail || `Oracle API returned HTTP ${res.status}`);
      }
      setStageIdx(2);
      setProxyStatus("online");
      setResult({
        kind: "oracle",
        site_id: selectedSite.id,
        new_op: selectedOp,
        n_flipped: json.n_flipped ?? 0,
        n_exceptions: json.n_exceptions ?? 0,
        behaviors_checked: json.behaviors_checked ?? data.corpus.oracle_cases,
        oracle_ms: json.oracle_ms ?? json.elapsed_ms ?? 0,
        diff: json.diff,
        sample_flips: (json.sample_flips ?? json.flipped ?? json.flips)?.slice(0, 12),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Oracle execution failed unexpectedly."
      );
    } finally {
      setRunning(false);
    }
  };

  const handleRunLive = async () => {
    setErrorMsg(null);
    setResult(null);
    setExpandedLiveCandId(null);
    setRunning(mode === "forward" ? "predict" : "backtrace");
    setStageIdx(2);
    setElapsed(0);

    try {
      if (mode === "forward" && selectedSite) {
        const payload: Record<string, unknown> = {
          site_id: selectedSite.id,
          new_op: selectedOp,
          arm,
        };
        if (byoKey.trim()) payload.api_key = byoKey.trim();

        const res = await fetch(`${apiUrl}/api/live/predict`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(180000),
        });
        setStageIdx(3);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.detail || `Live Predict returned HTTP ${res.status}`);
        }
        setStageIdx(4);
        setProxyStatus("online");
        setResult({
          kind: "predict",
          arm: json.arm ?? arm,
          case_id: json.case_id ?? `LIVE-${selectedSite.id}`,
          diff: json.diff ?? "",
          ok: Boolean(json.ok),
          receipt: json.receipt,
          oracle: json.oracle,
          metrics: json.metrics,
          candidates: json.candidates,
        });
      } else if (mode === "backtrace" && selectedSymptom) {
        const payload: Record<string, unknown> = {
          case_id: selectedSymptom.id,
        };
        if (byoKey.trim()) payload.api_key = byoKey.trim();

        const res = await fetch(`${apiUrl}/api/live/backtrace`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(180000),
        });
        setStageIdx(3);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.detail || `Live BACKTRACE returned HTTP ${res.status}`);
        }
        setStageIdx(4);
        setProxyStatus("online");
        setResult({
          kind: "backtrace",
          case_id: json.case_id ?? selectedSymptom.id,
          ok: Boolean(json.ok),
          prediction: json.prediction,
          truth: json.truth,
          verification: json.verification,
          receipt: json.receipt,
          elapsed_ms: json.elapsed_ms,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Live request failed unexpectedly."
      );
    } finally {
      setRunning(false);
    }
  };

  const isOracleOnlyPipeline =
    running === "oracle" || (!running && result?.kind === "oracle");
  const stages = isOracleOnlyPipeline
    ? oracleOnlyStages
    : mode === "forward"
      ? forwardStages
      : backtraceStages;

  return (
    <div className="min-h-screen bg-[#05070B] pc-grid-bg text-[#F8FAFC]">
      <Navbar dark oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-10">
        {/* Header + Mode Switch */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between pb-6 border-b border-white/[0.09]">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#94A3B8]">
              <span className="text-[#60A5FA] font-semibold">LIVE EXECUTION LAB</span>
              <span>·</span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  proxyStatus === "online"
                    ? "text-[#34D399]"
                    : proxyStatus === "checking"
                      ? "text-[#F59E0B]"
                      : "text-[#F87171]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    proxyStatus === "online"
                      ? "bg-[#10B981]"
                      : proxyStatus === "checking"
                        ? "bg-[#F59E0B]"
                        : "bg-[#EF4444]"
                  }`}
                />
                {proxyStatus === "online"
                  ? `Render API Online (${sites.length} AST Sites)`
                  : proxyStatus === "checking"
                    ? "Waking Render FastAPI Proxy (~30–60 s on free tier)…"
                    : "Render API Cold / Unreachable"}
              </span>
              {proxyStatus === "offline" && (
                <button
                  type="button"
                  onClick={() => setHealthTick((t) => t + 1)}
                  className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#93C5FD] hover:border-[#3B82F6] hover:text-white transition-colors"
                >
                  Wake / Retry API
                </button>
              )}
            </div>
            <h1 className="mt-1.5 font-display text-[38px] sm:text-[50px] leading-[1.03] text-white">
              Live Savant 1.4 &amp; BACKTRACE Lab
            </h1>
          </div>

          {/* Mode Toggle */}
          <div
            role="group"
            aria-label="Live lab mode"
            className="inline-flex rounded-full border border-white/15 bg-[#0B101B] p-1 self-start"
          >
            <button
              type="button"
              onClick={() => {
                setMode("forward");
                setErrorMsg(null);
                setResult(null);
              }}
              className={`min-h-[38px] rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all ${
                mode === "forward"
                  ? "bg-[#3B82F6] text-white shadow-[0_0_18px_rgba(59,130,246,0.45)]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              Forward · PRECOG
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("backtrace");
                setErrorMsg(null);
                setResult(null);
                setRevealGroundTruth(false);
              }}
              className={`min-h-[38px] rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all ${
                mode === "backtrace"
                  ? "bg-[#3B82F6] text-white shadow-[0_0_18px_rgba(59,130,246,0.45)]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              Reverse · BACKTRACE
            </button>
          </div>
        </div>

        {/* Main 2-column Lab Workspace */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Control Rail */}
          <SpotlightCard className="lg:col-span-4 p-4 sm:p-5 space-y-4">
            {mode === "forward" ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-sans text-sm font-semibold text-white">
                    Safe AST Mutation Sites ({sites.length})
                  </h2>
                  <button
                    type="button"
                    onClick={handleRandomize}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 font-mono text-[11px] font-semibold text-[#E2E8F0] hover:border-[#3B82F6] transition-colors"
                    title="Pick a random AST swap site"
                  >
                    <Shuffle className="h-3 w-3 text-[#60A5FA]" />
                    Randomize
                  </button>
                </div>

                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Server-validated AST operator allowlist (<code className="font-mono text-[#DBEAFE]">S01–S48</code>) — zero arbitrary code execution.
                </p>

                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter S01..S48, file, function, op…"
                  aria-label="Filter AST mutation sites"
                  className="w-full min-h-[40px] rounded-xl border border-white/15 bg-[#05070B] px-3 py-1.5 font-mono text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                />

                <div className="max-h-[288px] overflow-y-auto divide-y divide-white/[0.07] rounded-xl border border-white/10 bg-[#05070B]">
                  {filteredSites.map((item) => {
                    const active = item.id === selectedSite?.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedSiteId(item.id);
                          setSelectedOp(item.default_new_op);
                          setResult(null);
                          setErrorMsg(null);
                        }}
                        className={`w-full text-left px-3 py-2.5 transition-colors ${
                          active
                            ? "bg-[#3B82F6]/20 text-white"
                            : "hover:bg-white/[0.04] text-[#CBD5E1]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-bold truncate">
                            <span className="text-[#60A5FA]">{item.id}</span> ·{" "}
                            {item.rel.replace("sqlglot/", "")}:{item.line}
                          </span>
                          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#E2E8F0]">
                            {item.old_op} → {item.default_new_op}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between font-mono text-[10.5px] text-[#94A3B8]">
                          <span className="truncate">def {item.fn}()</span>
                          {item.surveyed_flips !== undefined && item.surveyed_flips !== null && (
                            <span className="shrink-0 text-[#34D399]">
                              {item.surveyed_flips} flips
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Operator Chip Selector */}
                {selectedSite && (
                  <div className="space-y-2 pt-1">
                    <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#94A3B8]">
                      Replacement Operator (current: <span className="text-white">{selectedSite.old_op}</span>)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedSite.allowed_ops.map((op) => (
                        <button
                          key={op}
                          type="button"
                          onClick={() => setSelectedOp(op)}
                          className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition-all ${
                            selectedOp === op
                              ? "border-[#3B82F6] bg-[#3B82F6]/25 text-white"
                              : "border-white/10 bg-[#05070B] text-[#94A3B8] hover:border-white/25 hover:text-white"
                          }`}
                        >
                          {op}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Arm Selector (A vs D) */}
                <div className="space-y-1.5 pt-1">
                  <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#94A3B8]">
                    Savant 1.4 Context Arm
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ["A", "Arm A (866K)"],
                        ["D", "Arm D (128K)"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setArm(id)}
                        className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold transition-all ${
                          arm === id
                            ? id === "A"
                              ? "border-[#3B82F6] bg-[#3B82F6]/20 text-white"
                              : "border-[#EF4444] bg-[#EF4444]/20 text-white"
                            : "border-white/10 bg-[#05070B] text-[#94A3B8] hover:text-white"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <h2 className="font-sans text-sm font-semibold text-white">
                    Masked Symptom Bundles ({symptomBundles.length})
                  </h2>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Only the broken SQL before/after outputs are sent to Savant
                    1.4—the mutated file and diff are completely hidden.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.07] rounded-xl border border-white/10 bg-[#05070B]">
                  {symptomBundles.map((b) => {
                    const active = b.id === selectedSymptom?.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedSymptomId(b.id);
                          setRevealGroundTruth(false);
                          setResult(null);
                          setErrorMsg(null);
                        }}
                        className={`w-full text-left px-3 py-2.5 transition-colors ${
                          active
                            ? "bg-[#3B82F6]/20 text-white"
                            : "hover:bg-white/[0.04] text-[#CBD5E1]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-xs">
                          <span className="font-bold">
                            Symptom Bundle #{b.id}
                          </span>
                          <span className="text-[11px] text-[#34D399]">
                            {b.n_flips} failing SQL
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[10.5px] text-[#94A3B8]">
                          Dialects: {b.affected_dialects.slice(0, 4).join(", ")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Collapsible BYO SubQ API Key */}
            <div className="border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setByoOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-[#CBD5E1]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#60A5FA]" />
                  Use your own SubQ API key (optional)
                </span>
                {byoOpen ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              {byoOpen && (
                <div className="mt-2 space-y-1.5">
                  <input
                    type="password"
                    value={byoKey}
                    onChange={(e) => setByoKey(e.target.value)}
                    placeholder="subq_live_..."
                    autoComplete="off"
                    className="w-full min-h-[38px] rounded-xl border border-white/15 bg-[#05070B] px-3 py-1.5 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                  <p className="text-[11px] text-[#94A3B8]">
                    Held in React memory only. Never written to localStorage or
                    server logs. {!liveKeyConfigured && "Server key not configured."}
                  </p>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              <button
                type="button"
                disabled={Boolean(running)}
                onClick={handleRunLive}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(59,130,246,0.45)] hover:bg-[#2563EB] disabled:opacity-60 transition-all"
              >
                <Play className="h-4 w-4 fill-current" />
                {running === "predict" || running === "backtrace"
                  ? `Running Savant 1.4 (${elapsed.toFixed(1)} s)…`
                  : mode === "forward"
                    ? `Predict & Verify Live (Arm ${arm})`
                    : "Localize & Patch Live"}
              </button>

              {mode === "forward" && (
                <button
                  type="button"
                  disabled={Boolean(running)}
                  onClick={handleRunOracleOnly}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-mono font-semibold text-[#CBD5E1] hover:border-[#10B981] hover:text-white disabled:opacity-60 transition-colors"
                >
                  <Zap className="h-3.5 w-3.5 text-[#34D399]" />
                  {running === "oracle"
                    ? `Running ${oracleLabel}-SQL Oracle (${elapsed.toFixed(1)} s)…`
                    : "Run Deterministic Oracle Only (~5 s local / ~60 s free-tier API)"}
                </button>
              )}
            </div>
          </SpotlightCard>

          {/* Right Main Stage */}
          <div className="lg:col-span-8 space-y-5">
            {/* Active Input Preview */}
            <SpotlightCard className="p-5">
              {mode === "forward" && selectedSite ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                    <div className="font-mono text-xs font-bold text-white">
                      <span className="text-[#60A5FA]">{selectedSite.id}</span> ·{" "}
                      {selectedSite.rel}:{selectedSite.line}
                    </div>
                    <span className="rounded-full bg-[#3B82F6]/20 border border-[#3B82F6]/40 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#93C5FD]">
                      {selectedSite.old_op} → {selectedOp}
                    </span>
                  </div>
                  <div className="mt-3 rounded-xl border border-white/10 bg-[#05070B] p-3.5 font-mono text-xs overflow-x-auto pc-num">
                    <div className="text-[#94A3B8] mb-1.5">
                      def {selectedSite.fn}() — line {selectedSite.line}
                    </div>
                    <div className="text-[#FCA5A5] whitespace-pre">
                      - {selectedSite.old_line}
                    </div>
                    <div className="text-[#6EE7B7] whitespace-pre">
                      + {previewNewLine}
                    </div>
                  </div>
                </div>
              ) : selectedSymptom ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                    <div className="font-mono text-xs font-bold text-white">
                      BACKTRACE Symptom Bundle #{selectedSymptom.id} · Diff Hidden
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevealGroundTruth((v) => !v)}
                      className="font-mono text-[11px] text-[#60A5FA] hover:underline"
                    >
                      {revealGroundTruth
                        ? "Hide ground truth"
                        : "Peek ground-truth root cause"}
                    </button>
                  </div>

                  {revealGroundTruth && (
                    <div className="mt-3 rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-3 font-mono text-xs">
                      <div className="font-bold text-[#34D399]">
                        Ground Truth: {selectedSymptom.file}:
                        {selectedSymptom.line} ({selectedSymptom.symbol})
                      </div>
                      <div className="mt-1 text-[#FCA5A5]">
                        - {selectedSymptom.diff_removed.trim()}
                      </div>
                      <div className="text-[#6EE7B7]">
                        + {selectedSymptom.diff_added.trim()}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 space-y-2 max-h-[260px] overflow-y-auto">
                    {selectedSymptom.candidates
                      .filter((c) => c.oracle_changed)
                      .slice(0, 6)
                      .map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 font-mono text-[11.5px]"
                        >
                          <div className="text-[10.5px] text-[#94A3B8]">
                            {c.id} · {c.src} → {c.dst} · Input: {c.sql}
                          </div>
                          <div className="mt-1 text-[#6EE7B7] break-all">
                            Expected: {c.head_output}
                          </div>
                          <div className="text-[#FCA5A5] break-all">
                            Broken:   {c.oracle_output ?? "(Exception)"}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null}

              {/* 5-Stage Action Theatre Strip */}
              <div className="mt-4 pt-4 border-t border-white/[0.08]">
                <div className="flex items-center justify-between text-xs font-mono text-[#94A3B8] mb-2 pc-num">
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="h-3.5 w-3.5 text-[#60A5FA]" />
                    Live Execution Pipeline ({apiUrl})
                  </span>
                  <span>
                    {running
                      ? `Elapsed: ${elapsed.toFixed(1)} s`
                      : result
                        ? "Completed"
                        : "Ready"}
                  </span>
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    stages.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-5"
                  } gap-1.5`}
                >
                  {stages.map((label, idx) => {
                    const done = !running && result !== null && stageIdx >= idx;
                    const active = Boolean(running) && stageIdx === idx;
                    return (
                      <div
                        key={label}
                        className={`rounded-lg border px-2.5 py-2 font-mono text-[10.5px] ${
                          done
                            ? "border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399] font-semibold"
                            : active
                              ? "border-[#3B82F6]/50 bg-[#3B82F6]/20 text-[#93C5FD] font-semibold"
                              : "border-white/[0.08] bg-[#05070B] text-[#64748B]"
                        }`}
                      >
                        {label}
                      </div>
                    );
                  })}
                </div>
              </div>
            </SpotlightCard>

            {/* Graceful Error Notice */}
            {errorMsg && (
              <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4 text-sm">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-5 w-5 shrink-0 text-[#F59E0B] mt-0.5" />
                  <div className="space-y-2">
                    <div className="font-semibold text-white">
                      Live Request Notice
                    </div>
                    <p className="text-xs leading-relaxed text-[#E2E8F0]">
                      {errorMsg}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#05070B]"
                      >
                        Inspect Verified Runs on Workbench
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href="/docs#api"
                        className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        API Contract
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Live Result Panel */}
            {result && (
              <SpotlightCard className="p-5 space-y-4">
                {result.kind === "oracle" && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                      <span className="rounded-full bg-[#10B981]/15 border border-[#10B981]/40 px-3 py-0.5 font-mono text-xs font-bold text-[#34D399]">
                        LIVE DETERMINISTIC ORACLE · {result.site_id} ({result.new_op})
                      </span>
                      <span className="font-mono text-xs text-[#94A3B8] pc-num">
                        {fmtNum(result.behaviors_checked)} SQL checked in{" "}
                        {(result.oracle_ms / 1000).toFixed(2)} s
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 font-mono pc-num">
                      <div className="rounded-xl border border-white/10 bg-[#05070B] p-3">
                        <div className="text-[10px] text-[#94A3B8]">TOTAL FLIPS</div>
                        <div className="mt-1 text-2xl font-bold text-white">
                          {result.n_flipped}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#05070B] p-3">
                        <div className="text-[10px] text-[#94A3B8]">EXCEPTIONS</div>
                        <div className="mt-1 text-2xl font-bold text-[#FCA5A5]">
                          {result.n_exceptions}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#05070B] p-3">
                        <div className="text-[10px] text-[#94A3B8]">ORACLE RUNTIME</div>
                        <div className="mt-1 text-2xl font-bold text-[#34D399]">
                          {(result.oracle_ms / 1000).toFixed(2)}s
                        </div>
                      </div>
                    </div>

                    {result.sample_flips && result.sample_flips.length > 0 && (
                      <div className="space-y-2 max-h-[340px] overflow-y-auto">
                        {result.sample_flips.map((f, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 font-mono text-[11px]"
                          >
                            <div className="text-[#94A3B8]">
                              {f.src} → {f.dst} · <span className="text-white">{f.sql}</span>
                            </div>
                            <div className="mt-1 text-[#6EE7B7] break-all">HEAD: {f.before}</div>
                            <div className="text-[#FCA5A5] break-all">MUT:  {f.after}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {result.kind === "predict" && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                      <span
                        className={`rounded-full border px-3 py-0.5 font-mono text-xs font-bold ${
                          result.ok
                            ? "bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]"
                            : "bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FCA5A5]"
                        }`}
                      >
                        {result.ok
                          ? `LIVE · SAVANT 1.4 ARM ${result.arm} VERIFIED`
                          : `LIVE · SAVANT 1.4 ARM ${result.arm} FAILED`}
                      </span>
                      <div className="font-mono text-xs text-[#94A3B8] pc-num">
                        {result.receipt?.request_id && `ID: ${result.receipt.request_id} · `}
                        {result.receipt?.prompt_tokens &&
                          `${fmtNum(result.receipt.prompt_tokens)} tok`}
                        {result.receipt?.cached_tokens !== undefined &&
                          ` (${fmtNum(result.receipt.cached_tokens)} cached)`}
                      </div>
                    </div>

                    {!result.ok && (
                      <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 font-mono text-xs text-[#FCA5A5]">
                        {result.receipt?.error ??
                          "Savant 1.4 call did not complete or returned invalid JSON."}
                      </div>
                    )}

                    {result.metrics?.overall && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono pc-num">
                        <div className="rounded-xl border border-white/10 bg-[#05070B] p-3">
                          <div className="text-[10px] text-[#94A3B8]">LIVE F1</div>
                          <div className="mt-1 text-xl font-bold text-[#34D399]">
                            {fmtPct(result.metrics.overall.f1)}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#05070B] p-3">
                          <div className="text-[10px] text-[#94A3B8]">HITS</div>
                          <div className="mt-1 text-xl font-bold text-white">
                            {result.metrics.overall.tp}/{result.metrics.overall.pos}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#05070B] p-3">
                          <div className="text-[10px] text-[#94A3B8]">EXACT SQL</div>
                          <div className="mt-1 text-xl font-bold text-[#60A5FA]">
                            {result.metrics.exact_hits ?? 0}/{result.metrics.exact_total ?? 0}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#05070B] p-3">
                          <div className="text-[10px] text-[#94A3B8]">ORACLE</div>
                          <div className="mt-1 text-xl font-bold text-[#CBD5E1]">
                            {result.oracle ? `${(result.oracle.oracle_ms / 1000).toFixed(1)}s` : "—"}
                          </div>
                        </div>
                      </div>
                    )}

                    {result.candidates && (
                      <div className="divide-y divide-white/[0.07] max-h-[420px] overflow-y-auto">
                        {result.candidates.map((c) => {
                          const hit = c.truth?.changes && c.prediction?.changes;
                          const miss = c.truth?.changes && !c.prediction?.changes;
                          const fp = !c.truth?.changes && c.prediction?.changes;
                          const isExp = expandedLiveCandId === c.id;
                          return (
                            <div key={c.id} className="py-2">
                              <button
                                type="button"
                                onClick={() => setExpandedLiveCandId(isExp ? null : c.id)}
                                className="w-full text-left py-1 flex items-center justify-between gap-3 font-mono text-xs hover:bg-white/[0.03] rounded-lg px-1.5 transition-colors"
                              >
                                <div className="min-w-0 truncate">
                                  <span className="font-bold text-white">{c.id}</span>{" "}
                                  <span className="text-[#94A3B8]">
                                    {c.src}→{c.dst}
                                  </span>{" "}
                                  <span className="text-[#CBD5E1]">{c.sql}</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                      hit
                                        ? "bg-[#10B981]/20 text-[#34D399]"
                                        : miss || fp
                                          ? "bg-[#EF4444]/20 text-[#FCA5A5]"
                                          : "bg-white/10 text-[#94A3B8]"
                                    }`}
                                  >
                                    {c.grade ?? (hit ? "HIT" : miss ? "MISS" : fp ? "FALSE ALARM" : "SAFE")}
                                  </span>
                                  {isExp ? (
                                    <ChevronUp className="h-3.5 w-3.5 text-[#64748B]" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                                  )}
                                </div>
                              </button>
                              {isExp && (
                                <div className="mt-1.5 mx-1.5 rounded-xl border border-white/10 bg-[#05070B] p-3 font-mono text-[11px] space-y-1.5">
                                  {c.current_output && (
                                    <div className="text-[#CBD5E1] break-all">
                                      <span className="text-[#64748B]">HEAD: </span>
                                      {c.current_output}
                                    </div>
                                  )}
                                  <div className="text-[#FCA5A5] break-all">
                                    <span className="text-[#64748B]">ORACLE: </span>
                                    {c.truth?.changes
                                      ? c.truth.new_output ?? "(Exception)"
                                      : "Unchanged (matches HEAD)"}
                                  </div>
                                  <div className="text-[#6EE7B7] break-all">
                                    <span className="text-[#64748B]">SAVANT: </span>
                                    {c.prediction?.changes
                                      ? c.prediction.new_output ?? "(Predicted flip)"
                                      : "Predicted unchanged"}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {result.kind === "backtrace" && (() => {
                  const verifiedGreen =
                    result.ok && result.verification?.restored_all === true;
                  const remainingDisplay =
                    result.verification?.remaining_flips !== null &&
                    result.verification?.remaining_flips !== undefined
                      ? String(result.verification.remaining_flips)
                      : "N/A (patch not applied)";
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                        <span
                          className={`rounded-full border px-3 py-0.5 font-mono text-xs font-bold ${
                            verifiedGreen
                              ? "bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]"
                              : "bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FCA5A5]"
                          }`}
                        >
                          {verifiedGreen
                            ? `BACKTRACE LIVE · ${result.case_id} VERIFIED`
                            : !result.ok
                              ? `BACKTRACE LIVE · ${result.case_id} CALL FAILED`
                              : `BACKTRACE LIVE · ${result.case_id} PATCH REJECTED`}
                        </span>
                        <span className="font-mono text-xs text-[#94A3B8] pc-num">
                          {result.receipt?.request_id && `ID: ${result.receipt.request_id} · `}
                          {result.elapsed_ms ? `${(result.elapsed_ms / 1000).toFixed(1)} s` : ""}
                        </span>
                      </div>

                      {!result.ok && (
                        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 font-mono text-xs text-[#FCA5A5]">
                          {result.receipt?.error ??
                            "BACKTRACE call did not complete or returned no localization payload."}
                        </div>
                      )}

                      {result.prediction && (
                        <div className="space-y-3 font-mono text-xs">
                          <div
                            className={`rounded-xl border p-3.5 ${
                              verifiedGreen
                                ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#6EE7B7]"
                                : "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]"
                            }`}
                          >
                            <div className="font-bold flex items-center gap-2">
                              <Cpu className="h-4 w-4" />
                              Localized: {result.prediction.file}:{result.prediction.line} (def {result.prediction.function})
                            </div>
                            {result.verification && (
                              <div className="mt-1 text-[11px]">
                                Patch status: {result.verification.status} · Remaining flips:{" "}
                                {remainingDisplay}
                              </div>
                            )}
                            {result.truth && (
                              <div className="mt-1 text-[11px] text-[#CBD5E1]">
                                Ground truth: {result.truth.file}:{result.truth.line} (def {result.truth.function})
                              </div>
                            )}
                          </div>
                          <div className="rounded-xl border border-white/10 bg-[#05070B] p-3.5 space-y-1">
                            <div className="text-[#FCA5A5]">- {result.prediction.broken_line}</div>
                            <div className="text-[#6EE7B7]">+ {result.prediction.replacement_line}</div>
                          </div>
                          <p className="font-sans text-xs text-[#CBD5E1] leading-relaxed">
                            {result.prediction.rationale}
                          </p>
                        </div>
                      )}
                    </>
                  );
                })()}
              </SpotlightCard>
            )}
          </div>
        </div>
      </main>

      <Footer
        dark
        commit={data.corpus.commit}
        corpusSha={data.corpus.sha256}
      />
    </div>
  );
}
