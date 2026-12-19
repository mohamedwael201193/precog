import fs from "fs";
import path from "path";

export interface EcosystemReceipt {
  label: string;
  attempt: number;
  model: string;
  reasoning_effort: string;
  session_id: string;
  request_id: string;
  http_status: number;
  prompt_tokens: number;
  cached_tokens: number;
  cache_hit_rate: number;
  completion_tokens: number;
  reasoning_tokens: number;
  ttfb_ms: number;
  ttft_ms: number;
  latency_ms: number;
  est_cost_usd: number;
  done_seen: boolean;
  finish_reason: string;
  error: string | null;
  request_bytes: number;
  started_at: string;
}

export interface EcosystemArmScore {
  predicted_failing_tests: string[];
  out_of_suite_predictions: string[];
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
  exact_match: boolean;
}

export interface EcosystemCase {
  id: string;
  title: string;
  rel: string;
  symbol: string;
  line_hint: number;
  diff: string;
  actual_failing_tests: string[];
  n_flips: number;
  pytest_elapsed_s: number;
  arms: {
    A: {
      ok: boolean;
      score: EcosystemArmScore;
      receipt: EcosystemReceipt;
    };
    D: {
      ok: boolean;
      score: EcosystemArmScore;
      receipt: EcosystemReceipt;
    };
  };
}

export interface EcosystemArmSummary {
  cases: number;
  tp: number;
  fp: number;
  fn: number;
  micro_precision: number;
  micro_recall: number;
  micro_f1: number;
  macro_f1: number;
  exact_matches: number;
  exact_match_rate: number;
  avg_prompt_tokens: number;
  total_prompt_tokens: number;
  total_cached_tokens: number;
  overall_cache_hit_rate: number;
  warm_calls_cache_hit_rate: number;
  total_completion_tokens: number;
  avg_latency_ms: number;
  total_latency_ms: number;
  total_est_cost_usd: number;
}

export interface Ecosystem3MData {
  benchmark: string;
  generated_at: string;
  model: string;
  endpoint: string;
  repos: {
    upstream: { repo: string; commit: string };
    downstream: { repo: string; commit: string };
  };
  corpus: {
    counts: Record<string, number>;
    total_files: number;
    total_chars: number;
    total_bytes: number;
    sha256: string;
    sqlglot_commit: string;
    sqlmesh_commit: string;
  };
  baseline_pytest: {
    total_tests: number;
    passed: number;
    failed: number;
    elapsed_s: number;
  };
  summary: {
    arm_A: EcosystemArmSummary;
    arm_D: EcosystemArmSummary;
    f1_delta_A_minus_D_pts: number;
    recall_delta_A_minus_D_pts: number;
  };
  cases: EcosystemCase[];
}

export interface RealPRProbe {
  label: string;
  before: string;
  after: string;
  changed: boolean;
}

export interface RealPRItem {
  pr_number: number;
  title: string;
  state: string;
  merged: boolean;
  commit_or_updated_at: string;
  base_sha: string;
  head_sha: string;
  merge_commit_sha: string | null;
  html_url: string;
  kind: string;
  diff_summary?: {
    files_changed?: string[];
    additions?: number;
    deletions?: number;
  };
  verified_behavior: {
    any_behavior_changed: boolean;
    probes: RealPRProbe[];
  };
  savant_prediction: {
    has_behavioral_change: boolean;
    summary: string;
    matches_ground_truth_change_flag: boolean;
    citation_verification: {
      total_citations: number;
      verified_citations: number;
      unverified_citations: number;
      verification_rate: number;
    };
    citation_verification_dual_root?: {
      total_citations?: number;
      verified_citations?: number;
      verified_against_either_root?: number;
      root_verified?: number;
      pkg_verified?: number;
      unverified_citations?: number;
      verification_rate?: number;
    };
  };
  receipt: {
    model: string;
    request_id: string;
    http_status: number;
    prompt_tokens: number;
    cached_tokens: number;
    completion_tokens: number;
    reasoning_tokens: number;
    latency_ms: number;
    total_s: number;
    est_cost_usd: number;
    done_seen: boolean;
  };
}

