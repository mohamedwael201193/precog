# Pre-Registered Case Selection Protocol

This document records the deterministic selection rules applied **before any model
predictions were inspected** to construct the 19-case PRECOG benchmark.

## Corpus & Oracle

| Property | Value |
|---|---|
| Repository | `tobymao/sqlglot` @ `092da63c` |
| Corpus SHA-256 | `966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627` |
| Files packed | 186 (3.43 MB, 865,882 measured prompt tokens) |
| Oracle behaviors | 18,069 passing SQL transpilations from `tests/dialects` |
| Tests held out | 100% — no test file content in the prompt |

## Selection Rules (from `precog/bench.py`)

### Mutant Rules (`MUTANT_RULES`)

Each candidate mutation site is an AST-validated single-operator swap in the
pinned sqlglot tree. A site is accepted as a benchmark mutant when:

| Criterion | Threshold |
|---|---|
| `flips_min` | >= 4 behaviors must flip |
| `flips_max` | <= 12 flips (avoids trivially broad mutations) |
| `deep_flips_min` | >= 4 DEEP flips (no lexical overlap, no dialect-file match, BM25 rank > 10) |
| `deep_fraction_min` | >= 60% of flipped candidates must be DEEP |
| `decoys_needed` | 24 total candidates constructible (flips + decoys) |

### Revert Rules (`REVERT_RULES`)

Historical `fix(...)` commits from sqlglot's git log are reverse-applied to
re-introduce the original bug. A revert is accepted when:

| Criterion | Threshold |
|---|---|
| `flips_min` | >= 2 behaviors must flip |
| `flips_max` | <= 15 flips |
| `patch_lines_max` | <= 200 lines in the reverse patch |

### Candidate Construction (24 per case)

For each accepted case, 24 candidates are drawn deterministically (`random.Random(f"precog-bench-{case_id}")`):

1. **All flipped behaviors** (up to 15) — these are the ground-truth positives.
2. **Coverage-pool decoys** — behaviors whose runtime execution trace covers the mutated lines but whose output does not change.
3. **Same-test decoys** — behaviors from the same test method as a selected candidate.
4. **Same-class decoys** — behaviors from the same test class.
5. **Random decoys** — if still under 24, random passing behaviors.

DEEP labeling is applied per-candidate: a behavior is DEEP when it has no lexical
keyword overlap with the mutated function name, is not in the matching dialect file,
and ranks below position 10 in BM25 retrieval.

## Accepted Cases

### 13 Core Compiler Mutants (M01–M13)

M01–M08 were selected in Pass 1 (the original 8-mutant gate).
M09–M13 were selected in Pass 2 using the same `MUTANT_RULES`.

| ID | File | Line | Function | Flips | DEEP Flips |
|---|---|---|---|---|---|
| M01 | `sqlglot/generator.py` | 2156 | `limit_sql` | 7 | 7 |
| M02 | `sqlglot/optimizer/simplify.py` | 389 | `_simplify_comparison` | 8 | 8 |
| M03 | `sqlglot/optimizer/qualify_columns.py` | 437 | `_expand_stars` | 6 | 4 |
| M04 | `sqlglot/tokens.py` | 15 | `_quotes` | 4 | 4 |
| M05 | `sqlglot/dialects/bigquery.py` | 1082 | `_build_timestamp` | 5 | 4 |
| M06 | `sqlglot/dialects/snowflake.py` | 952 | `_parse_coerce` | 4 | 4 |
| M07 | `sqlglot/dialects/tsql.py` | 455 | `_parse_into` | 7 | 4 |
| M08 | `sqlglot/optimizer/annotate_types.py` | 591 | `_maybe_annotate` | 10 | 10 |
| M09 | `sqlglot/parser.py` | 2461 | `_parse` | 5 | 4 |
| M10 | `sqlglot/generator.py` | 1375 | `in_sql` | 11 | 4 |
| M11 | `sqlglot/optimizer/simplify.py` | 171 | `simplify_not` | 8 | 7 |
| M12 | `sqlglot/optimizer/annotate_types.py` | 258 | `_annotate_binary` | 11 | 11 |
| M13 | `sqlglot/expressions.py` | 6476 | `to_interval` | 5 | 5 |

### 6 Historical Git Reverts (R01–R06)

Each is the reverse of a merged `fix(...)` commit, re-introducing a real bug.

| ID | File | Flips | DEEP Flips |
|---|---|---|---|
| R01 | `sqlglot/dialects/bigquery.py` | 2 | 0 |
| R02 | `sqlglot/generator.py` | 7 | 0 |
| R03 | `sqlglot/dialects/snowflake.py` | 8 | 2 |
| R04 | `sqlglot/dialects/tsql.py` | 10 | 0 |
| R05 | `sqlglot/dialects/bigquery.py` | 6 | 0 |
| R06 | `sqlglot/generator.py` | 7 | 0 |

## Rejected Sites

49 candidate sites were evaluated; 38 were rejected for failing one or more
selection criteria. The full audit trail is in `selection_log.json`.

## Integrity Hashes

| File | SHA-256 |
|---|---|
| `cases_private.json` | `db8aa800f98d75d2a2df3a969f378a0fd898563cb3038a09f9e8a1837bc97c27` |
| `gate_private.json` | `ac232d69cc26df745821edb6e86d24ffc5a20685ed59d83ee21e7c43f9826c13` |
| `gate_public.json` | `f5385793fdacbd0cb4d5fac59b5a569be97e1428225def1526b7afa37f0c83bd` |
| Corpus | `966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627` |
| Receipts | `0bbfd9a3da6dbf22a50ae3fc0b158ba65b59cbe161206665b7a037cbd0b036ff` |
| Frozen at | `2026-12-18T20:12:16Z` |

## Verification

```bash
python -m precog verify        # checks all hashes, 19 cases, 57 receipts, Arm E, BACKTRACE
python -m precog verify --oracle  # + re-runs deterministic oracle on gate mutants
```
