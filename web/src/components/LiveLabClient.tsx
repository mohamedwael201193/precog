"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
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

function cleanDialects(dialects: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of dialects) {
    const cleaned = raw
      .replace(/,?\s*version=[^,\s]+/gi, "")
      .trim()
      .replace(/,+$/, "")
      .trim();
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      out.push(cleaned);
    }
  }
  return out;
}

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
      arm === "D"
        ? "2. Retrieve 128K BM25 slice"
        : "2. Hit cached 866K prefix",
      "3. Stream Savant 1.4",
      `4. Run ${oracleLabel} SQL oracle`,
      "5. Grade & stamp receipt",
    ],
    [oracleLabel, arm]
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
        signal: AbortSignal.timeout(600000),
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
          signal: AbortSignal.timeout(600000),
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
          signal: AbortSignal.timeout(600000),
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
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1A1A]">
      <Navbar oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1240px] px-4 pt-24 pb-16 sm:px-6 lg:px-8">
        {/* Header + Mode Switch */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between pb-6 border-b border-[#E5E5E5]">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#71717A]">
              <span className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#FA4616]">
                Live Execution Lab
              </span>
              <span>·</span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  proxyStatus === "online"
                    ? "text-[#047857]"
                    : proxyStatus === "checking"
                      ? "text-[#A16207]"
                      : "text-[#B91C1C]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    proxyStatus === "online"
                      ? "bg-[#047857]"
                      : proxyStatus === "checking"
                        ? "bg-[#A16207]"
                        : "bg-[#B91C1C]"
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
                  className="rounded-full border border-[#FECBC0] bg-[#FFF4F1] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#FA4616] hover:bg-[#FFE6DF] transition-colors"
                >
                  Wake / Retry API
                </button>
              )}
            </div>
            <h1 className="mt-1.5 font-display text-[36px] sm:text-[48px] font-normal leading-[1.06] tracking-[-0.025em] text-[#101828]">
              Live Savant 1.4 &amp; BACKTRACE Lab
            </h1>
          </div>

          {/* Mode Toggle */}
          <div
            role="group"
            aria-label="Live lab mode"
            className="inline-flex rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-1 self-start"
          >
            <button
              type="button"
              onClick={() => {
                setMode("forward");
                setErrorMsg(null);
                setResult(null);
              }}
              className={`min-h-[38px] rounded-[6px] px-4 py-1.5 font-mono text-xs font-semibold transition-all ${
                mode === "forward"
                  ? "bg-[#1A1A1A] text-white shadow-sm"
                  : "text-[#3F3F46] hover:text-[#101828]"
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
              className={`min-h-[38px] rounded-[6px] px-4 py-1.5 font-mono text-xs font-semibold transition-all ${
                mode === "backtrace"
                  ? "bg-[#1A1A1A] text-white shadow-sm"
                  : "text-[#3F3F46] hover:text-[#101828]"
              }`}
            >
              Reverse · BACKTRACE
            </button>
          </div>
        </div>

        {/* Main 2-column Lab Workspace */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Control Rail */}
          <div className="lg:col-span-4 rounded-[8px] border border-[#E5E5E5] bg-white p-4 sm:p-5 shadow-subtle space-y-4">
            {mode === "forward" ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-sans text-sm font-semibold text-[#101828]">
                    Safe AST Mutation Sites ({sites.length})
                  </h2>
                  <button
                    type="button"
                    onClick={handleRandomize}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#3F3F46] hover:border-[#FA4616] hover:text-[#FA4616] transition-colors"
                    title="Pick a random AST swap site"
                  >
                    <Shuffle className="h-3 w-3 text-[#FA4616]" />
                    Randomize
                  </button>
                </div>

                <p className="text-xs text-[#71717A] leading-relaxed">
                  Server-validated AST operator allowlist (
                  <code className="font-mono text-[#101828]">S01–S48</code>) —
                  zero arbitrary code execution.
                </p>

                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter S01..S48, file, function, op…"
                  aria-label="Filter AST mutation sites"
                  className="w-full min-h-[40px] rounded-[8px] border border-slate-200 bg-[#FAFAFA] px-3 py-1.5 font-mono text-xs text-[#101828] placeholder:text-[#94A3B8] focus:border-[#FA4616] focus:bg-white focus:outline-none"
                />

                <div className="max-h-[288px] overflow-y-auto divide-y divide-slate-200 rounded-[8px] border border-slate-200 bg-[#FAFAFA]">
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
                            ? "bg-[#FFF4F1] text-[#101828]"
                            : "hover:bg-white text-[#3F3F46]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-bold truncate">
                            <span className="text-[#FA4616]">{item.id}</span> ·{" "}
                            {item.rel.replace("sqlglot/", "")}:{item.line}
                          </span>
                          <span className="shrink-0 rounded border border-[#E5E5E5] bg-white px-1.5 py-0.5 text-[10px] text-[#101828]">
                            {item.old_op} → {item.default_new_op}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between font-mono text-[10.5px] text-[#71717A]">
                          <span className="truncate">def {item.fn}()</span>
                          {item.surveyed_flips !== undefined &&
                            item.surveyed_flips !== null && (
                              <span className="shrink-0 font-semibold text-[#047857]">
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
                    <div className="font-sans text-xs font-medium text-[#71717A]">
                      Replacement operator (current:{" "}
                      <span className="font-mono font-semibold text-[#101828]">
                        {selectedSite.old_op}
                      </span>
                      )
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedSite.allowed_ops.map((op) => (
                        <button
                          key={op}
                          type="button"
                          onClick={() => setSelectedOp(op)}
                          className={`rounded-[8px] border px-2.5 py-1 font-mono text-xs font-semibold transition-all ${
                            selectedOp === op
                              ? "border-[#FA4616] bg-[#FFF4F1] text-[#FA4616]"
                              : "border-[#E5E5E5] bg-white text-[#3F3F46] hover:border-[#D4D4D8] hover:text-[#101828]"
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
                  <div className="font-sans text-xs font-medium text-[#71717A]">
                    Savant 1.4 context arm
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
                        className={`rounded-[8px] border px-2.5 py-1.5 font-mono text-xs font-semibold transition-all ${
                          arm === id
                            ? id === "A"
                              ? "border-[#FA4616] bg-[#FFF4F1] text-[#FA4616]"
                              : "border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]"
                            : "border-[#E5E5E5] bg-white text-[#3F3F46] hover:border-[#D4D4D8] hover:text-[#101828]"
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
                  <h2 className="font-sans text-sm font-semibold text-[#101828]">
                    Masked Symptom Bundles ({symptomBundles.length})
                  </h2>
                  <p className="mt-1 text-xs text-[#71717A]">
                    Only the broken SQL before/after outputs are sent to Savant
                    1.4—the mutated file and diff are completely hidden.
                  </p>
                </div>

                <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-200 rounded-[8px] border border-slate-200 bg-[#FAFAFA]">
                  {symptomBundles.map((b) => {
                    const active = b.id === selectedSymptom?.id;
                    const dialects = cleanDialects(b.affected_dialects);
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
                            ? "bg-[#FFF4F1] text-[#101828]"
                            : "hover:bg-white text-[#3F3F46]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-xs">
                          <span className="font-bold">
                            Symptom Bundle #{b.id}
                          </span>
                          <span className="text-[11px] font-semibold text-[#047857]">
                            {b.n_flips} failing SQL
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[10.5px] text-[#71717A]">
                          Dialects: {dialects.slice(0, 4).join(", ")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Collapsible BYO SubQ API Key */}
            <div className="border-t border-[#E5E5E5] pt-3">
              <button
                type="button"
                onClick={() => setByoOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-[#3F3F46] hover:text-[#101828]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#FA4616]" />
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
                    className="w-full min-h-[38px] rounded-[8px] border border-slate-200 bg-[#FAFAFA] px-3 py-1.5 font-mono text-xs text-[#101828] focus:border-[#FA4616] focus:bg-white focus:outline-none"
                  />
                  <p className="text-[11px] text-[#71717A]">
                    Held in React memory only. Never written to localStorage or
                    server logs.{" "}
                    {!liveKeyConfigured && "Server key not configured."}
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
                className="pc-btn-sheen pc-btn-vermillion w-full min-h-[44px] px-4 py-2.5 text-sm uppercase disabled:opacity-60"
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
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-mono font-semibold text-[#3F3F46] hover:border-[#047857] hover:text-[#047857] disabled:opacity-60 transition-colors"
                >
                  <Zap className="h-3.5 w-3.5 text-[#047857]" />
                  {running === "oracle"
                    ? `Running ${oracleLabel}-SQL Oracle (${elapsed.toFixed(1)} s)…`
                    : "Run Deterministic Oracle Only (~5 s local / ~60 s free-tier API)"}
                </button>
              )}
            </div>
          </div>

          {/* Right Main Stage */}
          <div className="lg:col-span-8 space-y-5">
            {/* Active Input Preview */}
            <div className={`rounded-[8px] border bg-white p-5 shadow-subtle transition-colors duration-700 ${running ? "border-[#FA4616]/50" : "border-[#E5E5E5]"}`}
              style={running ? { animation: "pc-border-pulse 2s ease-in-out infinite" } : undefined}
            >
              {mode === "forward" && selectedSite ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                    <div className="font-mono text-xs font-bold text-[#101828]">
                      <span className="text-[#FA4616]">{selectedSite.id}</span> ·{" "}
                      {selectedSite.rel}:{selectedSite.line}
                    </div>
                    <span className="rounded-full bg-[#FFF4F1] border border-[#FECBC0] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#FA4616]">
                      {selectedSite.old_op} → {selectedOp}
                    </span>
                  </div>
                  <div className="mt-3 rounded-[8px] border border-slate-200 bg-[#F5F5F5] p-3.5 font-mono text-xs overflow-x-auto pc-num">
                    <div className="text-[#71717A] mb-1.5">
                      def {selectedSite.fn}() — line {selectedSite.line}
                    </div>
                    <div className="text-[#B91C1C] font-medium whitespace-pre">
                      - {selectedSite.old_line}
                    </div>
                    <div className="text-[#047857] font-medium whitespace-pre">
                      + {previewNewLine}
                    </div>
                  </div>
                </div>
              ) : selectedSymptom ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                    <div className="font-mono text-xs font-bold text-[#101828]">
                      BACKTRACE Symptom Bundle #{selectedSymptom.id} · Diff Hidden
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevealGroundTruth((v) => !v)}
                      className="font-mono text-[11px] font-semibold text-[#FA4616] hover:underline"
                    >
                      {revealGroundTruth
                        ? "Hide ground truth"
                        : "Peek ground-truth root cause"}
                    </button>
                  </div>

                  {revealGroundTruth && (
                    <div className="mt-3 rounded-[8px] border border-[#A7F3D0] bg-[#ECFDF5] p-3 font-mono text-xs">
                      <div className="font-bold text-[#047857]">
                        Ground Truth: {selectedSymptom.file}:
                        {selectedSymptom.line} ({selectedSymptom.symbol})
                      </div>
                      <div className="mt-1 text-[#B91C1C]">
                        - {selectedSymptom.diff_removed.trim()}
                      </div>
                      <div className="text-[#047857]">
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
                          className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3 font-mono text-[11.5px]"
                        >
                          <div className="text-[10.5px] text-[#71717A]">
                            {c.id} · {c.src} → {c.dst} · Input: {c.sql}
                          </div>
                          <div className="mt-1 text-[#047857] break-all">
                            Expected: {c.head_output}
                          </div>
                          <div className="text-[#B91C1C] break-all">
                            Broken:   {c.oracle_output ?? "(Exception)"}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null}

              {/* Living Animated Execution Theater */}
              <div className="mt-4 pt-4 border-t border-[#E5E5E5]">
                <style dangerouslySetInnerHTML={{ __html: `
                  @keyframes pc-border-pulse {
                    0%, 100% { border-color: rgba(29, 78, 216, 0.3); }
                    50% { border-color: rgba(29, 78, 216, 0.7); }
                  }
                  @keyframes pc-signal-traverse {
                    0% { cx: 12; opacity: 0; }
                    5% { opacity: 1; }
                    95% { opacity: 1; }
                    100% { cx: 528; opacity: 0; }
                  }
                  @keyframes pc-stage-dot {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.4; transform: scale(0.7); }
                  }
                  .pc-signal-dot { animation: pc-signal-traverse 3s linear infinite; }
                  .pc-stage-pulse { animation: pc-stage-dot 1.4s ease-in-out infinite; }
                  @keyframes pc-pipeline-dash {
                    to { stroke-dashoffset: -16; }
                  }
                  .pc-pipeline-flow {
                    stroke-dasharray: 4 4;
                    animation: pc-pipeline-dash 0.8s linear infinite;
                  }
                ` }} />

                <div className="flex items-center justify-between text-xs font-mono text-[#71717A] mb-2 pc-num">
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="h-3.5 w-3.5 text-[#FA4616]" />
                    Live Execution Pipeline
                  </span>
                  <span className={running ? "font-semibold text-[#FA4616]" : ""}>
                    {running
                      ? `Elapsed: ${elapsed.toFixed(1)} s`
                      : result
                        ? "Completed"
                        : "Ready"}
                  </span>
                </div>

                {/* Animated Progress Bar */}
                <div className="h-1.5 w-full rounded-full bg-[#E4E4E7] overflow-hidden mb-3">
                  <div
                    className="h-full rounded-full bg-[#FA4616]"
                    style={{
                      width: running
                        ? `${Math.min(95, ((stageIdx + 1) / stages.length) * 100)}%`
                        : result
                          ? "100%"
                          : "0%",
                      transition: "width 0.6s cubic-bezier(0.16, 1, 0.3, 1)",
                      background: result && !running
                        ? "#047857"
                        : "#FA4616",
                    }}
                  />
                </div>

                {/* Stage Boxes with Pulsing Active Dot */}
                <div
                  className={`grid grid-cols-1 ${
                    stages.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-5"
                  } gap-1.5`}
                >
                  {stages.map((label, idx) => {
                    const done = !running && result !== null && stageIdx >= idx;
                    const active = Boolean(running) && stageIdx === idx;
                    const past = Boolean(running) && stageIdx > idx;
                    return (
                      <div
                        key={label}
                        className={`rounded-[8px] border px-2.5 py-2 font-mono text-[10.5px] flex items-start gap-1.5 ${
                          done || past
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] font-semibold"
                            : active
                              ? "border-[#FA4616] bg-[#FFF4F1] text-[#FA4616] font-semibold"
                              : "border-[#E5E5E5] bg-[#F5F5F5] text-[#71717A]"
                        }`}
                      >
                        {active && (
                          <span className="pc-stage-pulse mt-[3px] inline-block h-2 w-2 shrink-0 rounded-full bg-[#FA4616]" />
                        )}
                        {(done || past) && (
                          <span className="mt-[3px] inline-block h-2 w-2 shrink-0 rounded-full bg-[#047857]" />
                        )}
                        <span>{label}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Idle / Ready Optical Chamber Visual — smoothly transitions out when running or results arrive */}
                <AnimatePresence mode="wait">
                  {!running && !result && !errorMsg && (
                    <motion.div
                      key="chamber-idle"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="mt-4 overflow-hidden rounded-lg border border-[#E5E5E5] bg-[#F5F5F5]"
                    >
                      <div className="relative aspect-video w-full overflow-hidden bg-[#FFFFFF]">
                        <img
                          src="/images/live-lab-chamber-accent.png"
                          alt="Precision vermillion optical beam passing through compiler layers onto a deterministic verification grid"
                          className="h-full w-full object-cover object-center"
                        />
                        <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-2 rounded-[8px] border border-[#E5E5E5] bg-white/95 px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#101828] backdrop-blur-sm">
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E42B0C] opacity-70" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E42B0C]" />
                          </span>
                          {mode === "forward" && arm === "D"
                            ? "CHAMBER STANDBY · 128K BM25 RETRIEVAL READY"
                            : mode === "backtrace" && selectedSymptom
                              ? `BACKTRACE STANDBY · #${selectedSymptom.id} · 865,882 TOK PREFIX READY`
                              : "CHAMBER STANDBY · 865,882 TOK PREFIX READY"}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5E5] bg-white px-4 py-3 font-mono text-[11px] text-[#4A5565] pc-num">
                        {mode === "backtrace" && selectedSymptom ? (
                          <>
                            <span>
                              Bundle{" "}
                              <strong className="font-semibold text-[#101828]">
                                #{selectedSymptom.id}
                              </strong>{" "}
                              ({selectedSymptom.n_flips} failing SQL across{" "}
                              {cleanDialects(selectedSymptom.affected_dialects).join(", ")})
                              queued for whole-compiler localization &amp;{" "}
                              <strong className="font-semibold text-[#101828]">
                                {oracleLabel}
                              </strong>{" "}
                              SQL verification.
                            </span>
                            <span className="text-[#E42B0C] font-semibold">
                              Click Localize &amp; Patch Live →
                            </span>
                          </>
                        ) : mode === "forward" && arm === "D" ? (
                          <>
                            <span>
                              Arm D retrieves a 128K BM25 + grep slice from the
                              186-file repo &amp; grades{" "}
                              <strong className="font-semibold text-[#101828]">
                                {oracleLabel}
                              </strong>{" "}
                              SQL behaviors.
                            </span>
                            <span className="text-[#E42B0C] font-semibold">
                              Select a site &amp; click Run →
                            </span>
                          </>
                        ) : (
                          <>
                            <span>
                              Isolated sandbox dispatches all 186 compiler files in
                              one SubQ Savant 1.4 pass &amp; grades{" "}
                              <strong className="font-semibold text-[#101828]">
                                {oracleLabel}
                              </strong>{" "}
                              SQL behaviors.
                            </span>
                            <span className="text-[#E42B0C] font-semibold">
                              Select a site &amp; click Run →
                            </span>
                          </>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* Animated SVG Compiler Pipeline — visible during execution */}
                  {running && (
                    <motion.div
                      key="chamber-running"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="mt-3 rounded-[8px] border border-slate-200 bg-[#FAFAFA] px-3 py-2.5 overflow-x-auto"
                    >
                      <div className="font-mono text-[10px] text-[#71717A] mb-1.5">
                        Savant 1.4 mental execution — tracing compiler pipeline
                      </div>
                      <svg
                        viewBox="0 0 540 44"
                        className="w-full h-auto font-mono"
                        aria-label="Animated compiler pipeline: Lexer, Parser, AST, Optimizer, Generator, 31 Dialects"
                        role="img"
                      >
                        {[
                          { x: 2, label: "Lexer" },
                          { x: 92, label: "Parser" },
                          { x: 182, label: "AST" },
                          { x: 272, label: "Optimizer" },
                          { x: 362, label: "Generator" },
                          { x: 452, label: "31 Dialects" },
                        ].map((node, i, arr) => (
                          <g key={node.label}>
                            <rect
                              x={node.x}
                              y={8}
                              width={i === arr.length - 1 ? 84 : 70}
                              height={28}
                              rx={6}
                              fill="#F8FAFC"
                              stroke="#FA4616"
                              strokeWidth={1.2}
                            />
                            <text
                              x={node.x + (i === arr.length - 1 ? 42 : 35)}
                              y={26}
                              fill="#09090B"
                              fontSize={7.5}
                              fontWeight={600}
                              textAnchor="middle"
                            >
                              {node.label}
                            </text>
                            {i < arr.length - 1 && (
                              <line
                                x1={node.x + (i === arr.length - 1 ? 84 : 70)}
                                y1={22}
                                x2={arr[i + 1].x}
                                y2={22}
                                stroke="#FA4616"
                                strokeWidth={1.2}
                                strokeOpacity={0.6}
                                className="pc-pipeline-flow"
                              />
                            )}
                          </g>
                        ))}
                        {/* Animated signal pulse traversing the pipeline */}
                        <circle
                          r={3}
                          cy={22}
                          fill="#FA4616"
                          className="pc-signal-dot"
                        />
                      </svg>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Graceful Error Notice */}
            {errorMsg && (
              <div className="rounded-[8px] border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-5 w-5 shrink-0 text-[#A16207] mt-0.5" />
                  <div className="space-y-2">
                    <div className="font-semibold text-[#101828]">
                      Live Request Notice
                    </div>
                    <p className="text-xs leading-relaxed text-[#3F3F46]">
                      {errorMsg}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href="/"
                        className="pc-btn-sheen pc-btn-vermillion px-3.5 py-1.5 text-xs uppercase"
                      >
                        Inspect Verified Runs on Workbench
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href="/docs#api"
                        className="inline-flex items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101828]"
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
              <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-5 shadow-subtle space-y-4">
                {result.kind === "oracle" && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                      <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-0.5 font-mono text-xs font-bold text-[#047857]">
                        LIVE DETERMINISTIC ORACLE · {result.site_id} ({result.new_op})
                      </span>
                      <span className="font-mono text-xs text-[#71717A] pc-num">
                        {fmtNum(result.behaviors_checked)} SQL checked in{" "}
                        {(result.oracle_ms / 1000).toFixed(2)} s
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 font-mono pc-num">
                      <div className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3">
                        <div className="text-[10px] text-[#71717A]">TOTAL FLIPS</div>
                        <div className="mt-1 text-2xl font-bold text-[#101828]">
                          {result.n_flipped}
                        </div>
                      </div>
                      <div className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3">
                        <div className="text-[10px] text-[#71717A]">EXCEPTIONS</div>
                        <div className="mt-1 text-2xl font-bold text-[#B91C1C]">
                          {result.n_exceptions}
                        </div>
                      </div>
                      <div className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3">
                        <div className="text-[10px] text-[#71717A]">ORACLE RUNTIME</div>
                        <div className="mt-1 text-2xl font-bold text-[#047857]">
                          {(result.oracle_ms / 1000).toFixed(2)}s
                        </div>
                      </div>
                    </div>

                    {result.sample_flips && result.sample_flips.length > 0 && (
                      <div className="space-y-2 max-h-[340px] overflow-y-auto">
                        {result.sample_flips.map((f, i) => (
                          <div
                            key={i}
                            className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3 font-mono text-[11px]"
                          >
                            <div className="text-[#71717A]">
                              {f.src} → {f.dst} ·{" "}
                              <span className="font-semibold text-[#101828]">
                                {f.sql}
                              </span>
                            </div>
                            <div className="mt-1 text-[#047857] break-all">
                              HEAD: {f.before}
                            </div>
                            <div className="text-[#B91C1C] break-all">
                              MUT:  {f.after}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {result.kind === "predict" && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                      <span
                        className={`rounded-full border px-3 py-0.5 font-mono text-xs font-bold ${
                          result.ok
                            ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                            : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                        }`}
                      >
                        {result.ok
                          ? `LIVE · SAVANT 1.4 ARM ${result.arm} VERIFIED`
                          : `LIVE · SAVANT 1.4 ARM ${result.arm} FAILED`}
                      </span>
                      <div className="font-mono text-xs text-[#71717A] pc-num">
                        {result.receipt?.request_id &&
                          `ID: ${result.receipt.request_id} · `}
                        {result.receipt?.prompt_tokens &&
                          `${fmtNum(result.receipt.prompt_tokens)} tok`}
                        {result.receipt?.cached_tokens !== undefined &&
                          ` (${fmtNum(result.receipt.cached_tokens)} cached)`}
                      </div>
                    </div>

                    {!result.ok && (
                      <div className="rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 font-mono text-xs text-[#B91C1C]">
                        {result.receipt?.error ??
                          "Savant 1.4 call did not complete or returned invalid JSON."}
                      </div>
                    )}

                    {result.metrics?.overall && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono pc-num">
                        <div className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3">
                          <div className="text-[10px] text-[#71717A]">LIVE F1</div>
                          <div className="mt-1 text-xl font-bold text-[#047857]">
                            {fmtPct(result.metrics.overall.f1)}
                          </div>
                        </div>
                        <div className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3">
                          <div className="text-[10px] text-[#71717A]">HITS</div>
                          <div className="mt-1 text-xl font-bold text-[#101828]">
                            {result.metrics.overall.tp}/{result.metrics.overall.pos}
                          </div>
                        </div>
                        <div className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3">
                          <div className="text-[10px] text-[#71717A]">EXACT SQL</div>
                          <div className="mt-1 text-xl font-bold text-[#FA4616]">
                            {result.metrics.exact_hits ?? 0}/
                            {result.metrics.exact_total ?? 0}
                          </div>
                        </div>
                        <div className="rounded-[8px] border border-slate-200 bg-[#FAFAFA] p-3">
                          <div className="text-[10px] text-[#71717A]">ORACLE</div>
                          <div className="mt-1 text-xl font-bold text-[#3F3F46]">
                            {result.oracle
                              ? `${(result.oracle.oracle_ms / 1000).toFixed(1)}s`
                              : "—"}
                          </div>
                        </div>
                      </div>
                    )}

                    {result.candidates && (
                      <div className="divide-y divide-[#E5E5E5] max-h-[420px] overflow-y-auto border-t border-[#E5E5E5]">
                        {result.candidates.map((c) => {
                          const hit = c.truth?.changes && c.prediction?.changes;
                          const miss = c.truth?.changes && !c.prediction?.changes;
                          const fp = !c.truth?.changes && c.prediction?.changes;
                          const isExp = expandedLiveCandId === c.id;
                          return (
                            <div key={c.id} className="py-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedLiveCandId(isExp ? null : c.id)
                                }
                                className="w-full text-left py-1 flex items-center justify-between gap-3 font-mono text-xs hover:bg-[#FAFAFA] rounded-[8px] px-1.5 transition-colors"
                              >
                                <div className="min-w-0 truncate">
                                  <span className="font-bold text-[#101828]">
                                    {c.id}
                                  </span>{" "}
                                  <span className="text-[#71717A]">
                                    {c.src}→{c.dst}
                                  </span>{" "}
                                  <span className="text-[#3F3F46]">{c.sql}</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                                      hit
                                        ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                                        : miss || fp
                                          ? "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                                          : "bg-[#F5F5F5] border-[#E5E5E5] text-[#71717A]"
                                    }`}
                                  >
                                    {c.grade ??
                                      (hit
                                        ? "HIT"
                                        : miss
                                          ? "MISS"
                                          : fp
                                            ? "FALSE ALARM"
                                            : "SAFE")}
                                  </span>
                                  {isExp ? (
                                    <ChevronUp className="h-3.5 w-3.5 text-[#71717A]" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5 text-[#71717A]" />
                                  )}
                                </div>
                              </button>
                              {isExp && (
                                <div className="mt-1.5 mx-1.5 rounded-[8px] border border-slate-200 bg-[#F5F5F5] p-3 font-mono text-[11px] space-y-1.5">
                                  {c.current_output && (
                                    <div className="text-[#3F3F46] break-all">
                                      <span className="text-[#71717A]">HEAD: </span>
                                      {c.current_output}
                                    </div>
                                  )}
                                  <div className="text-[#B91C1C] break-all">
                                    <span className="text-[#71717A]">ORACLE: </span>
                                    {c.truth?.changes
                                      ? c.truth.new_output ?? "(Exception)"
                                      : "Unchanged (matches HEAD)"}
                                  </div>
                                  <div className="text-[#047857] break-all">
                                    <span className="text-[#71717A]">SAVANT: </span>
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

                {result.kind === "backtrace" &&
                  (() => {
                    const verifiedGreen =
                      result.ok && result.verification?.restored_all === true;
                    const remainingDisplay =
                      result.verification?.remaining_flips !== null &&
                      result.verification?.remaining_flips !== undefined
                        ? String(result.verification.remaining_flips)
                        : "N/A (patch not applied)";
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                          <span
                            className={`rounded-full border px-3 py-0.5 font-mono text-xs font-bold ${
                              verifiedGreen
                                ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                                : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                            }`}
                          >
                            {verifiedGreen
                              ? `BACKTRACE LIVE · ${result.case_id} VERIFIED`
                              : !result.ok
                                ? `BACKTRACE LIVE · ${result.case_id} CALL FAILED`
                                : `BACKTRACE LIVE · ${result.case_id} PATCH REJECTED`}
                          </span>
                          <span className="font-mono text-xs text-[#71717A] pc-num">
                            {result.receipt?.request_id &&
                              `ID: ${result.receipt.request_id} · `}
                            {result.elapsed_ms
                              ? `${(result.elapsed_ms / 1000).toFixed(1)} s`
                              : ""}
                          </span>
                        </div>

                        {!result.ok && (
                          <div className="rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 font-mono text-xs text-[#B91C1C]">
                            {result.receipt?.error ??
                              "BACKTRACE call did not complete or returned no localization payload."}
                          </div>
                        )}

                        {result.prediction && (
                          <div className="space-y-3 font-mono text-xs">
                            <div
                              className={`rounded-[8px] border p-3.5 ${
                                verifiedGreen
                                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                              }`}
                            >
                              <div className="font-bold flex items-center gap-2">
                                <Cpu className="h-4 w-4" />
                                Localized: {result.prediction.file}:
                                {result.prediction.line} (def{" "}
                                {result.prediction.function})
                              </div>
                              {result.verification && (
                                <div className="mt-1 text-[11px]">
                                  Patch status: {result.verification.status} ·
                                  Remaining flips: {remainingDisplay}
                                </div>
                              )}
                              {result.truth && (
                                <div className="mt-1 text-[11px] text-[#3F3F46]">
                                  Ground truth: {result.truth.file}:
                                  {result.truth.line} (def {result.truth.function})
                                </div>
                              )}
                            </div>
                            <div className="rounded-[8px] border border-slate-200 bg-[#F5F5F5] p-3.5 space-y-1">
                              <div className="text-[#B91C1C]">
                                - {result.prediction.broken_line}
                              </div>
                              <div className="text-[#047857]">
                                + {result.prediction.replacement_line}
                              </div>
                            </div>
                            <p className="font-sans text-xs text-[#3F3F46] leading-relaxed">
                              {result.prediction.rationale}
                            </p>
                          </div>
                        )}
                      </>
                    );
                  })()}
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer corpusSha256={data.corpus.sha256} />
    </div>
  );
}
