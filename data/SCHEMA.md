# `data/benchmark.json` schema (v1.0)

Served verbatim by `GET /api/benchmark`. Rebuilt offline with `precog export`; checked with `precog verify`.
All numbers are recomputed from frozen predictions + frozen receipts + the SHA-pinned private answer key.
Floats in metric blocks are rounded to 4 decimals.

## Top level

| key | type | notes |
|---|---|---|
| `schema_version` | string | `"1.0"` |
| `engine_version` | string | package version |
| `generated_at` | string | ISO-8601 UTC |
| `stage` | string | `"gate-8-mutants"` for this export; later exports use a new stage name |
| `headline` | object | hero numbers, see below |
| `model` | object | `{id, reasoning_effort, max_tokens, stream, pricing_per_m_usd: {input, cached_input, output}}` |
| `corpus` | object | packed compiler + 186-file ribbon |
| `oracle` | object | behavior oracle + per-dialect stats |
| `arms` | object | keyed `A`, `D`, `E`, `blind`, `coverage` → `Arm` |
| `comparisons` | object | paired comparisons + sign tests |
| `gate_checks` | object | pre-registered gate thresholds exactly as recorded at freeze time (includes `verdict`) |
| `cases` | `Case[]` | one per mutant (8) |
| `receipts` | `Receipt[]` | every model call behind the numbers (24 = 8 A + 8 D + 8 blind) |
| `reliability` | object | `{A|D|blind: {completed, attempted, rate}}` |
| `honest_losses` | `Loss[]` | where the method lost, tied, or missed a target |
| `arm_e` | object | `{status, max_tool_calls, max_context_tokens, results: []}` (`status = "not_run_in_gate"`) |
| `backtrace` | object | `{status, results: []}` (`status = "not_run_in_gate"`) |
| `mutation_sites` | object | `{count, families: {compare|identity|membership|boolean: string[]}}` |
| `integrity` | object | `{gate_private_sha256, gate_public_sha256, frozen_at, corpus_sha256, corpus_sha256_expected, sqlglot_commit, receipts_sha256}` |

### `headline`
```
cases: int                 candidates: int          flips: int            deep_flips: int
arm_a_f1: float            arm_d_f1: float          arm_a_deep_recall     arm_d_deep_recall
arm_a_precision: float     arm_a_exact: "33/51"     arm_d_exact: "17/51"
prompt_tokens_arm_a: int (measured, 865882)         warm_cache_hit_pct: float
```

### `corpus`
```
repo, commit, files (186), chars, bytes, sha256, tests_held_out (true), verified (bool),
real_prompt_tokens (865882, measured), tokens_per_char (calibration for est_tokens),
subdir_stats: [{subdir, files, chars, est_tokens}]          // sorted by chars desc
file_ribbon:  [{path, subdir, chars, est_tokens, offset_start, offset_end}]   // 186 entries, sorted by path
```
`offset_start`/`offset_end` are character offsets into the packed corpus text (end exclusive); the ribbon
tiles the corpus with a single newline between blocks. `subdir` is `"sqlglot"` for top-level modules,
otherwise the first sub-package (`dialects`, `generators`, `parsers`, `optimizer`, `expressions`, `typing`, ...).

### `oracle`
```
source, cases_total (18328), behaviors (18069 = cases passing at HEAD), dialects, test_methods,
runtime_s_single_core (4.9), flip_definition, deep_definition,
dialect_stats: [{dialect, cases, passing, test_methods}]    // sorted by cases desc
```

### `Arm` (`arms.<id>`)
```
name, context, status: "frozen" | "not_run_in_gate"
cases: int
overall: Metrics            deep: Metrics             missing_preds: int
exact: {hits, total, rate, non_exception_hits, non_exception_total, non_exception_rate,
        exception_type_hits, exception_total}
latency_cost: {calls, attempts, completed, reliability, prompt_tokens_mean, completion_tokens_mean,
               reasoning_tokens_mean, cache_hit_pct_all_calls, cache_hit_pct_warm_calls|null,
               ttft_s_median, total_s_median, total_s_min, total_s_max,
               est_cost_usd_total, est_cost_usd_per_call,
               // Arm A only:
               cold_total_s, warm_total_s_median, cold_est_cost_usd, warm_est_cost_usd_per_call}
```
Arms with `status = "not_run_in_gate"` carry only `name`, `context`, `status`. The coverage arm has
`latency_cost = {calls: 0, est_cost_usd_total: 0}`.

`Metrics = {tp, fp, fn, tn, n, pos, pred_pos, precision, recall, f1, mcc}`

### `comparisons`
```
A_vs_D:     {f1_diff_pts, deep_recall_diff_pts, deep_precision_diff_pts, mcc_diff, exact_diff,
             sign_test_f1: SignTest, sign_test_deep_recall: SignTest}
A_vs_blind: {f1_diff_pts, sign_test_f1: SignTest}
SignTest = {wins, losses, ties, p_two_sided}      // exact binomial, ties excluded
```

