![PRECOG](docs/readme/banner.svg)

# PRECOG — Whole-Compiler Mental Execution for sqlglot

PRECOG feeds the entire 186-file `tobymao/sqlglot` SQL compiler (3.43 MB, **865,882 real prompt tokens**, `tests/` 100% held out) into **one cached SubQ Savant 1.4 request** ($0.021 mean warm / up to 99.8% steady-state cache) to predict which of **18,069 real SQL behaviors** a 1-line edit will break — and emits the **exact new SQL output string** byte-for-byte (**88.2% exact**, 82/93 non-exception) before a single test executes.

> **[Live Observatory](https://precog-savant.vercel.app)** (no API key needed) · **[Live API](https://precog-api-rhx4.onrender.com/health)** · `python3 -m precog verify` (zero-key offline proof)

---

## 19-Case 5-Arm Controlled Ablation

456 candidates, 130 flips, 77 DEEP flips, 57 verified receipts. Every prediction graded against the deterministic 18,069-behavior oracle (`data/benchmark.json`).

| Arm | Context | Precision | Recall | F1 | DEEP Recall | Exact SQL (Non-Exc) |
|---|---|---:|---:|---:|---:|---:|
| **A: Whole Compiler** | 866K tokens, 1 cached call | **100.00%** | **91.54%** | **95.58%** | **88.31%** | **82/93 (88.2%)** |
| D: 128K BM25 + Grep | ~128K context window | 100.00% | 72.31% | 83.93% | 61.04% | 58/93 (62.4%) |
| E: Agentic Grep (8 cases) | ≤8 tool calls per case | 100.00% | 61.22% | 75.95% | 42.31% | 8/39 (20.5%) |
| Blind | Diff only, 0 repo tokens | 64.34% | 63.85% | 64.09% | 49.35% | 47/93 (50.5%) |
| Coverage Control | All-positive / suite-scope | 28.51% | 100.00% | 44.37% | 100.00% (by construction) | 0/93 (0.0%) |

Bootstrap 95% CI on Arm A – D gap: **[+1.77, +30.53] F1 pts**. Sign test: 6 wins / 1 loss / 12 ties, p = 0.125. Wilcoxon p ≈ 0.063.

### Matched 8-Case Comparison (A vs E vs D)

On the 8 cases where the Agentic Grep arm (E) ran (`M09, M11, M12, M13, R01, R03, R04, R06`; 49 total flips, 39 non-exception flips, 26 DEEP flips):

| Arm | F1 | DEEP Recall | Exact Outputs (Non-Exc) | Exact Outputs (All Flips) |
|---|---:|---:|---:|---:|
| **A: Whole Compiler** | **0.8864** | **69.23%** (18/26) | **29/39 (74.4%)** | **29/49 (59.2%)** |
| E: Agentic Grep (≤8 calls) | 0.7595 | 42.31% (11/26) | 8/39 (20.5%) | 8/49 (16.3%) |
| D: 128K BM25 | 0.7105 | 38.46% (10/26) | 21/39 (53.8%) | 21/49 (42.9%) |

Arm A beats Agentic Grep by **+12.7 F1 pts**, **+26.9 DEEP recall pts**, and **3.6× more exact SQL outputs** (29 vs 8) — while running faster (75 s median vs 117 s Arm E).

### Regime Split: 13 Core Compiler Mutants vs 6 Historical Reverts

| Regime | Arm A F1 | Arm D F1 | Blind F1 | A – D gap | A – Blind gap |
|---|---:|---:|---:|---:|---:|
| **13 Core Mutants (M01–M13)** · 90 flips, 75 DEEP | **0.9412** | 0.7838 | 0.4972 | **+15.74 pts** | **+44.39 pts** |
| **6 Real Reverts (R01–R06)** · 40 flips, 2 DEEP | **0.9873** | 0.9474 | 0.9744 | +4.00 pts | +1.30 pts |

Surface-local single-dialect `fix(...)` PRs do **not** require 866K tokens — Blind scores 0.9744 on reverts. Cross-cutting core compiler edits **do** — Blind collapses to 0.4972 while the whole compiler holds at 0.9412 (+15.74 over 128K RAG, +44.39 over Blind).

### Reverse-Mode BACKTRACE (12 Runs)

Given only broken SQL symptoms (diff hidden), BACKTRACE localizes `file:line` and proposes an operator patch on the **same cached 866K prefix** (`data/bench/backtrace.json`).

| Case | Ground Truth | Arm A | Arm D | Oracle Verdict |
|---|---|---|---|---|
| M04 | `sqlglot/tokenizer_core.py:1109` | `function_anchor` (`line_delta=13`, 0.0% cold) + valid fix | Right file/fn (`line_delta=264`), rejected | **A: 18,069/18,069 restored** |
| M13 | `sqlglot/expressions/temporal.py:186` | Exact line (`line_delta=0`, 99.88% warm) + valid fix | Right file (`line_delta=6`), rejected | **A: 18,069/18,069 restored** |
| M09 | `sqlglot/parser.py:2461` | Wrong file (`tokenizer_core.py`), rejected | Wrong file (`tokenizer_core.py`), rejected | — |
| M10 | `sqlglot/parser.py:5306` | Timeout after 4 attempts (32K reasoning cap + 43 min read timeout) | Wrong file (`expressions/core.py`), rejected | — |
| M11 | `sqlglot/optimizer/scope.py:470` | Wrong file (`generators/exasol.py`), rejected | Wrong file (`generators/exasol.py`), rejected | — |
| M12 | `sqlglot/optimizer/annotate_types.py:1027` | Right file (`line_delta=235`), rejected | Wrong file (`generator.py`), rejected | — |

**Arm A: 2/6 oracle-verified full fixes (3 rejected, 1 timeout). Arm D: 0/6 (6 rejected).**

---

## Why 866K Natural Whole-Compiler + Prefix Cache

**Why not more tokens?** sqlglot's entire compiler *is* 866K tokens. Zero synthetic padding — every token is real production source code that the model reads end-to-end.

**Why Savant specifically?** Dynamic dispatch (`getattr(self, f"{key}_sql")`), multi-hop AST transforms, and cross-file type propagation break lexical retrieval and bounded grep agents. The 13-mutant regime proves this: 128K BM25 loses 15.74 F1 pts, Agentic Grep loses 12.7 pts, and Blind loses 44.39 pts — all because they cannot trace execution across file boundaries.

**Economics:** Savant 1.4 prefix caching averages **89.1% mean warm** (up to **99.88% steady-state**, with cold/partial misses disclosed in `data/bench/receipts.json`), bringing warm Arm A calls to **$0.021/call mean** (~$0.53 for all 19 Arm A calls; ~$0.98 across all 57 A/D/Blind calls).

**18,069 behaviors as a wind tunnel:** sqlglot's 4.9 s local oracle is the scientific instrument that makes deterministic ground-truth grading possible. In production, enterprise compiler/database CI takes 20–90 minutes. PRECOG predicts failures in ~75 s from a cached prefix — and BACKTRACE localizes faults from symptoms alone when no reproducer exists.

```mermaid
graph LR
    A[Git Diff] --> B[Corpus Pack<br>186 files · SHA-256 pinned]
    B --> C[Savant 1.4<br>866K cached prefix]
    C --> D[24 Predictions<br>changed? + exact new SQL]
    D --> E[Oracle<br>18,069 behaviors]
    E --> F[Graded Receipt<br>F1 · DEEP · Exact]
    C -.->|BACKTRACE| G[Symptoms → file:line<br>+ operator patch]
    G --> E
```

---

## Quick Start

```bash
pip install -r requirements-dev.txt
bash scripts/fetch_sqlglot.sh            # sqlglot @ 092da63c → data/sqlglot_clone
python -m precog verify --oracle         # zero-key: all 19 cases, 57 receipts, oracle re-runs
python -m precog oracle --list           # 48 safe swap sites
python -m precog oracle S11              # run all 18,069 behaviors on one swap (~5 s)
SUBQ_API_KEY=... python -m precog run S11 --arm A
SUBQ_API_KEY=... python -m precog backtrace M01
python -m precog export --out /tmp/benchmark.json
python -m precog serve --port 8000
pytest
```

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

---

## Honest Losses & Limitations

| Finding | Detail |
|---|---|
| **M13 full miss** | Arm A scored 0.000 F1 vs Arm D 0.364 — a complete failure on `expressions/temporal.py` |
| **Statistical power** | Sign test p = 0.125, Wilcoxon p ≈ 0.063 (Bootstrap 95% CI [+1.77, +30.53] excludes zero) |
| **BACKTRACE** | 2/6 oracle-verified fixes; M10 timed out at 43 min; 3 Arm A patches rejected by oracle |
| **Surface reverts** | 6 single-dialect `fix(...)` reverts (R01–R06) do not require whole-compiler context (Blind = 0.9744 F1) |
| **Latency** | 75.0 s warm median (missed 25 s target); cold start 40.9 s |
| **Single codebase** | Validated on sqlglot only; generality to other compilers is unproven |

---

## Layout

```
precog/            engine
  corpus.py        SHA-256-pinned packer + 186-file ribbon
  oracle.py        18,069-behavior oracle, AST-validated operator-swap whitelist
  savant.py        streaming SubQ Savant 1.4 client with full receipts
  arms.py          Arms A, D, E (agentic grep), Blind, Coverage
  backtrace.py     BACKTRACE: symptoms → file:line + oracle-verified patch
  verify.py        zero-key offline verification (19 cases, 57 receipts)
  cli.py           precog command
api/server.py      FastAPI service (parallel Savant + Oracle)
data/benchmark.json  frozen benchmark
data/bench/        19-case predictions, receipts, selection log, PREREG.md
web/               Next.js observatory (Vercel)
```

## Safety

The live oracle never executes caller-supplied code. A request names a site id and an operator. The engine re-parses the file, confirms a single comparison/boolean node sits at the recorded columns, swaps the operator for another member of the same family (`== != < <= > >=`, `is / is not`, `in / not in`, `and / or`), re-parses again, and runs the result in a throwaway copy. BACKTRACE patches are applied only when they differ from the broken line purely by operator tokens.

## Deploy

`render.yaml` + `Dockerfile`. The image fetches sqlglot at the pinned commit and verifies the corpus SHA-256 at build time. Set `SUBQ_API_KEY` as a secret and optionally `PRECOG_CORS_ORIGINS`.
