![PRECOG](docs/readme/banner.svg)

# PRECOG — Whole-Compiler & Whole-Ecosystem Mental Execution

PRECOG feeds entire codebases verbatim into **one cached SubQ Savant 1.4 prefix** — scaling from the complete 186-file `tobymao/sqlglot` compiler (**865,882 real prompt tokens**, `tests/` 100% held out) up to a **3,005,450-token cross-repository ecosystem** (`tobymao/sqlglot` + `TobikoData/sqlmesh`, **624 Python files**) — to predict exact downstream test failures and byte-for-byte SQL output changes before a single test executes.

> **[Live Observatory](https://precog-savant.vercel.app)** (no API key needed) · **[Live API](https://precog-api-rhx4.onrender.com/health)** · `python3 -m precog verify` (zero-key offline proof)

---

## 3.0M-Token Cross-Repo Ecosystem Proof (`sqlglot` + `sqlmesh`)

Can an upstream 1-line edit in `tobymao/sqlglot` (`092da63c`) predict which downstream `TobikoData/sqlmesh` (`6f9be725`) `pytest` cases fail — across **624 Python files** (186 `sqlglot` + 248 `sqlmesh` + 190 `sqlmesh/tests`, 12.1 MB, SHA-256 `d592e32a1acd…`)? Graded against real `pytest` execution (69/69 baseline passing, 12 real failing tests across E01, E02, E03; `data/bench/ecosystem_3m.json`).

| Arm | Avg Prompt Tokens | TP / FP / FN | Micro Precision | Micro Recall | Micro F1 | Exact Case Match | Warm Cache Hit | Avg Latency | Est. Cost (Warm) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Arm A — Whole-Ecosystem (3.0M)** | **3,005,450** | **12 / 0 / 0** | **100.00%** | **100.00%** | **1.0000** | **3/3 (100%)** | **99.94%** | **179.4 s** | **$0.034/call** |
| Arm D — 128K BM25 Retrieval | 119,165 | 9 / 5 / 3 | 64.29% | 75.00% | 0.6923 | 1/3 (33.3%) | 0.00% | 233.5 s | $0.022/call |

- **+30.77 Micro F1 pts** and **+25.00 Recall pts** over 128K retrieval — with **23.2% lower average latency** (179.4 s vs 233.5 s) because warm KV prefix caching (`99.94%`, 3,003,776 cached tokens on E02 & E03) eliminates redundant reasoning.
- **Verified Savant 1.4 Receipts (Arm A):** `E01` `req_proxy_mxtvknjw_a1wchv` (cold, 3,005,434 tok, F1 1.0000), `E02` `req_proxy_mxtvr50m_vnr3po` (warm 99.94%, 3,005,465 tok, $0.0348, F1 1.0000), `E03` `req_proxy_mxtvtwl2_bxf5yc` (warm 99.94%, 3,005,452 tok, $0.0339, F1 1.0000).

---

## 19-Case 5-Arm Controlled Ablation (`sqlglot` 866K)

456 candidates, 130 flips, 77 DEEP flips, 57 verified receipts. Every prediction graded against the deterministic 18,069-behavior oracle (`data/benchmark.json`).

| Arm | Context | Precision | Recall | F1 | DEEP Recall | Exact SQL (Non-Exc) |
|---|---|---:|---:|---:|---:|---:|
| **A: Whole Compiler** | 866K tokens, 1 cached call | **100.00%** | **91.54%** | **95.58%** | **88.31%** | **82/93 (88.2%)** |
| D: 128K BM25 + Grep | ~128K context window | 100.00% | 72.31% | 83.93% | 61.04% | 58/93 (62.4%) |
| Blind | Diff only, 0 repo tokens | 64.34% | 63.85% | 64.09% | 49.35% | 47/93 (50.5%) |
| Coverage Control | All-positive / suite-scope | 28.51% | 100.00% | 44.37% | 100.00% (by construction) | 0/93 (0.0%) |

### Complete 13/13 Mutant 5-Arm Parity (M01–M13)

All 5 arms evaluated on the exact same 13 core compiler mutants (312 candidates, 90 flips, 75 DEEP flips; `data/bench/arm_e_complete.json`):

| Arm | TP / FP / FN | Precision | Recall | Overall F1 | MCC | DEEP Recall | DEEP F1 | Mean Latency |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **A: Whole Compiler (866K)** | **80 / 0 / 10** | **100.00%** | **88.89%** | **0.9412** | **0.9223** | **88.00%** | **0.9362** | **87.5 s** |
| D: 128K BM25 + Grep | 58 / 0 / 32 | 100.00% | 64.44% | 0.7838 | 0.7505 | 61.33% | 0.7603 | 166.8 s |
| E: Agentic Grep (≤8 calls, ≤128K) | 53 / 1 / 37 | 98.15% | 58.89% | 0.7361 | 0.6998 | 60.00% | 0.7438 | 101.4 s |
| Blind (0 repo tokens) | 45 / 46 / 45 | 49.45% | 50.00% | 0.4972 | 0.2918 | 48.00% | 0.5414 | 152.3 s |
| Coverage Control | 90 / 222 / 0 | 28.85% | 100.00% | 0.4478 | 0.0000 | 100.00% | 0.4934 | 0.0 s |

### Exact Two-Sided McNemar Significance (`data/bench/stats_mcnemar.json`)

Exact binomial tail on discordant pairs `(b = Arm A only, c = Comparator only)`:

| Cohort | Comparison | Arm A Correct | Comparator Correct | Discordant (`b` / `c`) | Delta | Exact Two-Sided `p` |
|---|---|---:|---:|---:|---:|---:|
| All 19 Cases (77 DEEP) | **Arm A vs Arm D** (DEEP Flips) | 68/77 (88.3%) | 47/77 (61.0%) | 23 / 2 | +27.27 pts | **`1.943e-05`** |
| All 19 Cases (130 Flips) | **Arm A vs Arm D** (All Flips) | 119/130 (91.5%) | 94/130 (72.3%) | 27 / 2 | +19.23 pts | **`1.624e-06`** |
| All 19 Cases (77 DEEP) | **Arm A vs Blind** (DEEP Flips) | 68/77 (88.3%) | 38/77 (49.4%) | 31 / 1 | +38.96 pts | **`1.537e-08`** |
| Matched 13 Mutants (75 DEEP) | **Arm A vs Arm E** (DEEP Flips) | 66/75 (88.0%) | 45/75 (60.0%) | 23 / 2 | +28.00 pts | **`1.943e-05`** |
| Matched 13 Mutants (90 Flips) | **Arm A vs Arm E** (All Flips) | 80/90 (88.9%) | 53/90 (58.9%) | 29 / 2 | +30.00 pts | **`4.629e-07`** |

### Regime Split: 13 Core Mutants vs 6 Real Reverts

| Regime | Arm A F1 | Arm D F1 | Blind F1 | A – D gap | A – Blind gap |
|---|---:|---:|---:|---:|---:|
| **13 Core Mutants (M01–M13)** · 90 flips, 75 DEEP | **0.9412** | 0.7838 | 0.4972 | **+15.74 pts** | **+44.39 pts** |
| **6 Real Reverts (R01–R06)** · 40 flips, 2 DEEP | **0.9873** | 0.9474 | 0.9744 | +4.00 pts | +1.30 pts |

Surface-local single-dialect `fix(...)` PRs do **not** require 866K tokens — Blind scores 0.9744 on reverts. Cross-cutting core compiler edits **do** — Blind collapses to 0.4972 while the whole compiler holds at 0.9412.

---

## 4 Real Post-Cutoff Upstream `sqlglot` PRs (`data/bench/real_prs.json`)

Evaluated strictly on upstream `tobymao/sqlglot` PRs opened or updated **after** pinned cutoff commit `092da63c` (`2026-12-18T17:48:27Z`): **4/4 (100%) change-flag accuracy** (3 behavioral fixes + 1 typing-only control), total cost **$0.1303** across 3,036,707 prompt tokens (2,274,688 cached).

| PR | Kind | Ground Truth | Savant Flag | Citations Verified | Receipt `x-request-id` |
|---|---|---|---|---:|---|
| [#9674](https://github.com/tobymao/sqlglot/pull/9674) `fix: prevent quoted EXTRACT fields from being emitted as SQL` | Behavioral fix | Changed | Match ✓ | 0/3 strict · 3/3 dual-root | `req_proxy_mxtve3an_gbpgv4` |
| [#9672](https://github.com/tobymao/sqlglot/pull/9672) `fix(sqlite): preserve collation and sort direction in table primary keys` | Behavioral fix | Changed | Match ✓ | 4/6 | `req_proxy_mxtvh6sc_wm0vo0` |
| [#9667](https://github.com/tobymao/sqlglot/pull/9667) `fix(duckdb): preserve binary LPAD and RPAD semantics` | Behavioral fix | Changed | Match ✓ | 6/11 | `req_proxy_mxtvkr5q_dqyac7` |
| [#9671](https://github.com/tobymao/sqlglot/pull/9671) `fix: correct iter_expressions return type for mypyc` | Typing-only control | Unchanged | Match ✓ | 0/0 | `req_proxy_mxtvrwhf_yqq0qh` |

> **Transparent citation verification:** 10/20 citations verify strictly against the repo root and **13/20** dual-root (PR #9674 cited paths relative to `sqlglot/`, all 3 verify against `sqlglot/`; PR #9672 cited 2 occurrences of `_parse_primary_key_part`, a new method added by the PR itself and therefore absent from the pre-PR checkout).

---

## Reverse-Mode BACKTRACE (12 Runs)

Given only broken SQL symptoms (diff hidden), BACKTRACE localizes `file:line` and proposes an operator patch on the **same cached 866K prefix** (`data/bench/backtrace.json`).

| Case | Ground Truth | Arm A | Arm D | Oracle Verdict |
|---|---|---|---|---|
| M04 | `sqlglot/tokenizer_core.py:1109` | `function_anchor` (`line_delta=13`) + valid fix | Right file/fn (`line_delta=264`), rejected | **A: 18,069/18,069 restored** |
| M13 | `sqlglot/expressions/temporal.py:186` | Exact line (`line_delta=0`, 99.88% warm) + valid fix | Right file (`line_delta=6`), rejected | **A: 18,069/18,069 restored** |
| M09 | `sqlglot/parser.py:2461` | Wrong file (`tokenizer_core.py`), rejected | Wrong file (`tokenizer_core.py`), rejected | — |
| M10 | `sqlglot/parser.py:5306` | Timeout after 4 attempts | Wrong file (`expressions/core.py`), rejected | — |
| M11 | `sqlglot/optimizer/scope.py:470` | Wrong file (`generators/exasol.py`), rejected | Wrong file (`generators/exasol.py`), rejected | — |
| M12 | `sqlglot/optimizer/annotate_types.py:1027` | Right file (`line_delta=235`), rejected | Wrong file (`generator.py`), rejected | — |

**Arm A: 2/6 oracle-verified full fixes (3 rejected, 1 timeout). Arm D: 0/6 (6 rejected).**

---

## Honest Failure Autopsy (`M13` & `M10`)

Grounded in frozen receipts (`data/bench/failure_autopsy.json` & `data/bench/failure_autopsy.md`):

- **M13 (`sqlglot/expressions/temporal.py:186`, `__init__`, `req_proxy_mxtjiw2k_kvnp1p`):** Complete Arm A false-negative miss (**0/9 flips**, 0.0000 F1) while Arm D and Arm E each caught 2/9 (0.3636 F1). Arm A failed to trace how inverting `isinstance(unit, Column) and len(unit.parts) != 1` skips unit unabbreviation on `LAST_DAY` / `DATE_TRUNC` / `EOMONTH`.
- **M10 (`sqlglot/parser.py:5306`, `_parse_table_hints`, `req_proxy_mxtj7cfl_uf2zd1`):** Arm A detected **10/10 flips** (1.0000 F1, 0 FP, 0 FN), but scored **0/10 exact string matches** because Savant emitted `EXCEPTION: ParseError` without the exact `Line 1, Col: N` offset message. On reverse-mode BACKTRACE, Arm A timed out after 4 attempts.

---

## `precog check` CLI & Drop-In GitHub Action Quickstart

### CLI

```bash
pip install -r requirements-dev.txt

# Check any local repository diff with deterministic citation verification + auto-generated pytest
SUBQ_API_KEY=... python3 -m precog check \
  --repo ./my-repo \
  --diff origin/main...HEAD \
  --out-test tests/test_precog_regression.py \
  --json
```

### Drop-In GitHub Action (`action.yml` & `.github/workflows/precog-pr-gate.yml`)

```yaml
- name: Run Precog behavioral regression check
  uses: mohamedwael201193/precog@main
  with:
    subq-api-key: ${{ secrets.SUBQ_API_KEY }}
    repo-path: .
    diff-ref: origin/main...HEAD
    out-test: precog-generated-tests/test_precog_regression.py
    fail-on-high: "true"
```

### Offline Verification & Benchmark Commands

```bash
bash scripts/fetch_sqlglot.sh            # sqlglot @ 092da63c → data/sqlglot_clone
python3 -m precog verify                 # zero-key offline proof (all JSONs, hashes, receipts)
python3 -m precog verify --oracle        # include deterministic 18,069-SQL oracle replay
python3 -m precog oracle --list          # 48 AST-validated safe operator-swap sites
python3 -m precog oracle S11             # run all 18,069 behaviors on one swap (~5 s)
SUBQ_API_KEY=... python3 scripts/ecosystem_bench.py --out data/bench/ecosystem_3m.json
python3 -m precog serve --port 8000
pytest -v
```

---

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Corpus files + SHA-256, behaviors, `live_key_configured` |
| GET | `/api/benchmark` | Frozen `data/benchmark.json` |
| GET | `/api/cases`, `/api/cases/{id}` | Per-case detail: all arms' predictions, grades, causal hops, receipts |
| GET | `/api/mutation-sites` | 48 AST-validated swap sites |
| POST | `/api/oracle/run` | `{site_id, new_op?}` — real oracle in isolated temp dir |
| POST | `/api/live/predict` | `{site_id, new_op?, arm, api_key?}` — model + oracle in parallel |
| POST | `/api/live/backtrace` | `{case_id, api_key?}` — reverse localization + patch verification |

Live calls use the server key (15/hour/IP rate limit) or a caller-supplied `api_key` (used only for that request, never logged or stored).

## Safety & Deploy

The live oracle never executes caller-supplied code. A request names a site id and an operator; the engine re-parses the file, verifies a single comparison/boolean node sits at the recorded columns, swaps the operator within its family, re-parses again, and runs in a throwaway temp directory. Deploy via `render.yaml` + `Dockerfile` (API) and `web/` (Vercel).
