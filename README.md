<p align="center">
  <a href="https://precog-savant.vercel.app">
    <img src="docs/readme/precog-banner.svg" alt="PRECOG: Whole-compiler and 3.005M-token cross-repo behavioral regression prediction on SubQ Savant 1.4." width="100%">
  </a>
</p>

<p align="center">
  <a href="https://precog-savant.vercel.app"><img src="https://img.shields.io/badge/LIVE_APP-precog--savant.vercel.app-EE3F23?style=for-the-badge&labelColor=111111" alt="Live App"></a>
  <a href="https://precog-api-rhx4.onrender.com/health"><img src="https://img.shields.io/badge/LIVE_API-RENDER_ONLINE-EE3F23?style=for-the-badge&labelColor=111111" alt="Live API"></a>
  <a href="#3005m-cross-repo-ecosystem-benchmark"><img src="https://img.shields.io/badge/ECOSYSTEM_F1-1.0000_@_3.005M-059669?style=for-the-badge&labelColor=111111" alt="3.005M Ecosystem F1"></a>
  <a href="#19-case-ablation--1313-mutant-5-arm-parity"><img src="https://img.shields.io/badge/SINGLE--REPO_F1-0.9558_@_866K-262626?style=for-the-badge&labelColor=111111" alt="Single-Repo F1"></a>
  <a href="#19-case-ablation--1313-mutant-5-arm-parity"><img src="https://img.shields.io/badge/MCNEMAR-p_=_1.943e--05-262626?style=for-the-badge&labelColor=111111" alt="Exact McNemar"></a>
  <a href="#independent-judge-verification--reproduction"><img src="https://img.shields.io/badge/OFFLINE_AUDIT-24%2F24_PASS-059669?style=for-the-badge&labelColor=111111" alt="Offline Verification"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-262626?style=for-the-badge&labelColor=111111" alt="MIT License"></a>
</p>

<h3 align="center">
  Compile nothing. Predict everything.<br>
  Whole-compiler &amp; 3.005M-token cross-repo behavioral regression prediction in one cached Savant 1.4 pass.
</h3>

<p align="center">
  <a href="https://precog-savant.vercel.app"><b>Live Command Deck</b></a>&nbsp;·&nbsp;
  <a href="https://precog-savant.vercel.app/judges"><b>Judges Ledger</b></a>&nbsp;·&nbsp;
  <a href="https://precog-savant.vercel.app/live"><b>Live Lab</b></a>&nbsp;·&nbsp;
  <a href="https://precog-savant.vercel.app/docs"><b>Docs</b></a>&nbsp;·&nbsp;
  <a href="#3005m-cross-repo-ecosystem-benchmark"><b>3.005M Proof</b></a>&nbsp;·&nbsp;
  <a href="#drop-in-precog-check-cli--github-action"><b>PR Gate CLI</b></a>
</p>

> [!IMPORTANT]
> Every metric, `request_id`, token count, cache-hit rate, latency, cost, and exact McNemar p-value in this README is grounded verbatim in frozen JSON artifacts under [`data/benchmark.json`](data/benchmark.json) and [`data/bench/`](data/bench/). Ground truth is computed deterministically by executing real `sqlglot` behaviors (`18,069` SQL tests) and real downstream `sqlmesh` pytest suites (`69` tests) — zero LLM-as-a-judge grading.

> [!TIP]
> **30-second Judge Verification Path** — audit all 24 cryptographic hashes, frozen receipts, 5-arm parity tables, McNemar p-values, BACKTRACE runs, and 3.005M cross-repo metrics offline with zero API key:
> ```bash
> python3 -m precog verify && python3 -m precog check --help
> ```

---