### `Case`
```
id ("M01".."M08"), kind ("mutant"), rel, subdir, line, fn, cls_name, mutation_kind ("cmp"|"bool"),
old_line, new_line, diff (unified), fn_span: [start, end], site_id ("S11" etc., replayable live),
n_candidates (24), n_flips, n_deep_flips, n_exception_flips, coverage_pool_size,
decoy_counts: {coverage, same_test, same_class},
arms: { A|D|blind|coverage: CaseArm, E: {ok: false, status: "not_run_in_gate"} },
candidates: Candidate[24]
```
`CaseArm = {ok, overall: Metrics, deep: Metrics, exact_hits, exact_total, missing_preds, ctx_meta, receipt: Receipt|null}`
(`ctx_meta` for D: `{chars, grep_hits, bm25_chunks, n_files}`; for blind: `{repo_tokens: 0}`.)

### `Candidate`
```
id ("C01".."C24"), case_idx (index into data/oracle/cases.json), test, dialect, src, dst, sql,
pretty, identify, current_output,
deep: bool, deep_signals: {lexical_overlap, dialect_file_match, bm25_rank_of_mutated_file},
decoy_source: "coverage" | "same_test" | "same_class" | null   // null for true flips
truth:       {changes: bool, new_output: string|null, is_exception: bool}
predictions: {A|D|blind|coverage: {changes: bool, new_output: string|null, grade: Grade}}
causal_hops: [{file, line, fn, depth}]     // runtime call chain transpile() -> mutated line; flips only
causal_hops_note: string|null              // set when a flip has no per-case chain (import-time code)
```
`Grade = "EXACT_MATCH" | "HIT" | "MISS" | "FALSE_ALARM" | "CORRECT_REJECT"`.
A hop with `file = "..."` marks elided middle frames (`depth` = number elided). `depth > 1` on a
normal hop means consecutive recursive frames in that function were collapsed.

### `Receipt`
```
label, attempt, model, reasoning_effort, request_id (x-request-id), http_status,
prompt_tokens, cached_tokens, completion_tokens, reasoning_tokens,
ttfb_s, ttft_s, total_s, done_seen, finish_reason, error, request_bytes,
est_cost_usd (list price: $0.10/M input, $0.01/M cached input, $0.50/M output incl. reasoning),
case_id, arm
```

### `Loss`
```
{id, severity: "high" | "medium" | "low" | "info", text}
```

## Live API response shapes

`POST /api/oracle/run` `{site_id, new_op?}` →
```
site_id, rel, line, fn, old_op, new_op, old_line, new_line, diff, behaviors_checked, cases_total,
n_flipped, n_exceptions, oracle_ms, elapsed_ms,
flipped: [{case_idx, test, dialect, src, dst, sql, pretty, identify, expected, before, after, is_exception}]  // max 200
```

`POST /api/live/predict` `{site_id, new_op?, arm: "A"|"D", api_key?}` →
```
site, new_op, arm, case_id ("LIVE-S11"), diff, ok, receipt: Receipt, ctx_meta, key_source ("server"|"byo"),
oracle: {n_flipped, n_exceptions, behaviors_checked, oracle_ms, elapsed_ms},
metrics: {overall: Metrics, deep: Metrics, exact_hits, exact_total, exact_non_exc_hits,
          exact_non_exc_total, exception_type_hits, missing_preds},
candidates: [Candidate-like: {id, src, dst, sql, current_output, pretty, identify, case_idx, test,
             truth, prediction: {changes, new_output}, grade, causal_hops}],
flips_total, flips_in_candidates, flips_outside_candidates
```

`POST /api/live/backtrace` `{case_id ("M01".."M08" | "S01".."S48"), api_key?}` →
```
case_id, ok, symptoms: [{case_idx, src, dst, sql, pretty, identify, before, after}],
prediction: {file, line, function, broken_line, replacement_line, rationale, confidence} | null,
truth: {file, line, function, broken_line, head_line},
verification: {localization: {file_match, function_match, line_delta, exact_line, within_window,
                              resolution: "line_window"|"function_anchor"|"file_unique_match"|"ambiguous"|"no_match",
                              resolved_line, resolved_exact},
               status: "APPLIED" | "REJECTED_NON_OPERATOR_OR_NO_MATCH" | "UNKNOWN_FILE"
                       | "PATCH_SYNTAX_ERROR" | "NO_MATCHING_LINE" | "NO_PREDICTION",
               applied_at_line, restored_all, remaining_flips, behaviors_checked, oracle_ms, restores_head_line},
receipt: Receipt, receipts: Receipt[], elapsed_ms, key_source
```

`GET /api/mutation-sites` → `{count, families, sites: [{id, rel, line, kind, fn, old_op, default_new_op,
allowed_ops, old_line, subdir, cls_name, surveyed_flips, gate_mutant, coverage_count, import_time_flips}]}`

`GET /api/cases` → `{stage, count, cases: [{id, kind, rel, subdir, line, fn, diff, site_id, n_candidates,
n_flips, n_deep_flips, arms: {<arm>: {overall?, exact_hits?, exact_total?, ok}}}]}`;
`GET /api/cases/{id}` → full `Case`.