export interface RealPRsData {
  schema_version: string;
  generated_at: string;
  pinned_cutoff_commit: string;
  pinned_cutoff_date: string;
  summary: {
    n_prs: number;
    n_behavioral_fixes: number;
    n_no_behavior_controls: number;
    change_flag_accuracy: number;
    total_citations: number;
    verified_citations: number;
    verified_citations_dual_root: number;
    citation_verification_note: string;
    total_prompt_tokens: number;
    total_cached_tokens: number;
    total_est_cost_usd: number;
  };
  prs: RealPRItem[];
}

export interface ParityMetricBlock {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  n: number;
  pos: number;
  pred_pos: number;
  precision: number;
  recall: number;
  f1: number;
  mcc: number;
}

export interface ParityArmEntry {
  n_mutants: number;
  overall: ParityMetricBlock;
  deep: ParityMetricBlock;
  total_prompt_tokens: number;
  total_cached_tokens: number;
  total_completion_tokens: number;
  total_est_cost_usd: number;
  total_latency_s: number;
  mean_latency_s: number;
}

export interface ArmECompleteData {
  schema_version: string;
  generated_at: string;
  model: string;
  sqlglot_commit: string;
  mutants: string[];
  arm_e_config: {
    max_tool_calls: number;
    max_context_tokens: number;
    tools: string[];
    reasoning_effort: string;
  };
  parity_summary_13_mutants: {
    A: ParityArmEntry;
    D: ParityArmEntry;
    E: ParityArmEntry;
    blind: ParityArmEntry;
    coverage: ParityArmEntry;
  };
}

export interface McNemarBucket {
  n_items: number;
  arm_a_correct: number;
  comparator_correct: number;
  arm_a_rate: number;
  comparator_rate: number;
  diff_pts: number;
  both_correct: number;
  both_wrong: number;
  b_arm_a_only: number;
  c_comparator_only: number;
  n_discordant: number;
  p_two_sided_exact: number;
  p_sci: string;
  significant_0_05: boolean;
  significant_0_01: boolean;
}

export interface McNemarCohort {
  n_cases: number;
  n_candidates: number;
  n_flips: number;
  n_deep_flips: number;
  comparisons: Record<
    string,
    {
      deep_flips: McNemarBucket;
      all_flips: McNemarBucket;
      all_candidates: McNemarBucket;
    }
  >;
}

export interface StatsMcNemarData {
  schema_version: string;
  generated_at: string;
  method: string;
  cohorts: {
    all_19_cases: McNemarCohort;
    matched_13_mutants: McNemarCohort;
    matched_arm_e_all_17_cases: McNemarCohort;
  };
}

export interface AutopsyArmMetrics {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number;
  recall: number;
  f1: number;
  exact_hits: number;
  exact_total: number;
  receipt?: {
    request_id?: string;
    prompt_tokens?: number;
    cached_tokens?: number;
    total_s?: number;
    cost_usd?: number;
  };
}

export interface FailureAutopsyCase {
  case_id: string;
  file: string;
  line: number;
  function: string;
  diff: string;
  n_candidates: number;
  n_flips: number;
  n_deep_flips: number;
  arms: Record<string, AutopsyArmMetrics>;
  backtrace_verdict: string | null;
}

export interface FailureAutopsyData {
  schema_version: string;
  generated_at: string;
  cases: Record<string, FailureAutopsyCase>;
}

export interface ExtendedBenchData {
  ecosystem: Ecosystem3MData;
  realPrs: RealPRsData;
  armEComplete: ArmECompleteData;
  mcnemar: StatsMcNemarData;
  autopsy: FailureAutopsyData;
}

function readPublicJson<T>(filename: string): T {
  const filePath = path.join(process.cwd(), "public", "data", filename);
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

export function loadExtendedDataServer(): ExtendedBenchData {
  return {
    ecosystem: readPublicJson<Ecosystem3MData>("ecosystem_3m.json"),
    realPrs: readPublicJson<RealPRsData>("real_prs.json"),
    armEComplete: readPublicJson<ArmECompleteData>("arm_e_complete.json"),
    mcnemar: readPublicJson<StatsMcNemarData>("stats_mcnemar.json"),
    autopsy: readPublicJson<FailureAutopsyData>("failure_autopsy.json"),
  };
}
