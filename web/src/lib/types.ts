import { z } from "zod";

export const MetricSetSchema = z.object({
  tp: z.number(),
  fp: z.number(),
  fn: z.number(),
  tn: z.number(),
  n: z.number(),
  pos: z.number(),
  pred_pos: z.number(),
  precision: z.number(),
  recall: z.number(),
  f1: z.number(),
  mcc: z.number(),
});

export const PrecogReceiptSchema = z.object({
  label: z.string().optional().default(""),
  attempt: z.number().optional(),
  reasoning_effort: z.string().optional(),
  request_id: z.string().optional().default("n/a"),
  http_status: z.number().optional().default(200),
  prompt_tokens: z.number().optional().default(0),
  cached_tokens: z.number().optional().default(0),
  completion_tokens: z.number().optional(),
  reasoning_tokens: z.number().optional(),
  ttfb_s: z.number().optional(),
  ttft_s: z.number().optional().default(0),
  total_s: z.number().optional().default(0),
  done_seen: z.boolean().optional().default(true),
  finish_reason: z.string().optional(),
  error: z.string().nullable().optional(),
  request_bytes: z.number().optional(),
  cost_usd: z.number().nullable().optional(),
  corpus_sha256: z.string().optional(),
  gate_sha256: z.string().optional(),
});

export const CandidatePredSchema = z.object({
  pred_changed: z.boolean(),
  pred_output: z.string().nullable(),
  exact_match: z.boolean(),
});

export const CandidateSchema = z.object({
  id: z.string(),
  src: z.string(),
  dst: z.string(),
  sql: z.string(),
  head_output: z.string(),
  oracle_changed: z.boolean(),
  oracle_output: z.string().nullable(),
  oracle_is_exception: z.boolean().optional().default(false),
  is_deep: z.boolean(),
  is_coverage_decoy: z.boolean(),
  decoy_source: z.string().nullable().optional(),
  bm25_rank: z.number().nullable().optional(),
  test_name: z.string().optional().default(""),
  arm_a: CandidatePredSchema,
  arm_d: CandidatePredSchema,
});

export const HopSchema = z.object({
  file: z.string(),
  line: z.number(),
  label: z.string(),
  is_dispatch: z.boolean().optional(),
});

export const PerMutSummarySchema = z.object({
  overall: MetricSetSchema,
  deep: MetricSetSchema,
  exact_hits: z.number(),
  exact_total: z.number(),
  prompt_tokens: z.number().optional(),
  cached_tokens: z.number().optional(),
  ttft_s: z.number().optional(),
  total_s: z.number().optional(),
  request_id: z.string().optional(),
  done_seen: z.boolean().optional(),
});

export const PrecogCaseSchema = z.object({
  id: z.string(),
  kind: z.enum(["mutant", "real_revert"]),
  source_tag: z.string(),
  file: z.string(),
  line: z.number(),
  symbol: z.string().optional().default(""),
  cls_name: z.string().optional().default(""),
  mutation_kind: z.string().optional().default("operator_swap"),
  diff_removed: z.string(),
  diff_added: z.string(),
  diff: z.string().optional().default(""),
  file_angle: z.object({
    start_deg: z.number(),
    end_deg: z.number(),
    mid_deg: z.number(),
    chars: z.number(),
    group: z.string(),
  }),
  hops: z.array(HopSchema),
  affected_dialects: z.array(z.string()),
  n_flips: z.number(),
  n_deep_flips: z.number(),
  arm_a_summary: PerMutSummarySchema,
  arm_d_summary: PerMutSummarySchema,
  candidates: z.array(CandidateSchema),
  receipt_a: PrecogReceiptSchema,
  receipt_d: PrecogReceiptSchema.optional(),
});

export const ArmStatsSchema = z.object({
  name: z.string(),
  overall: MetricSetSchema,
  deep: MetricSetSchema,
  exact_hits: z.number(),
  exact_total: z.number(),
  exact_rate: z.number(),
  exact_non_exc_hits: z.number(),
  exact_non_exc_total: z.number(),
  deep_exact_hits: z.number(),
  deep_exact_total: z.number(),
  deep_exact_rate: z.number(),
  median_latency_s: z.number().nullable(),
  median_prompt_tokens: z.number().nullable(),
  overall_cache_pct: z.number(),
  warm_cache_pct: z.number(),
  receipts: z.array(PrecogReceiptSchema),
});

export const RibbonGroupSchema = z.object({
  id: z.string(),
  label: z.string(),
  files: z.number(),
  chars: z.number(),
  share: z.number(),
  start_deg: z.number(),
  end_deg: z.number(),
  color: z.string(),
});

export const LiveCatalogItemSchema = z.object({
  id: z.string(),
  file: z.string(),
  line: z.number(),
  symbol: z.string(),
  swap_label: z.string(),
  old_line: z.string(),
  new_line: z.string(),
});

export const BenchmarkDataSchema = z.object({
  schema_version: z.string(),
  dataset_label: z.string(),
  corpus: z.object({
    repo: z.string(),
    license: z.string(),
    commit: z.string(),
    files: z.number(),
    chars: z.number(),
    sha256: z.string(),
    oracle_cases: z.number(),
    oracle_runtime_s: z.number(),
  }),
  freeze: z.object({
    gate_private_sha256: z.string(),
    gate_public_sha256: z.string(),
    frozen_at: z.string(),
    n_mutants: z.number(),
    total_candidates: z.number(),
    total_flips: z.number(),
    total_deep_flips: z.number(),
  }),
  dialects: z.array(
    z.object({
      slug: z.string(),
      cases: z.number(),
    })
  ),
  ribbon: z.object({
    total_files: z.number(),
    total_chars: z.number(),
    prompt_tokens_full: z.number(),
    prompt_tokens_baseline: z.number(),
    baseline_share: z.number(),
    groups: z.array(RibbonGroupSchema),
  }),
  arms: z.object({
    A: ArmStatsSchema,
    D: ArmStatsSchema,
    E: ArmStatsSchema.nullable(),
    blind: ArmStatsSchema,
    coverage: ArmStatsSchema,
  }),
  cases: z.array(PrecogCaseSchema),
  live_catalog: z.array(LiveCatalogItemSchema),
});

export type BenchmarkData = z.infer<typeof BenchmarkDataSchema>;
export type PrecogCase = z.infer<typeof PrecogCaseSchema>;
export type PrecogCandidate = z.infer<typeof CandidateSchema>;
export type PrecogReceipt = z.infer<typeof PrecogReceiptSchema>;
export type ArmStats = z.infer<typeof ArmStatsSchema>;
export type RibbonGroup = z.infer<typeof RibbonGroupSchema>;
export type LiveCatalogItem = z.infer<typeof LiveCatalogItemSchema>;
