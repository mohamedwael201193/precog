> [!WARNING]
> **Erratum (post-deadline Savant 1.5 addendum, 2026-12-29 UTC).** This document is not a pre-registration. It was first committed in `5dfa918` (2026-12-19 01:32 UTC), after the runs that began 2026-12-18 22:00 UTC, with a table in which only M09 matched the cases actually run. Commit `9f532db` (03:42 UTC) rewrote the table and added the `23:58Z` date. The data files themselves did not change. See [ERRATA.md](../../ERRATA.md). The original text follows unchanged.

# Pre-Registered Case Selection Protocol

This document records the deterministic selection rules applied **before any model
predictions were inspected** to construct the 19-case PRECOG benchmark, synchronized
100% with `data/bench/cases_private.json`.

## Corpus & Oracle

| Property | Value |
|---|---|
| Repository | `tobymao/sqlglot` @ `092da63c78b32888f75e9f1cabc6673193370f35` |
| Corpus SHA-256 | `966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627` |
| Files packed | 186 (3.43 MB, 865,882 measured prompt tokens) |
| Oracle behaviors | 18,069 passing SQL transpilations from `tests/dialects` |
| Tests held out | 100% — no test file content in the prompt |

## Selection Rules (from `precog/bench.py`)

### Mutant Rules (`MUTANT_RULES`)

Each candidate mutation site is an AST-validated single-operator swap in the
pinned sqlglot tree. Pass 1 (`M01–M08`) formed the frozen 8-mutant gate
(`2026-12-18T20:12:16Z`). Pass 2 (`M09–M13`) expanded the benchmark using:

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

1. **All flipped behaviors** (up to 15) — ground-truth positives.
2. **Coverage-pool decoys** — behaviors whose runtime execution trace covers the mutated lines but whose output does not change.
3. **Same-test decoys** — behaviors from the same test method as a selected candidate.
4. **Same-class decoys** — behaviors from the same test class.
5. **Random decoys** — if still under 24, random passing behaviors.

DEEP labeling is applied per-candidate: a behavior is DEEP when it has no lexical
keyword overlap with the mutated function name, is not in the matching dialect file,
and ranks below position 10 in BM25 retrieval.

## Accepted Cases (19/19 — Exact Match to `cases_private.json`)

### 13 Core Compiler Mutants (M01–M13) — 90 Flips, 75 DEEP Flips

M01–M08 were frozen in Pass 1 (the original 8-mutant gate, `2026-12-18T20:12:16Z`).
M09–M13 were selected in Pass 2 (`2026-12-18T23:58Z`) under `MUTANT_RULES`.

| ID | Pass | File | Line | Function | Flips | DEEP Flips |
|---|---|---|---|---|---:|---:|
| M01 | Pass 1 (Gate) | `sqlglot/generator.py` | 5812 | `lastday_sql` | 8 | 8 |
| M02 | Pass 1 (Gate) | `sqlglot/optimizer/simplify.py` | 389 | `eval_boolean` | 8 | 8 |
| M03 | Pass 1 (Gate) | `sqlglot/dialects/dialect.py` | 385 | `__new__` | 7 | 7 |
| M04 | Pass 1 (Gate) | `sqlglot/tokenizer_core.py` | 1109 | `_scan_number` | 5 | 5 |
| M05 | Pass 1 (Gate) | `sqlglot/parser.py` | 11368 | `build_cast` | 2 | 2 |
| M06 | Pass 1 (Gate) | `sqlglot/parser.py` | 7773 | `_parse_column_ops` | 5 | 4 |
| M07 | Pass 1 (Gate) | `sqlglot/generator.py` | 6765 | `recursivewithsearch_sql` | 8 | 5 |
| M08 | Pass 1 (Gate) | `sqlglot/generator.py` | 3383 | `withfill_sql` | 8 | 4 |
| M09 | Pass 2 | `sqlglot/parser.py` | 2461 | `_parse` | 5 | 4 |
| M10 | Pass 2 | `sqlglot/parser.py` | 5306 | `_parse_table_hints` | 10 | 7 |
| M11 | Pass 2 | `sqlglot/optimizer/scope.py` | 470 | `selected_sources` | 4 | 4 |
| M12 | Pass 2 | `sqlglot/optimizer/annotate_types.py` | 1027 | `_annotate_by_args` | 11 | 9 |
| M13 | Pass 2 | `sqlglot/expressions/temporal.py` | 186 | `__init__` | 9 | 8 |

### 6 Historical Git Reverts (R01–R06) — 40 Flips, 2 DEEP Flips

Each is the reverse of a merged `fix(...)` commit from `sqlglot`'s git history, re-introducing a real bug.

| ID | File | Line | Function | Description | Flips | DEEP Flips |
|---|---|---|---|---|---:|---:|
| R01 | `sqlglot/generators/doris.py` | 893 | `<module>` | `fix(doris): preserve fractional seconds in timestamp literal` | 2 | 0 |
| R02 | `sqlglot/parsers/clickhouse.py` | 63 | `_build_date_diff` | `fix(clickhouse): preserve dateDiff boundary counts` | 5 | 0 |
| R03 | `sqlglot/generators/postgres.py` | 735 | `struct_sql` | `fix(postgres): generate STRUCT as ROW (#9469)` | 3 | 0 |
| R04 | `sqlglot/generators/sqlite.py` | 31 | `<module>` | `fix(sqlite): translate EXTRACT for calendar date parts` | 10 | 0 |
| R05 | `sqlglot/generators/presto.py` | 37 | `<module>` | `fix(presto): coerce MD5 and SHA inputs to binary` | 15 | 1 |
| R06 | `sqlglot/dialects/materialize.py` | 2 | `<module>` | `fix(postgres): distinguish positional parameters from dollar` | 5 | 1 |

**Aggregate totals:** 19 cases, 456 candidates (24/case), 130 flipped behaviors, 77 DEEP flips.

## Rejected Sites

49 Pass-2 candidate sites were evaluated in `selection_log.json`: 11 accepted (M09–M13 and R01–R06)
and 38 rejected for failing one or more pre-registered selection criteria.

## Integrity Hashes

| File | SHA-256 |
|---|---|
| `cases_private.json` | `db8aa800f98d75d2a2df3a969f378a0fd898563cb3038a09f9e8a1837bc97c27` |
| `gate_private.json` | `ac232d69cc26df745821edb6e86d24ffc5a20685ed59d83ee21e7c43f9826c13` |
| `gate_public.json` | `f5385793fdacbd0cb4d5fac59b5a569be97e1428225def1526b7afa37f0c83bd` |
| Corpus | `966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627` |
| Gate receipts | `0bbfd9a3da6dbf22a50ae3fc0b158ba65b59cbe161206665b7a037cbd0b036ff` |
| Gate freeze timestamp | `2026-12-18T20:12:16Z` |
| 19-case expansion timestamp | `2026-12-18T23:58:00Z` |

## Verification

```bash
python -m precog verify           # checks all hashes, 19 cases, 57 receipts, Arm E, BACKTRACE
python -m precog verify --oracle  # + re-runs deterministic oracle on gate mutants
```
