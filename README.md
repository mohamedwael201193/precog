![PRECOG](docs/readme/banner.svg)

# PRECOG — Whole-Compiler Mental Execution for sqlglot

PRECOG feeds the entire 186-file `tobymao/sqlglot` SQL compiler (3.43 MB, **865,882 real prompt tokens**, `tests/` 100% held out) into **one cached SubQ Savant 1.4 request** ($0.011–$0.021 warm) to predict which of **18,069 real SQL behaviors** a 1-line edit will break — and emits the **exact new SQL output string** byte-for-byte (**88.2% exact**, 82/93 non-exception) before a single test executes.

> **[Live Observatory](https://precog-savant.vercel.app)** (no API key needed) · **[Live API](https://precog-api-rhx4.onrender.com/health)** · `python3 -m precog verify` (zero-key offline proof)

---

## 19-Case 5-Arm Controlled Ablation

456 candidates, 130 flips, 77 DEEP flips, 57 verified receipts. Every prediction graded against the deterministic 18,069-behavior oracle.

| Arm | Context | F1 | DEEP Recall | Exact SQL | Precision |
|---|---|---|---|---|---|
| **A: Whole Compiler** | 866K tokens, 1 cached call | **95.58%** | **88.31%** | 82/93 (88.2%) | **100%** |
| D: 128K BM25 + Grep | ~128K context window | 83.93% | 61.04% | 58/93 (62.4%) | 100% |
| E: Agentic Grep (8 cases) | ≤8 tool calls per case | 75.95% | 42.31% | 8/49 (16.3%) | 100% |
| Blind | Diff only, 0 repo tokens | 64.09% | 48.05% | 44/93 (47.3%) | 72.3% |
| Coverage Control | All-positive / suite-scope | 44.37% | 100% (by construction) | 0/93 | 28.5% |

Bootstrap 95% CI on Arm A – D gap: **[+1.77, +30.53] F1 pts**. Sign test: 6 wins / 1 loss, p = 0.125. Wilcoxon p ≈ 0.063.

### Matched 8-Case Comparison (A vs E vs D)

On the 8 cases where the Agentic Grep arm (E) ran (M09, M11, M12, M13, R01, R03, R04, R06):

| Arm | F1 | DEEP Recall | Exact Outputs |
|---|---|---|---|
| **A: Whole Compiler** | **0.8864** | **69.2%** | **29/49** |
| E: Agentic Grep (≤8 calls) | 0.7595 | 42.3% | 8/49 |
| D: 128K BM25 | 0.7105 | 38.5% | 21/49 |

Arm A beats Agentic Grep by **+12.7 F1 pts**, **+26.9 DEEP recall pts**, and **3.6× more exact SQL outputs** (29 vs 8) — while running faster (75 s median vs 117 s Arm E).

### Regime Split: 13 Core Compiler Mutants vs 6 Historical Reverts

| Regime | Arm A F1 | Arm D F1 | Blind F1 | A – D gap | A – Blind gap |
|---|---|---|---|---|---|
| **13 Core Mutants (M01–M13)** · 75 DEEP flips | **0.9412** | 0.7838 | 0.4972 | **+15.74 pts** | **+44.4 pts** |
| **6 Real Reverts (R01–R06)** · 2 DEEP flips | **0.9873** | 0.9474 | 0.9744 | +3.99 pts | +1.29 pts |

Surface-local single-dialect `fix(...)` PRs do **not** require 866K tokens — Blind scores 0.974 on reverts. Cross-cutting core compiler edits **do** — Blind collapses to 0.497 while the whole compiler holds at 0.941 (+15.7 over 128K RAG, +44.4 over Blind).

### Reverse-Mode BACKTRACE (12 Runs)

Given only broken SQL symptoms (diff hidden), BACKTRACE localizes `file:line` and proposes an operator patch on the **same cached 866K prefix**.

| Case | Arm A | Arm D | Oracle Verdict |
|---|---|---|---|
| M04 (`tokenizer_core.py`) | Correct line + valid fix | Wrong file | **A: 18,069/18,069 restored** |
| M13 (`expressions/temporal.py`) | Exact line match | Wrong line | **A: 18,069/18,069 restored** |
| M09 (`parser.py`) | Wrong file | Wrong file | — |
| M11 (`dialects/exasol.py`) | Nearby file | Nearby file | — |
| M12 (`optimizer/annotate_types.py`) | Wrong target | Wrong target | — |
| M10 (`optimizer/simplify.py`) | Timeout (43 min) | Wrong file | — |

**Arm A: 2/6 oracle-verified full fixes. Arm D: 0/6.**

---

## Why 866K Natural Whole-Compiler + 99.8% Prefix Cache

**Why not more tokens?** sqlglot's entire compiler *is* 866K tokens. Zero synthetic padding — every token is real production source code that the model reads end-to-end.

**Why Savant specifically?** Dynamic dispatch (`getattr(self, f"{key}_sql")`), multi-hop AST transforms, and cross-file type propagation break lexical retrieval and bounded grep agents. The 13-mutant regime proves this: 128K BM25 loses 15.7 F1 pts, Agentic Grep loses 12.7 pts, and Blind loses 44.4 pts — all because they cannot trace execution across file boundaries.

**Economics:** Savant 1.4's 89–99.8% prefix caching makes whole-compiler mental execution cost **$0.011–$0.021 per call** (~$0.98 for all 57 benchmark calls). Rival long-context models trigger steep >200K pricing cliffs ($2–$10+/1M input tokens).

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
python -m precog serve --port 8000
pytest
```

### CLI: Pre-Merge Prediction

```bash
precog predict --diff PR.patch           # predict which behaviors break
precog check --diff PR.patch --arm A     # grade against oracle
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
| **BACKTRACE** | 2/6 oracle-verified fixes; M10 timed out at 43 min; 3 patches rejected by oracle |
| **Surface reverts** | 6 single-dialect `fix(...)` reverts (R01–R06) do not require whole-compiler context (Blind = 0.974 F1) |
| **Latency** | 75 s warm median (missed 25 s target); cold start ~41 s |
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
