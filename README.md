> [!NOTE]
> **Post-deadline Savant 1.5 addendum** (started 2026-12-29 UTC). The submitted Contextmaxxing entry is frozen at commit [`14a2b6d`](https://github.com/mohamedwael201193/precog/tree/14a2b6df172da146223d13ec70604260c54a90e4). This branch corrects the description of those Savant 1.4 results; see [**ERRATA.md**](ERRATA.md). The frozen data is unchanged, and no Savant 1.5 results are reported here. The live site and the original post still show the earlier wording.

<p align="center">
  <a href="https://precog-savant.vercel.app">
    <img src="docs/readme/precog-banner.svg" alt="PRECOG: Whole-compiler and 3.005M-token cross-repo behavioral regression prediction on SubQ Savant 1.4." width="100%">
  </a>
</p>

<p align="center">
  <a href="https://precog-savant.vercel.app"><img src="https://img.shields.io/badge/LIVE_APP-precog--savant.vercel.app-EE3F23?style=for-the-badge&labelColor=111111" alt="Live App"></a>
  <a href="https://precog-api-rhx4.onrender.com/health"><img src="https://img.shields.io/badge/LIVE_API-RENDER_ONLINE-EE3F23?style=for-the-badge&labelColor=111111" alt="Live API"></a>
  <a href="#3005m-cross-repo-ecosystem-demonstration"><img src="https://img.shields.io/badge/ECOSYSTEM_DEMO-1.0000_F1_(n%3D3)-262626?style=for-the-badge&labelColor=111111" alt="3.005M Ecosystem F1"></a>
  <a href="#19-case-ablation--1313-mutant-5-arm-parity"><img src="https://img.shields.io/badge/SINGLE--REPO_F1-0.9558_@_866K-262626?style=for-the-badge&labelColor=111111" alt="Single-Repo F1"></a>
  <a href="#19-case-ablation--1313-mutant-5-arm-parity"><img src="https://img.shields.io/badge/PER_CASE_VS_128K-6W_1L_12T_(p%3D0.125)-262626?style=for-the-badge&labelColor=111111" alt="Case-level sign test"></a>
  <a href="#independent-judge-verification--reproduction"><img src="https://img.shields.io/badge/OFFLINE_AUDIT-24%2F24_PASS-059669?style=for-the-badge&labelColor=111111" alt="Offline Verification"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-262626?style=for-the-badge&labelColor=111111" alt="MIT License"></a>
</p>

<h3 align="center">
  Read the whole compiler. Predict what one change flips.<br>
  Whole-compiler &amp; 3.005M-token cross-repo behavioral regression prediction in one cached Savant 1.4 pass.
</h3>

<p align="center">
  <a href="https://precog-savant.vercel.app"><b>Live Command Deck</b></a>&nbsp;·&nbsp;
  <a href="https://precog-savant.vercel.app/judges"><b>Judges Ledger</b></a>&nbsp;·&nbsp;
  <a href="https://precog-savant.vercel.app/live"><b>Live Lab</b></a>&nbsp;·&nbsp;
  <a href="https://precog-savant.vercel.app/docs"><b>Docs</b></a>&nbsp;·&nbsp;
  <a href="#3005m-cross-repo-ecosystem-demonstration"><b>3.005M Demo</b></a>&nbsp;·&nbsp;
  <a href="#drop-in-precog-check-cli--github-action"><b>PR Gate CLI</b></a>&nbsp;·&nbsp;
  <a href="ERRATA.md"><b>Errata</b></a>&nbsp;·&nbsp;
  <a href="https://x.com/Mowael777/status/2134190023666757744"><b>Demo Video</b></a>
</p>

> [!IMPORTANT]
> Metrics, `request_id`s, token counts, cache rates, latency and cost come from the frozen artifacts in [`data/benchmark.json`](data/benchmark.json) and [`data/bench/`](data/bench/), with corrected statistics in [`data/addendum/errata_stats.json`](data/addendum/errata_stats.json). Ground truth comes from executing 18,069 `sqlglot` behaviors and 69 `sqlmesh` tests, with no model grading. `python3 scripts/sync_docs.py --check` confirms the headline figures, case table and receipt ledger match.

> [!TIP]
> **30-second Judge Verification Path** — audit all 24 cryptographic hashes, frozen receipts, 5-arm parity tables, BACKTRACE runs, and 3.005M cross-repo metrics offline with zero API key:
> ```bash
> python3 -m precog verify && python3 -m precog check --help
> ```

---

## Demo Video

<p align="center">
  <a href="https://x.com/Mowael777/status/2134190023666757744"><img src="docs/readme/demo-video-thumb.jpg" alt="Watch the PRECOG demo video on X" width="480"></a><br>
  <a href="https://x.com/Mowael777/status/2134190023666757744">▶ Watch the 66-second demo on X</a><br>
  <sub>Posted 2026-12-19 07:32 UTC with the original entry. It predates the <a href="ERRATA.md">errata</a>.</sub>
</p>

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [19-Case Ablation & 13/13 Mutant 5-Arm Parity](#19-case-ablation--1313-mutant-5-arm-parity)
3. [3.005M Cross-Repo Ecosystem Demonstration](#3005m-cross-repo-ecosystem-demonstration)
4. [Production Tour](#production-tour)
5. [Architecture & Dataflow](#architecture--dataflow)
6. [Honest Failure Autopsy (M13 & M10)](#honest-failure-autopsy-m13--m10)
7. [BACKTRACE Reverse Debugging Proof](#backtrace-reverse-debugging-proof)
8. [4 Upstream `sqlglot` PRs](#4-upstream-sqlglot-prs)
9. [Complete 67-Receipt Audit Ledger](#complete-67-receipt-audit-ledger)
10. [Trust Model & Honest Boundaries](#trust-model--honest-boundaries)
11. [Drop-In `precog check` CLI & GitHub Action](#drop-in-precog-check-cli--github-action)
12. [Independent Judge Verification & Reproduction](#independent-judge-verification--reproduction)
13. [Judging Criteria Map](#judging-criteria-map)
14. [Links & License](#links--license)

---

## Executive Summary

When a one-line change lands in a compiler (`sqlglot`) or an upstream library consumed by a downstream orchestrator (`sqlmesh`), determining which behaviors will silently flip requires tracing execution across dynamic `getattr` dispatch tables, metaclass dialect registries, multi-layer AST rewrites, and cross-repository call graphs.

- **Results are counted per case.** Full context beat 128K retrieval on more cases than it lost, but most cases tied and the difference is not statistically significant. The lead over a prompt with no repository is significant.
- **The advantage comes from synthetic mutants.** On historical bug reverts, the no-repository prompt was nearly as good. Mutants were selected for flips that lexical retrieval ranks poorly, which favors full context.
- **The 3.005M run is a three-case demonstration.** `tobymao/sqlglot` (186 files) and `TobikoData/sqlmesh` (438 files) were packed into one prompt of 624 files.

<!-- sync:cost -->
- **Full context cost more than retrieval in the 3.005M demonstration.** Total estimated cost was **$0.3779** against **$0.0664** (5.69x). The two warm calls cost $0.0348 and $0.0339, against $0.0235 and $0.0225 for retrieval on the same cases.
- **Latency depended on the cache.** Over all three calls the mean was 179.4 s against 233.5 s. The two warm calls averaged 117.6 s against 240.6 s; the cold call was slower, 302.8 s against 219.2 s.
<!-- /sync -->

<!-- sync:summary -->
| Evidence | Scale | Savant 1.4 whole context | Comparison |
| :--- | :--- | :--- | :--- |
| **Case-level sign test** ([`json`](data/addendum/errata_stats.json)) | 19 cases | **6W/1L/12T**, p = 0.125 vs retrieval | **10W/0L/9T**, p = 0.00195 vs blind |
| **19-case single repo** ([`json`](data/benchmark.json)) | 186 files · 865,882 tok · 18,069 behaviors | **0.9558 F1** · 88.31% DEEP recall · 82/93 exact | 0.8393 F1 · 61.04% DEEP recall · 58/93 exact |
| **13-mutant 5-arm** ([`json`](data/bench/arm_e_complete.json)) | 312 candidates · 75 DEEP | **0.9412 F1** · 100.0% precision · 0.9223 MCC | Arm D 0.7838 · Arm E 0.7361 |
| **3.005M demonstration** ([`json`](data/bench/ecosystem_3m.json)) | 624 files · 3,005,450 tok · 3 curated mutations | **1.0000 F1** · 3/3 exact · $0.3779 | 0.6923 F1 · 1/3 exact · $0.0664 |
| **BACKTRACE** ([`json`](data/bench/backtrace.json)) | 6 mutants, no trace | **2/6 restored** | Arm D 0/6 restored |
| **Upstream PRs** ([`json`](data/bench/real_prs.json)) | 4 PRs · $0.1303 | Yes/no flag 4/4 · citations 10/20 strict, 13/20 dual-root | Always answering yes scores 3/4 |
<!-- /sync -->

---

## 19-Case Ablation & 13/13 Mutant 5-Arm Parity

Pinned `tobymao/sqlglot@092da63c` (186 files, 3,437,879 chars, SHA-256 `966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627`, 865,882 prompt tokens, `tests/` held out). Each case gives every arm the same 24 candidate behaviors, drawn from 18,069 behaviors in 32 `tests/dialects` test modules. The case selection was documented after the runs and is not a pre-registration ([ERRATA.md](ERRATA.md)).

### Case-level statistics

<!-- sync:case_stats -->
| Full context (Arm A) vs | Cases | Wins / losses / ties | Exact two-sided sign test |
| :--- | :--- | :---: | :---: |
| 128K retrieval (Arm D) | All 19 cases | 6W/1L/12T | p = 0.125 |
| Agentic grep (Arm E) | 13 mutants | 5W/1L/7T | p = 0.219 |
| No repository (Blind) | All 19 cases | 10W/0L/9T | p = 0.00195 |
| 128K retrieval (Arm D) | 13 mutants | 5W/1L/7T | p = 0.219 |
| 128K retrieval (Arm D) | 6 historical reverts | 1W/0L/5T | p = 1.000 |
| No repository (Blind) | 6 historical reverts | 1W/0L/5T | p = 1.000 |

One observation per case, comparing per-case F1. The lead over retrieval is not significant at the 0.05 level. The earlier headline p = 1.943e-05 (vs Arm D on DEEP flips; also 1.943e-05 vs Arm E on DEEP flips, 4.629e-07 vs Arm E on all flips, 1.537e-08 vs Blind on DEEP flips) is a per-flip McNemar test. It treats flips from the same case as independent, so it overstates the evidence: M02 and M12 supply 16 of the 23 DEEP flips that only Arm A caught against Arm D. Source: [`data/addendum/errata_stats.json`](data/addendum/errata_stats.json).
<!-- /sync -->

### Synthetic mutants and historical reverts

<!-- sync:groups -->
| Group | Cases | Flips (DEEP) | Arm A caught | Arm D caught | Blind caught |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Synthetic mutants | 13 | 90 (75) | 80/90 (0 FP) | 58/90 (0 FP) | 45/90 (46 FP) |
| Historical reverts | 6 | 40 (2) | 39/40 (0 FP) | 36/40 (0 FP) | 38/40 (0 FP) |
<!-- /sync -->

### F1 with recall and precision

<!-- sync:arms -->
| Arm | 19 cases: F1 | Recall | Precision | 13 mutants: F1 | Recall | Precision |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Arm A | 0.9558 | 0.9154 | 1.0000 | 0.9412 | 0.8889 | 1.0000 |
| Arm D | 0.8393 | 0.7231 | 1.0000 | 0.7838 | 0.6444 | 1.0000 |
| Arm E | n/a | n/a | n/a | 0.7361 | 0.5889 | 0.9815 |
| Blind | 0.6409 | 0.6385 | 0.6434 | 0.4972 | 0.5000 | 0.4945 |
| All-positive control | 0.4437 | 1.0000 | 0.2851 | 0.4478 | 1.0000 | 0.2885 |
<!-- /sync -->

<p align="center">
  <img src="docs/readme/benchmark-5arm-ablation.svg" alt="F1 by arm on the 19-case and 13-mutant sets, with case-level sign tests: 6W/1L/12T vs retrieval and 10W/0L/9T vs blind." width="100%">
</p>

<details>
<summary><b>Complete 19-Case Per-Mutant Breakdown (M01–M13, R01–R06)</b></summary>

<br>

Computed directly from [`data/benchmark.json`](data/benchmark.json). Each case contains 24 candidate behaviors (456 total, 130 flips: 93 non-exception SQL output changes + 37 exception flips; 77 DEEP). Exact counts exact output string matches on non-exception flips (Arm A total: 82/93 exact + 36/37 exception class = 118/130).

| Case | Site | Cand / Flips (DEEP) | Arm A F1 (Exact) | Arm D F1 (Exact) | Blind F1 (Exact) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **M01** | `generator.py:5812` | 24 / 8 (8) | 1.0000 (0/8) | 1.0000 (0/8) | 0.7273 (0/8) |
| **M02** | `optimizer/simplify.py:389` | 24 / 8 (8) | 1.0000 (8/8) | 0.0000 (0/8) | 0.0000 (0/8) |
| **M03** | `dialects/dialect.py:385` | 24 / 7 (7) | 1.0000 (7/7) | 1.0000 (1/7) | 0.0000 (0/7) |
| **M04** | `tokenizer_core.py:1109` | 24 / 5 (5) | 1.0000 (3/5) | 0.5714 (2/5) | 0.7500 (1/5) |
| **M05** | `parser.py:11368` | 24 / 2 (2) | 1.0000 (2/2) | 1.0000 (2/2) | 0.0000 (0/2) |
| **M06** | `parser.py:7773` | 24 / 5 (4) | 0.8889 (3/5) | 0.5714 (2/5) | 0.3704 (0/5) |
| **M07** | `generator.py:6765` | 24 / 8 (5) | 1.0000 (8/8) | 1.0000 (8/8) | 1.0000 (8/8) |
| **M08** | `generator.py:3383` | 24 / 8 (4) | 1.0000 (2/8) | 1.0000 (2/8) | 0.4000 (0/8) |
| **M09** | `parser.py:2461` | 24 / 5 (4) | 1.0000 (0/5) | 0.8889 (0/5) | 0.9091 (0/5) |
| **M10** | `parser.py:5306` | 24 / 10 (7) | 1.0000 (0/10) | 1.0000 (0/10) | 1.0000 (0/10) |
| **M11** | `optimizer/scope.py:470` | 24 / 4 (4) | 1.0000 (3/4) | 1.0000 (4/4) | 1.0000 (4/4) |
| **M12** | `optimizer/annotate_types.py:1027` | 24 / 11 (9) | 1.0000 (11/11) | 0.1667 (0/11) | 0.0000 (0/11) |
| **M13** | `expressions/temporal.py:186` | 24 / 9 (8) | 0.0000 (0/9) | 0.3636 (2/9) | 0.0000 (0/9) |
| **R01** | `generators/doris.py:893` | 24 / 2 (0) | 1.0000 (2/2) | 1.0000 (2/2) | 1.0000 (2/2) |
| **R02** | `parsers/clickhouse.py:63` | 24 / 5 (0) | 1.0000 (5/5) | 1.0000 (5/5) | 1.0000 (5/5) |
| **R03** | `generators/postgres.py:735` | 24 / 3 (0) | 1.0000 (3/3) | 1.0000 (3/3) | 1.0000 (3/3) |
| **R04** | `generators/sqlite.py:31` | 24 / 10 (0) | 1.0000 (10/10) | 1.0000 (10/10) | 1.0000 (10/10) |
| **R05** | `generators/presto.py:37` | 24 / 15 (1) | 1.0000 (15/15) | 1.0000 (15/15) | 0.9655 (14/15) |
| **R06** | `dialects/materialize.py:2` | 24 / 5 (1) | 0.8889 (0/5) | 0.3333 (0/5) | 0.8889 (0/5) |

</details>

---

## 3.005M Cross-Repo Ecosystem Demonstration

<p align="center">
  <img src="docs/readme/benchmark-3m-ecosystem.svg" alt="Three-case demonstration: full 3.005M context 1.0000 F1 at $0.3779 total, 128K retrieval 0.6923 F1 at $0.0664 total." width="100%">
</p>

Upstream `tobymao/sqlglot@092da63c` (186 files) + downstream `TobikoData/sqlmesh@6f9be725` (`sqlmesh/sqlmesh` 248 files + `sqlmesh/tests` 190 files) = **624 Python files · 12,104,570 chars · SHA-256 `d592e32a1acd2efd8de7f14767baa93d5ccb5434796f7195d1357d020106215d`**. Ground truth: **69 baseline-passing `sqlmesh` pytest tests** (1.918 s baseline). Full raw receipts are inside the [67-receipt audit ledger](#complete-67-receipt-audit-ledger) below.

This is a demonstration, not an open-discovery benchmark. It uses three curated mutations. Both arms chose from a fixed list of 69 tests, the 190 `sqlmesh/tests` files were in the full prompt, and the retrieval query included the test names. Running those tests directly took 1.918 s.

---

## Production Tour

These screenshots show the frozen live site as submitted. They predate the [errata](ERRATA.md) and still display some withdrawn wording.

### 1 · Whole-Compiler Command Deck

<p align="center">
  <img src="docs/screenshots/hero-command-deck.png" alt="PRECOG Command Deck hero showing navbar badge SUBQ SAVANT 1.4 · 3.0M TOKENS, interactive Mental Execution Matrix, and verified benchmark KPIs." width="100%">
</p>

**Whole-Compiler Command Deck** — Live SUBQ SAVANT 1.4 · 3.0M TOKENS status pill, interactive 6-layer Mental Execution Matrix (LEX → PAR → AST → OPT → GEN → dialects) across verified mutations (M02, M04, M12), and single-repo (95.6% F1, 88.3% DEEP recall) and 3.005M cross-repo (1.0000 vs 0.6923 Micro F1, 99.94% warm cache) KPIs at [`precog-savant.vercel.app`](https://precog-savant.vercel.app).

### 2 · Context Comparison Chart

<p align="center">
  <img src="docs/screenshots/wall-128k-ecosystem-3m.png" alt="The submitted comparison chart, since corrected." width="100%">
</p>

**Context Comparison Chart** — The submitted chart shown here mixed F1 from different benchmarks in one progression. On this branch it compares arms only within the same set of cases.

### 3 · Judges Ledger · 3.0M Cross-Repo Proof

<p align="center">
  <img src="docs/screenshots/judges-ecosystem-3m.png" alt="Judges Proof Ledger 3.0M Cross-Repo Proof tab comparing Arm A against Arm D across 69 real sqlmesh pytest tests." width="100%">
</p>

**Judges Ledger · 3.0M Cross-Repo Tab (`/judges?tab=ecosystem`)** — Side-by-side verified comparison of Arm A (12/0/0, 1.0000 F1, 3/3 EM, 99.94% warm) vs Arm D (9/5/3, 0.6923 F1, 1/3 EM) across 69 real `sqlmesh` pytest tests.

### 4 · BACKTRACE Reverse Causality

<p align="center">
  <img src="docs/screenshots/backtrace-real-receipts.png" alt="BACKTRACE reverse debugging sculptural split section showing M13:A exact line localization at sqlglot/expressions/temporal.py:186 with 99.88% warm cache." width="100%">
</p>

**BACKTRACE Reverse Causality** — Given only failing SQL symptoms with zero stack trace, Savant 1.4 pinpoints `sqlglot/expressions/temporal.py:186` (M13:A, 99.88% warm) and restores all **18,069/18,069** behaviors.

### 5 · Judges Ledger · Real Upstream PRs & CLI

<p align="center">
  <img src="docs/screenshots/judges-real-prs-cli.png" alt="Judges Proof Ledger Real Upstream PRs and CLI tab showing PR #9674 and PR #9672 cards with styled inline code pills and verified receipts." width="100%">
</p>

**Judges Ledger · Real PRs & CLI Tab (`/judges?tab=real-prs`)** — Yes/no change flag matched on 4 of 4 `sqlglot` PRs (#9674, #9672, #9667, #9671), where always answering yes scores 3/4. Total cost **$0.1303**.

### 6 · Optical Glass Live Execution & BACKTRACE Chamber

<p align="center">
  <img src="docs/screenshots/live-lab-chamber.png" alt="Interactive Live Savant 1.4 and BACKTRACE Lab showing the 16:9 optical glass laser chamber and 48 safe AST mutation sites." width="100%">
</p>

**Live Lab (`/live`)** — Streams directly from [`precog-api-rhx4.onrender.com`](https://precog-api-rhx4.onrender.com/health) across **48 server-allowlisted AST mutation sites** (S01–S48), running either the full 865,882-token cached Savant 1.4 pass or **Reverse · BACKTRACE** localization from symptoms alone.

---

## Architecture & Dataflow

### Prefix-Cached 3.005M-Token Cross-Repo Lifecycle

<p align="center"><img src="docs/readme/arch-prefix-lifecycle.svg" alt="PRECOG Prefix-Cached 3.005M-Token Cross-Repo Lifecycle" width="100%" /></p>

<sub>Every 3.005M cross-repo call shares one deterministic 624-file prefix (`d592e32a...6215d`), with 99.94% warm reuse. Warm calls were faster than retrieval and the cold call was slower; all three cost more.</sub>

### End-to-End System Topology

<p align="center"><img src="docs/readme/arch-system-topology.svg" alt="PRECOG End-to-End System Topology" width="100%" /></p>

- [`precog/`](precog/) — Core engine: `corpus.py`, `oracle.py` (18,069 SQL behaviors), `arms.py`, `backtrace.py`, `check.py`, `verify.py` (24 checks), `cli.py`.
- [`scripts/ecosystem_bench.py`](scripts/ecosystem_bench.py) — Standalone 3.005M-token cross-repo (`sqlglot` + `sqlmesh`) runner and pytest oracle.
- [`api/`](api/) — FastAPI backend on Render serving live Savant 1.4 streams and 48 allowlisted AST swap sites (S01–S48).
- [`web/`](web/) — Next.js App Router frontend on Vercel (`/`, `/live`, `/judges`, `/docs`).
- [`action.yml`](action.yml) & [`.github/workflows/precog-pr-gate.yml`](.github/workflows/precog-pr-gate.yml) — Composite GitHub Action and ready-to-copy PR gate workflow.
- [`data/`](data/) — Frozen [`benchmark.json`](data/benchmark.json) and [`data/bench/*.json`](data/bench/) proof ledger.

---

## Honest Failure Autopsy (M13 & M10)

Source: [`data/bench/failure_autopsy.json`](data/bench/failure_autopsy.json) & [`data/bench/failure_autopsy.md`](data/bench/failure_autopsy.md)

| Case | Forward Outcome | Why It Happened | BACKTRACE Recovery |
| :--- | :--- | :--- | :--- |
| **M13** · `temporal.py:186` | **0/9** (F1 = 0.0000, 9 FN, 20.1 s) | Short pass under-predicted 3-dialect unit-canonicalization cascade | **APPLIED** · exact line 186, **18,069/18,069** restored |
| **M10** · `parser.py:5306` | **10/10** flips (F1 = 1.0000, 0/10 exact) | Oracle checks dynamic column offsets inside traceback strings | **NO_PREDICTION** · 3 length caps + 1 timeout (2579.6 s) |

<details>
<summary><b>Read Full Forensic Autopsy (M13 & M10)</b></summary>

<br>

### M13 — `sqlglot/expressions/temporal.py:186` (`__init__`) · Complete Forward Miss, Full BACKTRACE Recovery

- **Mutation & receipt:** Flipping `len(unit.parts) != 1` to `== 1` inside `DateTrunc.__init__` flips 9/24 candidates (8 DEEP). Forward Arm A (`req_proxy_mxtjiw2k_kvnp1p`, 866,353 prompt / 866,304 cached tok, 20.054 s, $0.009335) predicted **0/9** (F1 = 0.0000, 0 FP, 9 FN), while Arms D and E each caught 2/9 (F1 = 0.3636, P = 1.0000).
- **Why it happened:** The guard inverts `Column` unit canonicalization across `DateTrunc` subclasses, leaking unquoted or misquoted unit tokens across **3 target dialects** (exasol, teradata, postgres) originating from **6 source dialects** (presto, bigquery, tsql, spark, snowflake, databricks) and **4 expression paths** (`LAST_DAY_OF_MONTH`, `DATE_TRUNC`, `EOMONTH`, `LAST_DAY`). For example, presto→exasol `LAST_DAY_OF_MONTH` emits `DATE_TRUNC("month", ...)` instead of `DATE_TRUNC('MONTH', ...)`, bigquery→teradata `DATE_TRUNC(..., WEEK)` emits raw `WEEK` instead of `'DAY'`, and tsql→postgres `EOMONTH(GETDATE())` emits bare `month` instead of `'MONTH'`. In a short 20.1 s reasoning pass, forward Arm A under-predicted the downstream dialect unit-canonicalization cascade.
- **Recovery in reverse mode:** When given those 9 failing SQL pairs with zero diff, BACKTRACE M13:A (`req_proxy_mxtnwt6z_6lyr6m`, 99.88% cached, 166.428 s, $0.016629) localized exact line 186 (`delta=0`) and was **APPLIED**, restoring **18,069/18,069** behaviors with 0 remaining flips. Arm D BACKTRACE (`req_proxy_mxto0hph_jzj6jy`) was rejected (`line_delta=6`).

### M10 — `sqlglot/parser.py:5306` (`_parse_table_hints`) · Perfect Flip Detection, Formatting & Timeout Limits

- **Mutation & receipt:** Changing `self._parse_function() or self._parse_var(any_token=True)` to `and` flips 10/24 candidates (7 DEEP). Forward Arm A (`req_proxy_mxtj7cfl_uf2zd1`, 866,011 prompt / 81,792 cached tok, 124.786 s, $0.082302) — as well as Arm D, Arm E, and Blind — achieved **10/10 flip detection (F1 = 1.0000, 0 FP, 0 FN)** and exact exception class (`ParseError`).
- **Why exact match was 0/10:** Every predicted flip returned `EXCEPTION: ParseError`, whereas the deterministic oracle checks the full formatted traceback string including dynamic character column offsets (e.g., `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 33.`).
- **Why BACKTRACE returned NO_PREDICTION:** In reverse mode (M10:A), attempts 1–3 (`req_proxy_mxtnlkzv_zyro1w`, `req_proxy_mxtnqyks_8qs41z`, `req_proxy_mxtnwifb_6vct55`) each hit `finish_reason=length` after spending all 32,000 reasoning tokens before emitting content; attempt 4 (`req_proxy_mxto2e6w_x25zje`) hit `TimeoutError` after 2579.557 s. Arm D (`req_proxy_mxtnlp0k_jlfxna`) emitted a plausible but incorrect diagnosis in `sqlglot/expressions/core.py:1324` (`Expr.error_messages`) and was rejected (non-operator or no match).

</details>

---

## BACKTRACE Reverse Debugging Proof

Source: [`data/bench/backtrace.json`](data/bench/backtrace.json) · Given **only** failing SQL symptom pairs (`before → after`) with zero diff and zero stack traces, localize `file:line` and verify an operator-only patch across all **18,069** behaviors.

| Run | Full `request_id` | Cache Hit % | Latency / Cost | Localization | Oracle Verdict |
| :--- | :--- | ---: | ---: | :--- | :--- |
| **M13:A** | `req_proxy_mxtnwt6z_6lyr6m` | **99.88%** | 166.4 s · **$0.0166** | `temporal.py:186` (`delta=0`) | **APPLIED · 18,069/18,069** |
| **M04:A** | `req_proxy_mxtngpza_dumz47` | 0.00% cold | 226.5 s · $0.0977 | `tokenizer_core.py:1122` (truth: 1109) | **APPLIED · 18,069/18,069** |
| **M09:A** | `req_proxy_mxtngq1l_2ss8zb` | 1.89% | 203.8 s · $0.0944 | `tokenizer_core.py:756` (miss) | **REJECTED** |
| **M11:A** | `req_proxy_mxtnpqlr_by3g08` | **99.95%** | 126.6 s · $0.0156 | `generators/exasol.py:176` (miss) | **REJECTED** |
| **M12:A** | `req_proxy_mxtpm43s_gnm97s` | **99.99%** | 225.5 s · $0.0201 | `annotate_types.py:792` (truth: 1027) | **REJECTED** |
| **M10:A** | `req_proxy_mxto2e6w_x25zje` | — | 2579.6 s | Timeout / no prediction | **NO_PREDICTION (TIMEOUT)** |
| **M04:D** | `req_proxy_mxtngpzt_dsqxpx` | 0.00% | 226.7 s · $0.0216 | `tokenizer_core.py:845` (`delta=264`) | **REJECTED** |
| **M09:D** | `req_proxy_mxtnl3sp_a4rmhf` | 0.00% | 215.9 s · $0.0190 | `tokenizer_core.py:758` (miss) | **REJECTED** |
| **M10:D** | `req_proxy_mxtnlp0k_jlfxna` | 0.00% | 215.8 s · $0.0211 | `expressions/core.py:1324` (miss) | **REJECTED** |
| **M11:D** | `req_proxy_mxtnqbzh_l5wzj1` | 0.00% | 120.7 s · $0.0175 | `generators/exasol.py:174` (miss) | **REJECTED** |
| **M12:D** | `req_proxy_mxtnsxc7_5inx0s` | 0.00% | 181.3 s · $0.0213 | `generator.py:4029` (miss) | **REJECTED** |
| **M13:D** | `req_proxy_mxto0hph_jzj6jy` | 0.00% | 198.2 s · $0.0176 | `temporal.py:192` (`delta=6`) | **REJECTED** |

> **Verified reverse-patch excerpt — M13:A (`req_proxy_mxtnwt6z_6lyr6m`, `line_window` resolved at exact line 186, oracle runtime 5.36 s):**
>
> ```diff
> --- a/sqlglot/expressions/temporal.py
> +++ b/sqlglot/expressions/temporal.py
> @@ -186,1 +186,1 @@
> -            isinstance(unit, Column) and len(unit.parts) == 1
> +            isinstance(unit, Column) and len(unit.parts) != 1
> ```
>
> **Honest BACKTRACE tally:** Arm A **2/6 restored** (M13:A, M04:A), **3 rejected**, **1 timeout** vs Arm D **0/6 restored**.

---

## 4 Upstream `sqlglot` PRs

Source: [`data/bench/real_prs.json`](data/bench/real_prs.json) · Four `tobymao/sqlglot` pull requests opened or updated after the pinned commit `092da63c` (2026-12-18T17:48:27Z). Total: **3,036,707 prompt tok**, **2,274,688 cached tok**, **$0.130338 total cost**.

| PR | Kind | Change Flag | Citations (Dual-Root) | Cost | Summary |
| :--- | :--- | :---: | :---: | ---: | :--- |
| **[#9674](https://github.com/tobymao/sqlglot/pull/9674)** | Fix | **Match** (True) | **3/3** (0/3 strict) | $0.014735 | Quoted `EXTRACT` fields emitted as SQL (`sqlglot/`-relative citations) |
| **[#9672](https://github.com/tobymao/sqlglot/pull/9672)** | Fix | **Match** (True) | **4/6** | $0.015672 | SQLite collation/sort in PKs (2 cite newly added method) |
| **[#9667](https://github.com/tobymao/sqlglot/pull/9667)** | Fix | **Match** (True) | **6/11** | $0.023264 | DuckDB binary `LPAD` / `RPAD` semantics |
| **[#9671](https://github.com/tobymao/sqlglot/pull/9671)** | Control | **Match** (False) | 0/0 | $0.076667 | Typing-only `iter_expressions` fix (0 runtime change) |
| **Total** | **3+1** | **4 / 4** | **13/20** (10/20 strict) | **$0.130338** | All HTTP 200 [DONE] receipts below |

The flag only asks whether behavior changed; always answering yes scores 3/4. Individual findings were not executed. On #9667, six of eleven findings describe the binary LPAD/RPAD rewrite that the PR itself makes.

---

## Complete 67-Receipt Audit Ledger

<details>
<summary><b>Expand all 67 server-issued HTTP 200 [DONE] API receipts (6 ecosystem + 4 real PRs + 57 single-repo)</b></summary>

<br>

#### 3.005M Ecosystem Receipts (6 HTTP 200 Calls)

| Case · Arm | `request_id` | Prompt / Cached | Latency | Cost | Score |
| :--- | :--- | ---: | ---: | ---: | :---: |
| **E01 · A** | `req_proxy_mxtvknjw_a1wchv` | 3,005,434 / 0 | 302.8 s | $0.309207 | 1.0000 (EM) |
| **E01 · D** | `req_proxy_mxtvw6wp_8ncpcd` | 126,224 / 0 | 219.2 s | $0.020410 | 0.6667 (Miss) |
| **E02 · A** | `req_proxy_mxtvr50m_vnr3po` | 3,005,465 / 3,003,776 | 129.0 s | $0.034788 | 1.0000 (EM) |
| **E02 · D** | `req_proxy_mxtw0wa7_l4lkyk` | 119,915 / 0 | 240.0 s | $0.023495 | 0.6000 (Miss) |
| **E03 · A** | `req_proxy_mxtvtwl2_bxf5yc` | 3,005,452 / 3,003,776 | 106.3 s | $0.033869 | 1.0000 (EM) |
| **E03 · D** | `req_proxy_mxtw61sw_9ucvpf` | 111,356 / 0 | 241.2 s | $0.022499 | 1.0000 (EM) |

#### Upstream PR Receipts (4 HTTP 200 Calls)

| PR · Kind | `request_id` | Prompt / Cached | Latency | Cost | Citations |
| :--- | :--- | ---: | ---: | ---: | :---: |
| **#9674 · Fix** | `req_proxy_mxtve3an_gbpgv4` | 758,759 / 758,656 | 143.0 s | $0.014735 | 3/3 |
| **#9672 · Fix** | `req_proxy_mxtvh6sc_wm0vo0` | 758,878 / 758,016 | 164.7 s | $0.015672 | 4/6 |
| **#9667 · Fix** | `req_proxy_mxtvkr5q_dqyac7` | 760,476 / 758,016 | 332.7 s | $0.023264 | 6/11 |
| **#9671 · Control** | `req_proxy_mxtvrwhf_yqq0qh` | 758,594 / 0 | 32.9 s | $0.076667 | 0/0 |

#### 19-Case Single-Repo Receipts (57 HTTP 200 Calls: 19 A + 19 D + 19 Blind)

| Case · Arm | `request_id` | Prompt / Cached | Latency | Cost | Status |
| :--- | :--- | ---: | ---: | ---: | :---: |
| **M01 · A** | `req_proxy_mxtfcww8_jwbn91` | 865,882 / 0 | 40.9 s | $0.088323 | 200 DONE |
| **M02 · A** | `req_proxy_mxtfdsnu_rkqvng` | 866,028 / 864,640 | 42.5 s | $0.011158 | 200 DONE |
| **M03 · A** | `req_proxy_mxtfdski_i3j6o1` | 865,675 / 864,640 | 54.0 s | $0.011700 | 200 DONE |
| **M04 · A** | `req_proxy_mxtfepfe_j8am3w` | 866,407 / 864,640 | 97.5 s | $0.013925 | 200 DONE |
| **M05 · A** | `req_proxy_mxtfeydd_4mdsfh` | 865,762 / 864,640 | 95.2 s | $0.013463 | 200 DONE |
| **M06 · A** | `req_proxy_mxtfgsjg_v8c2ky` | 866,419 / 864,640 | 107.2 s | $0.014316 | 200 DONE |
| **M07 · A** | `req_proxy_mxtfgzni_ibvr3z` | 867,718 / 864,640 | 28.7 s | $0.011087 | 200 DONE |
| **M08 · A** | `req_proxy_mxtfhlwq_ykbvs2` | 866,373 / 864,640 | 32.2 s | $0.010445 | 200 DONE |
| **M09 · A** | `req_proxy_mxtj7cf9_g8usjl` | 866,361 / 0 | 97.2 s | $0.088784 | 200 DONE |
| **M10 · A** | `req_proxy_mxtj7cfl_uf2zd1` | 866,011 / 81,792 | 124.8 s | $0.082302 | 200 DONE |
| **M11 · A** | `req_proxy_mxtj7ce9_sqrqlb` | 866,102 / 73,728 | 75.0 s | $0.081288 | 200 DONE |
| **M12 · A** | `req_proxy_mxtjnuaj_cy43s2` | 866,700 / 866,688 | 322.7 s | $0.020455 | 200 DONE |
| **M13 · A** | `req_proxy_mxtjiw2k_kvnp1p` | 866,353 / 866,304 | 20.1 s | $0.009335 | 200 DONE |
| **R01 · A** | `req_proxy_mxtja0nh_b0fy7x` | 866,993 / 864,640 | 33.5 s | $0.010202 | 200 DONE |
| **R02 · A** | `req_proxy_mxtjaqfc_2rh1nk` | 866,847 / 864,640 | 36.2 s | $0.010333 | 200 DONE |
| **R03 · A** | `req_proxy_mxtjbigi_ntfveb` | 866,205 / 864,640 | 75.5 s | $0.011523 | 200 DONE |
| **R04 · A** | `req_proxy_mxtjd4sp_76kmoe` | 866,379 / 864,640 | 38.1 s | $0.010306 | 200 DONE |
| **R05 · A** | `req_proxy_mxtjdy51_89yg8g` | 866,789 / 864,640 | 109.9 s | $0.013156 | 200 DONE |
| **R06 · A** | `req_proxy_mxtjgatt_kylh26` | 867,646 / 864,640 | 264.8 s | $0.017708 | 200 DONE |
| **M01 · D** | `req_proxy_mxtfj5wc_869czd` | 119,995 / 0 | 157.8 s | $0.017185 | 200 DONE |
| **M02 · D** | `req_proxy_mxtfj5u7_80pkt8` | 116,077 / 0 | 43.2 s | $0.013587 | 200 DONE |
| **M03 · D** | `req_proxy_mxtfk32e_6eupny` | 113,796 / 0 | 144.3 s | $0.017599 | 200 DONE |
| **M04 · D** | `req_proxy_mxtfmjkt_54fswh` | 113,897 / 0 | 55.8 s | $0.014466 | 200 DONE |
| **M05 · D** | `req_proxy_mxtfn6vu_r9ekxw` | 120,471 / 0 | 82.7 s | $0.016238 | 200 DONE |
| **M06 · D** | `req_proxy_mxtfnqvz_e0tegs` | 112,308 / 0 | 313.6 s | $0.025457 | 200 DONE |
| **M07 · D** | `req_proxy_mxtfoz3d_eswpky` | 112,648 / 0 | 61.3 s | $0.013889 | 200 DONE |
| **M08 · D** | `req_proxy_mxtfqajh_svv12k` | 112,476 / 0 | 415.6 s | $0.025081 | 200 DONE |
| **M09 · D** | `req_proxy_mxtjusfy_lnlrv2` | 115,274 / 0 | 79.0 s | $0.014113 | 200 DONE |
| **M10 · D** | `req_proxy_mxtk4ouw_xez8hg` | 112,925 / 112,896 | 281.2 s | $0.011551 | 200 DONE |
| **M11 · D** | `req_proxy_mxtjus0y_ctg0s0` | 114,715 / 0 | 43.4 s | $0.012900 | 200 DONE |
| **M12 · D** | `req_proxy_mxtjvpgh_bqozwc` | 114,493 / 0 | 243.0 s | $0.019007 | 200 DONE |
| **M13 · D** | `req_proxy_mxtjwhml_lc8ynz` | 122,062 / 0 | 247.2 s | $0.020318 | 200 DONE |
| **R01 · D** | `req_proxy_mxtk0ws4_n0wsz9` | 122,749 / 0 | 109.0 s | $0.017315 | 200 DONE |
| **R02 · D** | `req_proxy_mxtk1sg5_1lqof5` | 122,563 / 0 | 40.5 s | $0.013750 | 200 DONE |
| **R03 · D** | `req_proxy_mxtk2npi_odtwft` | 111,623 / 0 | 54.3 s | $0.013449 | 200 DONE |
| **R04 · D** | `req_proxy_mxtk394v_xryd97` | 117,036 / 0 | 65.1 s | $0.014196 | 200 DONE |
| **R05 · D** | `req_proxy_mxtk3tpr_l0zbzu` | 118,592 / 0 | 155.1 s | $0.018676 | 200 DONE |
| **R06 · D** | `req_proxy_mxtk4nhk_7qixir` | 117,857 / 0 | 338.0 s | $0.023744 | 200 DONE |
| **M01 · blind** | `req_proxy_mxtfd26w_x7fbts` | 1,454 / 0 | 121.0 s | $0.006099 | 200 DONE |
| **M02 · blind** | `req_proxy_mxtfd25y_lnsv3s` | 1,600 / 0 | 10.0 s | $0.000461 | 200 DONE |
| **M03 · blind** | `req_proxy_mxtfjssx_ujw7yy` | 1,247 / 1,152 | 90.3 s | $0.004924 | 200 DONE |
| **M04 · blind** | `req_proxy_mxtfd9ss_eb87ga` | 1,979 / 0 | 244.6 s | $0.011169 | 200 DONE |
| **M05 · blind** | `req_proxy_mxtffnhl_9089rv` | 1,334 / 0 | 243.0 s | $0.013269 | 200 DONE |
| **M06 · blind** | `req_proxy_mxtfoj5f_eyftol` | 1,991 / 256 | 203.7 s | $0.011606 | 200 DONE |
| **M07 · blind** | `req_proxy_mxtfkv1n_1v7n1w` | 3,290 / 0 | 115.7 s | $0.006242 | 200 DONE |
| **M08 · blind** | `req_proxy_mxtflqav_xvt66a` | 1,945 / 256 | 35.2 s | $0.001816 | 200 DONE |
| **M09 · blind** | `req_proxy_mxtkeg6t_cx3onm` | 1,933 / 256 | 117.1 s | $0.005002 | 200 DONE |
| **M10 · blind** | `req_proxy_mxtkeg2y_9a5wgq` | 1,583 / 1,536 | 90.1 s | $0.003967 | 200 DONE |
| **M11 · blind** | `req_proxy_mxtnvtr8_ysxckf` | 1,674 / 0 | 415.9 s | $0.013697 | 200 DONE |
| **M12 · blind** | `req_proxy_mxtkgdpu_k8t356` | 2,272 / 256 | 16.0 s | $0.001000 | 200 DONE |
| **M13 · blind** | `req_proxy_mxtkgq3z_ad7u9s` | 1,925 / 0 | 277.4 s | $0.012728 | 200 DONE |
| **R01 · blind** | `req_proxy_mxtkgygy_01qod2` | 2,565 / 0 | 95.9 s | $0.005277 | 200 DONE |
| **R02 · blind** | `req_proxy_mxtkj0hp_kn9xjc` | 2,419 / 0 | 74.2 s | $0.002858 | 200 DONE |
| **R03 · blind** | `req_proxy_mxtkklrb_9017ss` | 1,777 / 0 | 192.6 s | $0.008484 | 200 DONE |
| **R04 · blind** | `req_proxy_mxtkmo4g_bs149m` | 1,951 / 0 | 57.2 s | $0.003669 | 200 DONE |
| **R05 · blind** | `req_proxy_mxtknwdo_hgovar` | 2,361 / 0 | 134.0 s | $0.007690 | 200 DONE |
| **R06 · blind** | `req_proxy_mxtkoqf4_tz5geb` | 3,218 / 0 | 286.0 s | $0.010151 | 200 DONE |

<sub>Additional runs stored verbatim in [`data/bench/backtrace.json`](data/bench/backtrace.json) (12 BACKTRACE calls) and [`data/bench/arm_e_complete.json`](data/bench/arm_e_complete.json) (13/13 Arm E parity mutants + 4 revert runs).</sub>

</details>

---

## Trust Model & Honest Boundaries

<table>
<tr>
<th width="50%" align="left">What holds</th>
<th width="50%" align="left">Honest limits &amp; scope boundaries</th>
</tr>
<tr>
<td valign="top">
  <ul>
    <li><b>Deterministic ground truth:</b> Real <code>sqlglot</code> execution (18,069 behaviors) and real <code>sqlmesh</code> pytest (69 tests) — zero model-based grading.</li>
    <li><b>Held-out tests (single repo):</b> <code>sqlglot/tests/</code> is excluded from the 866K prompt; corpus SHA-256 is verified offline.</li>
    <li><b>Cryptographic receipts:</b> All 67 benchmark receipts carry server-issued <code>req_proxy_*</code> IDs, exact tokens, cache hits, latency, and cost.</li>
    <li><b>Safe live sandbox:</b> Live Lab restricts swaps to 48 allowlisted AST sites (S01–S48) in throwaway copies.</li>
  </ul>
</td>
<td valign="top">
  <ul>
    <li><b>Sample sizes:</b> 19 single-repo cases (456 candidates), 3 curated cross-repo mutations (69 tests), 6 BACKTRACE mutants, 4 upstream PRs.</li>
    <li><b>Running the tests is cheaper:</b> for both suites used here, executing the existing tests is faster than a model call and costs nothing.</li>
    <li><b>Arm E and Arm D:</b> Arm E (Agentic Grep, 73.6% F1) scored below Arm D (128K BM25+Grep, 78.4% F1) on 13 mutants. The cause was not isolated.</li>
    <li><b>Known misses:</b> Forward Arm A missed M13 (9 FN); BACKTRACE had 1 timeout (M10:A) and 3 rejected patches.</li>
    <li><b>New-symbol citations:</b> Pre-PR base checkout verification flags methods introduced by the PR itself (e.g., PR #9672).</li>
    <li><b>Cold vs warm 3.005M calls:</b> Cold pass takes 302.8 s ($0.3092); warm calls reuse 99.94% KV cache in 106.3–129.0 s (~$0.034/call: $0.0348 E02, $0.0339 E03).</li>
  </ul>
</td>
</tr>
</table>

---

## Drop-In `precog check` CLI & GitHub Action

Run whole-repository behavioral regression prediction and deterministic citation verification on **any** git repository and unified diff — and emit a **pytest regression test scaffold**. Default corpus cap is `--max-corpus-bytes 12800000` (12.8 MB / ~3.2M tokens), configurable per repository.

Known limits: a citation passes if the symbol appears anywhere in the file, generated tests are `pytest.xfail` placeholders, and `fail-on-high` can fail a build on an unexecuted prediction.

```bash
export SUBQ_API_KEY="your-subq-api-key"

# Predict regressions on a git range and emit a pytest regression test scaffold
python3 -m precog check \
  --repo /path/to/your-repo \
  --diff origin/main...HEAD \
  --max-corpus-bytes 12800000 \
  --out-test tests/test_precog_regression.py \
  --json
```

**Grounded `precog check` output excerpt** (grounded in [`data/bench/real_prs.json`](data/bench/real_prs.json) — upstream [`tobymao/sqlglot#9667`](https://github.com/tobymao/sqlglot/pull/9667), 3 of 11 findings shown; these three describe changes the PR itself makes):

```text
precog check — tobymao/sqlglot
  diff:      pr-9667.diff (6 files, +88/-34 lines, 8,253 bytes)
  impact:    BEHAVIORAL CHANGE
  summary:   Binary LPAD/RPAD and binary concat rewritten; DPipe/Concat typing metadata added for BigQuery/Snowflake.
  citations: 6/11 verified (54.5%)
  receipt:   req=req_proxy_mxtvkr5q_dqyac7 prompt=760476 cached=758016 latency=332.738s cost=$0.023264
  - [HIGH] R5: Binary RPAD/LPAD now truncates values longer than the target length (sqlglot/generators/duckdb.py:3660 DuckDBGenerator.pad_sql)
  - [HIGH] R6: Binary pad with NULL length now returns NULL instead of the input (sqlglot/generators/duckdb.py:3670 DuckDBGenerator.pad_sql)
  - [MEDIUM] R7: Binary pad is now exact instead of whole-pattern repeats (sqlglot/generators/duckdb.py:3661 DuckDBGenerator.pad_sql)
```

Drop [`.github/workflows/precog-pr-gate.yml`](.github/workflows/precog-pr-gate.yml) into any repository (backed by the composite [`action.yml`](action.yml)):

```yaml
name: Precog PR Gate

on:
  pull_request:
    branches: [main]

jobs:
  precog-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - run: git diff "${{ github.event.pull_request.base.sha }}...${{ github.sha }}" > /tmp/pr.diff
      - uses: mohamedwael201193/precog@main
        with:
          subq-api-key: ${{ secrets.SUBQ_API_KEY }}
          repo-path: .
          diff-ref: /tmp/pr.diff
          out-test: precog-generated-tests/test_precog_regression.py
          fail-on-high: "true"
```

---

## Independent Judge Verification & Reproduction

| Surface | URL | What to Inspect |
| :--- | :--- | :--- |
| **Command Deck** | [`precog-savant.vercel.app`](https://precog-savant.vercel.app) | 866K Matrix, 19-Case Workbench, BACKTRACE |
| **Judges Ledger** | [`precog-savant.vercel.app/judges`](https://precog-savant.vercel.app/judges) | 5-Arm Parity, 3.0M Cross-Repo, Real PRs & CLI, Statistics, Receipts |
| **Live Lab** | [`precog-savant.vercel.app/live`](https://precog-savant.vercel.app/live) | 48 allowlisted AST sites + live 866K optical glass chamber |
| **Backend Health** | [`precog-api-rhx4.onrender.com/health`](https://precog-api-rhx4.onrender.com/health) | FastAPI health, corpus SHA-256, allowlist status |

```bash
# 1. Offline zero-key audit (all 24 integrity checks)
python3 -m precog verify
python3 scripts/sync_docs.py --check

# 2. Full unit & integration test suite
pytest -q

# 3. Re-verify the 18,069-behavior SQL oracle locally (zero API key)
python3 -m precog verify --oracle

# 4. Run a live Savant 1.4 pass (needs SUBQ_API_KEY)
python3 -m precog run S01 --arm A --json
```

<details>
<summary><b>CLI Reference (<code>python3 -m precog --help</code>)</b></summary>

<br>

| Command | Purpose | Needs Key |
| :--- | :--- | :---: |
| `precog verify [--oracle]` | Offline audit of 24 integrity checks (+ optional oracle re-run) | No |
| `precog pack [--out DIR]` | Pack pinned 186-file `sqlglot` corpus and verify SHA-256 | No |
| `precog oracle [--list \| SITE OP]` | List 48 AST swap sites or run 18,069-behavior SQL oracle | No |
| `precog check --repo R --diff D` | Whole-repo PR check, citation verification & pytest generation | Yes |
| `precog run SITE --arm {A,D,E,blind}` | Live prediction arm with receipt stamping | Yes |
| `precog backtrace CASE` | Reverse-localize `file:line` from SQL symptoms + oracle verify | Yes |
| `precog export` | Rebuild `data/benchmark.json` from frozen artifacts | No |
| `precog serve` | Start local FastAPI server (`api.server:app`) | Live only |

</details>

---

## Judging Criteria Map

| Evaluation Dimension | Where to Verify |
| :--- | :--- |
| **Long Context** | [3.005M Demonstration](#3005m-cross-repo-ecosystem-demonstration) · 1.0000 vs 0.6923 F1 on 3 curated cases, 99.94% warm cache |
| **Statistics & Method** | [Case-level statistics](#case-level-statistics) · [Errata](ERRATA.md) · [Failure Autopsy](#honest-failure-autopsy-m13--m10) |
| **Utility** | [4 Upstream PRs](#4-upstream-sqlglot-prs) · [`precog check` & Action](#drop-in-precog-check-cli--github-action) · [BACKTRACE](#backtrace-reverse-debugging-proof) |
| **Reproducibility & Live Craft** | `python3 -m precog verify` (24/24 PASS) · [67-Receipt Ledger](#complete-67-receipt-audit-ledger) · [Live App](https://precog-savant.vercel.app) |

---

## Links & License

- **Live:** [`precog-savant.vercel.app`](https://precog-savant.vercel.app) · [`/judges`](https://precog-savant.vercel.app/judges) · [`/live`](https://precog-savant.vercel.app/live) · [`/docs`](https://precog-savant.vercel.app/docs) · [`api/health`](https://precog-api-rhx4.onrender.com/health)
- **Demo Video:** [original entry post on X](https://x.com/Mowael777/status/2134190023666757744)
- **Errata:** [`ERRATA.md`](ERRATA.md) · [`errata_stats.json`](data/addendum/errata_stats.json)
- **Proof Files:** [`benchmark.json`](data/benchmark.json) · [`ecosystem_3m.json`](data/bench/ecosystem_3m.json) · [`arm_e_complete.json`](data/bench/arm_e_complete.json) · [`stats_mcnemar.json`](data/bench/stats_mcnemar.json) · [`backtrace.json`](data/bench/backtrace.json) · [`real_prs.json`](data/bench/real_prs.json) · [`failure_autopsy.md`](data/bench/failure_autopsy.md)
- **License:** [MIT](LICENSE)

<p align="center"><sub>PRECOG · SubQ Savant 1.4 (4M Context) · Deterministic SQL &amp; Pytest Oracle Verification</sub></p>