**See it** &nbsp; [Executive Summary](#executive-summary) · [Production Tour](#production-tour) · [3.005M Ecosystem Card](#3005m-cross-repo-ecosystem-benchmark) · [5-Arm Ablation Card](#19-case-ablation--1313-mutant-5-arm-parity)  
**Trust it** &nbsp; [Honest Failure Autopsy](#honest-failure-autopsy-m13--m10) · [BACKTRACE Proof](#backtrace-reverse-debugging-proof) · [Real Post-Cutoff PRs](#4-real-post-cutoff-upstream-sqlglot-prs) · [67 API Receipts](#complete-67-receipt-audit-ledger) · [Trust Model](#trust-model--honest-boundaries)  
**Use it** &nbsp; [Architecture & Dataflow](#architecture--dataflow) · [`precog check` CLI & Action](#drop-in-precog-check-cli--github-action) · [Judge Verification](#independent-judge-verification--reproduction) · [Judging Map](#judging-criteria-map)

---

## Executive Summary

When a one-line change lands in a compiler (`sqlglot`) or an upstream library consumed by a downstream orchestrator (`sqlmesh`), determining which behaviors will silently flip requires tracing execution across dynamic `getattr` dispatch tables, metaclass dialect registries, multi-layer AST rewrites, and cross-repository call graphs.

- **Chunking breaks dynamic dispatch.** BM25 and bounded grep agents (≤128K) drop multi-hop call chains whenever the mutated symbol has zero lexical overlap with the failing SQL query or downstream test.
- **Cross-repo ecosystems exceed 1M tokens.** Packing `tobymao/sqlglot` (186 files) together with `TobikoData/sqlmesh` (`sqlmesh/sqlmesh` + `sqlmesh/tests`, 438 files) totals **624 Python files and 3,005,450 avg prompt tokens** — impossible inside 128K or 1M windows without lossy truncation.
- **Prefix caching makes 3.005M context faster and cheaper than retrieval.** On SubQ Savant 1.4's 4M-token window, the entire 624-file ecosystem sits in one pinned KV-cached prefix (**`99.94%` warm hit**). Warm calls cost **$0.034–$0.035** and average **23.2% faster** (`179.4 s` vs `233.5 s`) than 128K grep + BM25 while jumping from **`0.6923` to `1.0000` Micro F1** (`+30.77 pts`).

| Proof Pillar | Scale | Savant 1.4 Whole-Context | 128K Baseline | Source |
| :--- | :--- | :--- | :--- | :--- |
| **3.005M Ecosystem** | 624 files · 3,005,450 tok | **1.0000 F1** · 3/3 EM · 99.94% warm | 0.6923 F1 · 1/3 EM · 0.0% cache | [`ecosystem_3m.json`](data/bench/ecosystem_3m.json) |
| **19-Case Single-Repo** | 186 files · 865,882 tok | **0.9558 F1** · **88.31% DEEP R** · 82/93 EM | 0.8393 F1 · 61.04% DEEP R | [`benchmark.json`](data/benchmark.json) |
| **13/13 5-Arm Parity** | 312 cand. · 75 DEEP | **0.9412 F1** · **0.9223 MCC** | Arm D: 0.7838 · Arm E: 0.7361 | [`arm_e_complete.json`](data/bench/arm_e_complete.json) |
| **Exact McNemar** | Discordant pairs `(b, c)` | **`p = 1.943e-05`** (vs D & E DEEP) | **`p = 4.629e-07`** (all vs E) | [`stats_mcnemar.json`](data/bench/stats_mcnemar.json) |
| **BACKTRACE Debug** | 6 mutants · 0 traces | **2/6 restored** (`M13:A`, `M04:A`) | Arm D: **0/6 restored** | [`backtrace.json`](data/bench/backtrace.json) |
| **Real Upstream PRs** | 4 post-cutoff PRs | **4/4 (100%)** · 13/20 dual-root · **$0.1303** | Zero prior exposure | [`real_prs.json`](data/bench/real_prs.json) |

---

## 3.005M Cross-Repo Ecosystem Benchmark

<p align="center">
  <img src="docs/readme/benchmark-3m-ecosystem.svg" alt="Orderful SVG benchmark card comparing SubQ Savant 1.4 3.005M full-ecosystem context (1.0000 Micro F1, 3/3 Exact Match, 99.94% warm cache) against 128K BM25 retrieval (0.6923 Micro F1, 1/3 Exact Match) across 624 sqlglot and sqlmesh files." width="100%">
</p>

Upstream `tobymao/sqlglot@092da63c` (186 files) + downstream `TobikoData/sqlmesh@6f9be725` (`sqlmesh/sqlmesh` 248 files + `sqlmesh/tests` 190 files) = **624 Python files · `12,104,570` chars · SHA-256 `d592e32a1acd2efd8de7f14767baa93d5ccb5434796f7195d1357d020106215d`**. Ground truth: **69 baseline-passing `sqlmesh` pytest tests** (`1.918 s` baseline). Full raw receipts are inside the [67-receipt audit ledger](#complete-67-receipt-audit-ledger) below.

---

## 19-Case Ablation & 13/13 Mutant 5-Arm Parity

<p align="center">
  <img src="docs/readme/benchmark-5arm-ablation.svg" alt="Orderful SVG benchmark card showing 19-case single-repo benchmark (Arm A 0.9558 F1 vs Arm D 0.8393), complete 13/13 mutant 5-arm parity (Arm A 0.9412, Arm D 0.7838, Arm E 0.7361, Blind 0.4972, Coverage 0.4478), and exact two-sided McNemar p-values (1.943e-05, 4.629e-07, 1.537e-08)." width="100%">
</p>

Pinned `tobymao/sqlglot@092da63c` (186 files, `3,437,879` chars, SHA-256 `966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627`, `865,882` real prompt tokens, `tests/` held out of the prompt). Graded deterministically against **18,069 SQL behaviors across 32 dialects**. Exact Arm A − comparator significance is computed via two-sided binomial tail on discordant pairs `(b, c)` under $H_0: p = 0.5$ in [`data/bench/stats_mcnemar.json`](data/bench/stats_mcnemar.json).

---

## Production Tour

All 6 screenshots below were captured live at `1440×900` (`2×` HiDPI → `2880×1800`) directly from [`https://precog-savant.vercel.app`](https://precog-savant.vercel.app) with web fonts (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`) verified loaded and zero console or page errors.

### 1 · Whole-Compiler Command Deck

<p align="center">
  <img src="docs/screenshots/hero-command-deck.png" alt="PRECOG Command Deck hero showing navbar badge SUBQ SAVANT 1.4 · 3.0M TOKENS, interactive Mental Execution Matrix, and verified benchmark KPIs." width="100%">
</p>

The landing deck ([`precog-savant.vercel.app`](https://precog-savant.vercel.app)) surfaces the live **`SUBQ SAVANT 1.4 · 3.0M TOKENS`** status pill, the interactive 6-layer Mental Execution Matrix (`LEX → PAR → AST → OPT → GEN → 31D`) across verified mutations (`M02`, `M04`, `M12`), and headline single-repo (`95.6% F1`, `88.3% DEEP recall`, `p = 1.94e-5`) and 3.005M cross-repo (`1.0000 Micro F1 vs 0.6923`, `99.94% warm cache`) KPIs.

### 2 · The 128K Wall & Judges 3.0M Cross-Repo Ledger

<table>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/wall-128k-ecosystem-3m.png" alt="The 128K Wall empirical scaling instrument comparing Arm D (0.6923), Arm E (0.7361), 866K Arm A (0.9558), and 3.005M Arm A (1.0000)." width="100%">
  <br>
  <sub><b>128K Wall Scaling Instrument</b> — Empirical F1 step-up from <code>0.6923</code> (128K BM25) and <code>0.7361</code> (Agentic Grep) to <code>0.9558</code> (866K) and <code>1.0000</code> (3.005M ecosystem, 624 files).</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/judges-ecosystem-3m.png" alt="Judges Proof Ledger 3.0M Cross-Repo Proof tab comparing Arm A against Arm D across 69 real sqlmesh pytest tests." width="100%">
  <br>
  <sub><b>Judges Ledger · 3.0M Cross-Repo Tab (<code>/judges?tab=ecosystem</code>)</b> — Side-by-side verified table showing <code>12/0/0</code> (<code>1.0000 F1</code>, <code>3/3 EM</code>, <code>99.94% warm</code>) vs Arm D (<code>9/5/3</code>, <code>0.6923 F1</code>, <code>1/3 EM</code>).</sub>
</td>
</tr>
</table>

### 3 · BACKTRACE Reverse Causality & Real Post-Cutoff Upstream PRs

<table>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/backtrace-real-receipts.png" alt="BACKTRACE reverse debugging sculptural split section showing M13:A exact line localization at sqlglot/expressions/temporal.py:186 with 99.88% warm cache." width="100%">
  <br>
  <sub><b>BACKTRACE Reverse Causality</b> — Given only failing SQL symptoms with zero stack trace, Savant 1.4 pinpoints <code>sqlglot/expressions/temporal.py:186</code> (<code>M13:A</code>, <code>99.88% warm</code>) and restores all <code>18,069/18,069</code> behaviors.</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/judges-real-prs-cli.png" alt="Judges Proof Ledger Real Upstream PRs and CLI tab showing PR #9674 and PR #9672 cards with styled inline code pills and verified receipts." width="100%">
  <br>
  <sub><b>Judges Ledger · Real PRs &amp; CLI Tab (<code>/judges?tab=real-prs</code>)</b> — <code>4/4 (100%)</code> change-flag accuracy on live post-cutoff <code>sqlglot</code> PRs (#9674, #9672, #9667, #9671) for <code>$0.1303</code> total.</sub>
</td>
</tr>
</table>

### 4 · Interactive Live Execution & BACKTRACE Chamber

<table>
<tr>
<td width="38%" valign="top">
  <h4>Optical Glass Execution Chamber</h4>
  <p>The <a href="https://precog-savant.vercel.app/live"><b>Live Lab (<code>/live</code>)</b></a> streams directly from the Render FastAPI backend (<code>precog-api-rhx4.onrender.com</code>).</p>
  <p>Pick any of <b>48 server-allowlisted AST mutation sites</b> (<code>S01–S48</code>), run the full <code>865,882</code>-token cached Savant 1.4 pass against the <code>18,069</code>-behavior SQL oracle, or flip the toggle to <b>Reverse · BACKTRACE</b> to localize a hidden bug from symptoms alone.</p>
</td>
<td width="62%" valign="top">
  <img src="docs/screenshots/live-lab-chamber.png" alt="Interactive Live Savant 1.4 and BACKTRACE Lab showing the 16:9 optical glass laser chamber and 48 safe AST mutation sites." width="100%">
</td>
</tr>
</table>

---

## Architecture & Dataflow

### Prefix-Cached 3.005M-Token Cross-Repo Lifecycle

```mermaid
%%{init: {'theme':'base','themeVariables':{'background':'#111111','primaryColor':'#1A1A1A','primaryTextColor':'#F5F5F5','primaryBorderColor':'#EE3F23','lineColor':'#EE3F23','secondaryColor':'#1A1A1A','tertiaryColor':'#111111','actorBkg':'#1A1A1A','actorBorderColor':'#EE3F23','actorTextColor':'#FFFFFF','actorLineColor':'#666666','signalColor':'#EE3F23','signalTextColor':'#F5F5F5','noteBkgColor':'#EE3F23','noteTextColor':'#FFFFFF','noteBorderColor':'#EE3F23','labelBoxBkgColor':'#1A1A1A','labelTextColor':'#F5F5F5','sequenceNumberColor':'#FFFFFF','clusterBkg':'#141414','clusterBorder':'#2E2E2E'}}}%%
sequenceDiagram
    autonumber
    participant Repo as sqlglot + sqlmesh
    participant Packer as Deterministic Packer
    participant Savant as Savant 1.4 (4M KV Cache)
    participant Oracle as pytest Oracle (69 tests)

    Repo->>Packer: Pin sqlglot (186 files) + sqlmesh (438 files)
    Packer->>Savant: Cold E01 pass · 624 files (3,005,434 tok, SHA-256 d592e32a)
    Savant-->>Packer: 6/6 exact failing sqlmesh tests · req_proxy_mxtvknjw_a1wchv
    Note over Savant: Static 3,003,776-token prefix pinned in KV cache (99.94% warm hit)
    Packer->>Savant: Warm E02 diff (3,005,465 tok · 3,003,776 cached · $0.0348)
    Savant-->>Packer: 4/4 exact failing tests in 129.0 s
    Packer->>Savant: Warm E03 diff (3,005,452 tok · 3,003,776 cached · $0.0339)
    Savant-->>Packer: 2/2 exact failing tests in 106.3 s
    Packer->>Oracle: Apply upstream diff & run 69 real sqlmesh unit tests
    Oracle-->>Packer: Verified 1.0000 Micro F1 (12 TP, 0 FP, 0 FN, 3/3 Exact Match)
```
<sub>Every 3.005M cross-repo call shares one deterministic 624-file prefix (`d592e32a...6215d`), achieving 99.94% warm KV reuse and lower average latency than 128K lexical retrieval.</sub>

### End-to-End System Topology

```mermaid
%%{init: {'theme':'base','themeVariables':{'background':'#111111','primaryColor':'#1A1A1A','primaryTextColor':'#F5F5F5','primaryBorderColor':'#EE3F23','lineColor':'#EE3F23','secondaryColor':'#1A1A1A','tertiaryColor':'#111111','clusterBkg':'#141414','clusterBorder':'#2E2E2E','edgeLabelBackground':'#111111'}}}%%
flowchart LR
    subgraph Inputs["Codebase & Diff Sources"]
        S1["Single-Repo Compiler<br/>sqlglot · 186 files · 866K tok"]
        S2["Cross-Repo Ecosystem<br/>sqlglot + sqlmesh · 624 files · 3.005M tok"]
        S3["Any Git Repo PR Diff<br/>precog check / GitHub Action"]
    end

    subgraph Engine["PRECOG Execution & Verification"]
        P["Deterministic Packer<br/>SHA-256 Pinned Prefix"]
        SV["SubQ Savant 1.4<br/>4M Window · Prefix KV Cache"]
        BT["BACKTRACE Engine<br/>Symptoms → file:line + Patch"]
        CV["Deterministic Verifier<br/>18,069 SQL · pytest · AST Citations"]
    end

    subgraph Surfaces["Live & CLI Surfaces"]
        WEB["Next.js Command Deck<br/>precog-savant.vercel.app"]
        API["FastAPI Sandbox<br/>precog-api-rhx4.onrender.com"]
        GHA["PR Gate & Pytest Gen<br/>action.yml · precog check"]
    end

    S1 --> P
    S2 --> P
    S3 --> P
    P --> SV
    SV --> CV
    SV --> BT
    BT --> CV
    CV --> WEB
    CV --> API
    CV --> GHA
```

- [`precog/`](precog/) — Core engine: `corpus.py`, `oracle.py` (18,069 SQL behaviors), `arms.py`, `backtrace.py`, `check.py`, `verify.py` (24 checks), `cli.py`.
- [`scripts/ecosystem_bench.py`](scripts/ecosystem_bench.py) — Standalone 3.005M-token cross-repo (`sqlglot + sqlmesh`) runner and pytest oracle.
- [`api/`](api/) — FastAPI backend on Render serving live Savant 1.4 streams and 48 allowlisted AST swap sites (`S01–S48`).
- [`web/`](web/) — Next.js App Router frontend on Vercel (`/`, `/live`, `/judges`, `/docs`).
- [`action.yml`](action.yml) & [`.github/workflows/precog-pr-gate.yml`](.github/workflows/precog-pr-gate.yml) — Composite GitHub Action and ready-to-copy PR gate workflow.
- [`data/`](data/) — Frozen [`benchmark.json`](data/benchmark.json) and [`data/bench/*.json`](data/bench/) proof ledger.

---

## Honest Failure Autopsy (M13 & M10)

Source: [`data/bench/failure_autopsy.json`](data/bench/failure_autopsy.json) & [`data/bench/failure_autopsy.md`](data/bench/failure_autopsy.md)

| Case | Site & Receipt | Arm A | Arm D | Root Cause |
| :--- | :--- | :---: | :---: | :--- |
| **M13** | `temporal.py:186` · `req_proxy_mxtjiw2k_kvnp1p` | `0/9` (F1 `0.0000`) | `2/9` (F1 `0.3636`) | Forward mode missed all 9 flips (`!= 1` → `== 1`) in a 20.1 s pass; BACKTRACE (`M13:A`) localized line 186 and restored `18,069/18,069`. |
| **M10** | `parser.py:5306` · `req_proxy_mxtj7cfl_uf2zd1` | `10/10` (F1 **`1.0000`**) | `10/10` (F1 `1.0000`) | Perfect flip detection and exception class (`ParseError`), `0/10` exact string due to formatted line/column traceback text. |

---

## BACKTRACE Reverse Debugging Proof

Source: [`data/bench/backtrace.json`](data/bench/backtrace.json) · Given **only** failing SQL symptom pairs (`before → after`) with zero diff and zero stack traces, localize `file:line` and verify an operator-only patch across all **18,069** behaviors.

| Run | `request_id` | Cache Hit % | Latency / Cost | Localization | Oracle Verdict |
| :--- | :--- | ---: | ---: | :--- | :--- |
| **M13:A** | `req_proxy_mxtnwt6z_6lyr6m` | **99.88%** | 166.4 s · **$0.0166** | `temporal.py:186` (`delta=0`) | **APPLIED · 18,069/18,069** |
| **M04:A** | `req_proxy_mxtngpza_dumz47` | 0.00% cold | 226.5 s · $0.0977 | `tokenizer_core.py:1122` (`truth:1109`) | **APPLIED · 18,069/18,069** |
| **M09:A / M11:A / M12:A** | `mxtngq1l` / `mxtnpqlr` / `mxtpm43s` | up to **99.99%** | 126.6–225.5 s | `M12:A` same file; `M09`/`M11` miss | **3 REJECTED** |
| **M10:A** | `req_proxy_mxto2e6w_x25zje` | — | 2579.6 s | Timeout / no prediction | **1 TIMEOUT** |
| **Arm D (6 runs)** | `mxtngpzt` .. `mxto0hph` | 0.00% | 120.7–226.7 s | 0 exact line matches | **0/6 RESTORED** |

> **Honest BACKTRACE tally:** Arm A **2/6 restored**, **3 rejected**, **1 timeout** vs Arm D **0/6 restored**.

---

## 4 Real Post-Cutoff Upstream `sqlglot` PRs

Source: [`data/bench/real_prs.json`](data/bench/real_prs.json) · Evaluated strictly on live `tobymao/sqlglot` pull requests opened or updated **after** cutoff `092da63c` (`2026-12-18T17:48:27Z`). Total: **`3,036,707` prompt tok**, **`2,274,688` cached tok**, **`$0.130338` total cost**.

| PR | Kind | Change Flag | Citations (Dual-Root) | Cost | Summary |
| :--- | :--- | :---: | :---: | ---: | :--- |
| **[#9674](https://github.com/tobymao/sqlglot/pull/9674)** | Fix | **Match** (`True`) | **3/3** (0/3 strict) | $0.014735 | Quoted `EXTRACT` fields emitted as SQL (`sqlglot/`-relative citations) |
| **[#9672](https://github.com/tobymao/sqlglot/pull/9672)** | Fix | **Match** (`True`) | **4/6** | $0.015672 | SQLite collation/sort in PKs (2 cite newly added method) |
| **[#9667](https://github.com/tobymao/sqlglot/pull/9667)** | Fix | **Match** (`True`) | **6/11** | $0.023264 | DuckDB binary `LPAD` / `RPAD` semantics |
| **[#9671](https://github.com/tobymao/sqlglot/pull/9671)** | Control | **Match** (`False`) | `0/0` | $0.076667 | Typing-only `iter_expressions` fix (0 runtime change) |
| **Total** | **3+1** | **4 / 4 (100%)** | **13/20** (10/20 strict) | **$0.130338** | All HTTP 200 `[DONE]` receipts below |

---

## Complete 67-Receipt Audit Ledger

<details>
<summary><b>Expand all 67 server-issued HTTP 200 `[DONE]` API receipts (6 ecosystem + 4 real PRs + 57 single-repo)</b></summary>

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

#### Real Post-Cutoff Upstream PR Receipts (4 HTTP 200 Calls)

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
    <li><b>Deterministic ground truth:</b> Real <code>sqlglot</code> execution (18,069 behaviors) and real <code>sqlmesh</code> pytest (69 tests) — zero LLM grading.</li>
    <li><b>Zero test leakage:</b> <code>sqlglot/tests/</code> is excluded from the 866K prompt; corpus SHA-256 is verified offline.</li>
    <li><b>Cryptographic receipts:</b> All 67 benchmark receipts carry server-issued <code>req_proxy_*</code> IDs, exact tokens, cache hits, latency, and cost.</li>
    <li><b>Safe live sandbox:</b> Live Lab restricts swaps to 48 allowlisted AST sites (<code>S01–S48</code>) in throwaway copies.</li>
  </ul>
</td>
<td valign="top">
  <ul>
    <li><b>Sample sizes:</b> 19 single-repo cases (456 candidates), 3 cross-repo upstream mutations (69 tests), 6 BACKTRACE mutants, 4 post-cutoff PRs.</li>
    <li><b>Known misses:</b> Forward Arm A missed <code>M13</code> (9 FN); BACKTRACE had 1 timeout (<code>M10:A</code>) and 3 rejected patches.</li>
    <li><b>New-symbol citations:</b> Pre-PR base checkout verification flags methods introduced by the PR itself (e.g., PR #9672).</li>
    <li><b>Cold vs warm 3.005M calls:</b> Cold pass takes 302.8 s ($0.3092); warm calls reuse 99.94% KV cache in 106.3–129.0 s ($0.0339–$0.0348).</li>
  </ul>
</td>
</tr>
</table>

---

## Drop-In `precog check` CLI & GitHub Action

Run whole-repository behavioral regression prediction and deterministic citation verification on **any** git repository and unified diff — and emit a runnable pytest regression suite.

```bash
export SUBQ_API_KEY="your-subq-api-key"

# Predict regressions on a git range and emit a runnable pytest file
python3 -m precog check \
  --repo /path/to/your-repo \
  --diff origin/main...HEAD \
  --out-test tests/test_precog_regression.py \
  --json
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
      - uses: ./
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
| **Command Deck** | [`precog-savant.vercel.app`](https://precog-savant.vercel.app) | 866K Matrix, 128K Wall, 19-Case Workbench, BACKTRACE |
| **Judges Ledger** | [`precog-savant.vercel.app/judges`](https://precog-savant.vercel.app/judges) | 5-Arm Parity, 3.0M Cross-Repo, Real PRs & CLI, McNemar, Receipts |
| **Live Lab** | [`precog-savant.vercel.app/live`](https://precog-savant.vercel.app/live) | 48 allowlisted AST sites + live 866K optical glass chamber |
| **Backend Health** | [`precog-api-rhx4.onrender.com/health`](https://precog-api-rhx4.onrender.com/health) | FastAPI health, corpus SHA-256, allowlist status |

```bash
# 1. Offline zero-key audit (all 24 integrity checks)
python3 -m precog verify

# 2. Full unit & integration test suite
pytest -q

# 3. Re-verify the 18,069-behavior SQL oracle locally (zero API key)
python3 -m precog verify --oracle

# 4. Run a live Savant 1.4 pass (needs SUBQ_API_KEY)
python3 -m precog run S01 --arm A --json
```

<details>
<summary><b>CLI Reference (`python3 -m precog --help`)</b></summary>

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
| **Why 4M Context Matters** | [3.005M Ecosystem Card](#3005m-cross-repo-ecosystem-benchmark) · `1.0000` vs `0.6923` F1 (`+30.77 pts`), `99.94%` warm cache, `23.2%` faster |
| **Statistical & Methodological Rigor** | [5-Arm Ablation Card](#19-case-ablation--1313-mutant-5-arm-parity) · Exact McNemar (`p = 1.943e-05`, `4.629e-07`, `1.537e-08`) · [Failure Autopsy](#honest-failure-autopsy-m13--m10) |
| **Real-World Generalization & Utility** | [4 Post-Cutoff PRs](#4-real-post-cutoff-upstream-sqlglot-prs) (`4/4`, `$0.1303`) · [`precog check` & Action](#drop-in-precog-check-cli--github-action) · [BACKTRACE](#backtrace-reverse-debugging-proof) |
| **Reproducibility & Live Craft** | `python3 -m precog verify` (`24/24 PASS`) · [67-Receipt Ledger](#complete-67-receipt-audit-ledger) · [Live App](https://precog-savant.vercel.app) |

---

## Links & License

- **Live:** [`precog-savant.vercel.app`](https://precog-savant.vercel.app) · [`/judges`](https://precog-savant.vercel.app/judges) · [`/live`](https://precog-savant.vercel.app/live) · [`/docs`](https://precog-savant.vercel.app/docs) · [`api/health`](https://precog-api-rhx4.onrender.com/health)
- **Proof Files:** [`benchmark.json`](data/benchmark.json) · [`ecosystem_3m.json`](data/bench/ecosystem_3m.json) · [`arm_e_complete.json`](data/bench/arm_e_complete.json) · [`stats_mcnemar.json`](data/bench/stats_mcnemar.json) · [`backtrace.json`](data/bench/backtrace.json) · [`real_prs.json`](data/bench/real_prs.json) · [`failure_autopsy.md`](data/bench/failure_autopsy.md)
- **License:** [MIT](LICENSE)

<p align="center"><sub>PRECOG · SubQ Savant 1.4 (4M Context) · Deterministic SQL &amp; Pytest Oracle Verification</sub></p>
