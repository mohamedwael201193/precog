<p align="center">
  <a href="https://precog-savant.vercel.app">
    <img src="docs/readme/precog-banner.svg" alt="PRECOG: Whole-compiler and 3.0M-token cross-repo behavioral regression prediction on SubQ Savant 1.4." width="100%">
  </a>
</p>

<p align="center">
  <a href="https://precog-savant.vercel.app"><img src="https://img.shields.io/badge/LIVE_APP-precog--savant.vercel.app-EE3F23?style=for-the-badge&labelColor=111111" alt="Live App"></a>
  <a href="https://precog-api-rhx4.onrender.com/health"><img src="https://img.shields.io/badge/LIVE_API-RENDER_ONLINE-EE3F23?style=for-the-badge&labelColor=111111" alt="Live API"></a>
  <a href="#30m-token-cross-repo-ecosystem-proof"><img src="https://img.shields.io/badge/ECOSYSTEM_F1-1.0000_@_3.0M_TOK-EE3F23?style=for-the-badge&labelColor=111111" alt="3.0M Ecosystem F1"></a>
  <a href="#19-case-single-repo-benchmark"><img src="https://img.shields.io/badge/SINGLE--REPO_F1-0.9558_@_866K_TOK-262626?style=for-the-badge&labelColor=111111" alt="Single-Repo F1"></a>
  <a href="#exact-two-sided-mcnemar-significance"><img src="https://img.shields.io/badge/MCNEMAR-p_=_1.943e--05-262626?style=for-the-badge&labelColor=111111" alt="Exact McNemar"></a>
  <a href="#independent-judge-verification--reproduction"><img src="https://img.shields.io/badge/OFFLINE_AUDIT-24%2F24_PASS-262626?style=for-the-badge&labelColor=111111" alt="Offline Verification"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-262626?style=for-the-badge&labelColor=111111" alt="MIT License"></a>
</p>

<h3 align="center">
  Compile nothing. Predict everything.<br>
  Whole-compiler &amp; 3.0M-token cross-repo behavioral regression prediction in one cached Savant 1.4 pass.
</h3>

<p align="center">
  <a href="https://precog-savant.vercel.app"><b>Live Command Deck</b></a>&nbsp;·&nbsp;
  <a href="https://precog-savant.vercel.app/judges"><b>Judges Proof Ledger</b></a>&nbsp;·&nbsp;
  <a href="https://precog-savant.vercel.app/live"><b>Live Execution Lab</b></a>&nbsp;·&nbsp;
  <a href="#30m-token-cross-repo-ecosystem-proof"><b>3.0M Cross-Repo Proof</b></a>&nbsp;·&nbsp;
  <a href="#drop-in-precog-check-cli--github-action"><b>PR Gate Quickstart</b></a>
</p>

> [!IMPORTANT]
> Every metric, `request_id`, token count, cache-hit rate, latency, cost, and p-value in this repository is grounded verbatim in frozen JSON artifacts under [`data/benchmark.json`](data/benchmark.json) and [`data/bench/`](data/bench/). Ground truth is computed deterministically by executing real `sqlglot` behaviors (`18,069` SQL tests) and real downstream `sqlmesh` pytest suites (`69` tests) — zero LLM-as-a-judge grading.

> [!TIP]
> Independently audit all 24 cryptographic hashes, frozen receipts, 5-arm parity tables, McNemar p-values, BACKTRACE runs, and 3.0M cross-repo metrics offline with zero API key:
> ```bash
> python3 -m precog verify
> ```

---

**See it** &nbsp; [Executive Proof Summary](#executive-proof-summary) · [Architecture & Dataflow](#architecture--dataflow) · [Production Tour](#production-tour) · [3.0M Cross-Repo Proof](#30m-token-cross-repo-ecosystem-proof)  
**Trust it** &nbsp; [19-Case Benchmark](#19-case-single-repo-benchmark) · [13/13 5-Arm Parity & McNemar](#complete-1313-mutant-5-arm-parity) · [Honest Failure Autopsy](#honest-failure-autopsy-m13--m10) · [BACKTRACE & Real PRs](#backtrace-reverse-debugging-proof) · [Trust Model](#trust-model--what-is-real-what-is-test)  
**Use it** &nbsp; [`precog check` CLI & GitHub Action](#drop-in-precog-check-cli--github-action) · [Judge Verification & Reproduction](#independent-judge-verification--reproduction) · [Judging Criteria Map](#judging-criteria-map)

---

## Executive Proof Summary

When a one-line change lands in a compiler (`sqlglot`) or an upstream library consumed by a downstream orchestrator (`sqlmesh`), determining which behaviors will silently flip requires tracing execution across dynamic `getattr` dispatch tables, metaclass dialect registries, multi-layer AST rewrites, and cross-repository call graphs.

**Why 128K/1M retrieval hits a hard physical wall:**
- **Chunking breaks dynamic dispatch.** BM25 and bounded grep agents (≤128K) drop multi-hop call chains whenever the mutated function name has zero lexical overlap with the failing SQL query or downstream test.
- **Cross-repo ecosystems exceed 1M tokens.** Packing `tobymao/sqlglot` (186 files) together with `TobikoData/sqlmesh` (`sqlmesh/sqlmesh` + `sqlmesh/tests`, 438 files) totals **624 Python files and 3,005,450 real prompt tokens** — physically impossible to fit inside 128K or 1M context windows without lossy truncation.
- **Prefix caching turns 3.0M context into a faster, cheaper primitive than retrieval.** On SubQ Savant 1.4's 4M-token window, the entire 624-file ecosystem sits in one static KV-cached prefix (`99.94%` warm cache hit). Warm 3.0M-token calls cost **$0.034–$0.035** and finish **23.2% faster** (`179.37 s` avg vs `233.45 s` avg) than 128K grep + BM25 while jumping from **0.6923 to 1.0000 Micro F1** (`+30.77 pts`).

| Proof Pillar | Scale | PRECOG (Savant 1.4 Whole-Context) | 128K Baseline | Verified Source |
| :--- | :--- | :--- | :--- | :--- |
| **3.0M Cross-Repo Ecosystem** | 624 files · 3,005,450 avg tok | **1.0000 Micro F1** · 3/3 EM · 99.94% warm cache · **23.2% faster** | Arm D: 0.6923 F1 · 1/3 EM · 0.0% cache | [`ecosystem_3m.json`](data/bench/ecosystem_3m.json) |
| **19-Case Single-Repo Bench** | 186 files · 865,882 tok · 18,069 behaviors | **0.9558 F1** · **88.31% DEEP R** · 100% P · 82/93 exact SQL | Arm D: 0.8393 F1 · 61.04% DEEP R | [`benchmark.json`](data/benchmark.json) |
| **13/13 Mutant 5-Arm Parity** | 312 candidates · 90 flips · 75 DEEP | **0.9412 F1** · **88.00% DEEP R** · 0.9223 MCC | Arm D: 0.7838 F1 · Arm E: 0.7361 F1 | [`arm_e_complete.json`](data/bench/arm_e_complete.json) |
| **Exact Two-Sided McNemar** | Paired discordant items (`b`, `c`) | **`p = 1.943e-05`** (vs D & E DEEP) · **`p = 1.537e-08`** (vs Blind) | **`p = 4.629e-07`** (all flips vs E) | [`stats_mcnemar.json`](data/bench/stats_mcnemar.json) |
| **BACKTRACE Reverse Debug** | 6 mutants · 0 stack traces · 18,069 oracle | **2/6 restored** (`M13:A` 99.88% warm, `M04:A`) · 3 rejected · 1 timeout | Arm D: **0/6 restored** (6/6 rejected) | [`backtrace.json`](data/bench/backtrace.json) |
| **Real Post-Cutoff Upstream PRs** | 4 live `sqlglot` PRs after `092da63c` | **4/4 (100%)** change-flag accuracy · 13/20 dual-root citations · **$0.1303** | Zero prior exposure (post-cutoff) | [`real_prs.json`](data/bench/real_prs.json) |

---

## Architecture & Dataflow

### Prefix-Cached 3.0M-Token Cross-Repo Flow

```mermaid
%%{init: {'theme':'base','themeVariables':{'background':'#111111','primaryColor':'#1A1A1A','primaryTextColor':'#F5F5F5','primaryBorderColor':'#EE3F23','lineColor':'#EE3F23','secondaryColor':'#1A1A1A','tertiaryColor':'#111111','actorBkg':'#1A1A1A','actorBorderColor':'#EE3F23','actorTextColor':'#FFFFFF','actorLineColor':'#666666','signalColor':'#EE3F23','signalTextColor':'#F5F5F5','noteBkgColor':'#EE3F23','noteTextColor':'#FFFFFF','noteBorderColor':'#EE3F23','labelBoxBkgColor':'#1A1A1A','labelTextColor':'#F5F5F5','sequenceNumberColor':'#FFFFFF','clusterBkg':'#141414','clusterBorder':'#2E2E2E'}}}%%
sequenceDiagram
    autonumber
    participant Repo as Upstream + Downstream Repos
    participant Packer as Deterministic Packer
    participant Savant as SubQ Savant 1.4 (4M KV Cache)
    participant Oracle as Deterministic pytest Oracle

    Repo->>Packer: Pin sqlglot (186 files) + sqlmesh (438 files)
    Packer->>Savant: Cold E01 pass — 624 files (3,005,434 tok, SHA-256 d592e32a)
    Savant-->>Packer: 6/6 exact failing sqlmesh tests · req_proxy_mxtvknjw_a1wchv
    Note over Savant: Static 3,003,776-token prefix pinned in KV cache (99.94% warm hit)
    Packer->>Savant: Warm E02 diff only (3,005,465 tok · 3,003,776 cached · $0.0348)
    Savant-->>Packer: 4/4 exact failing tests in 129.0s (23.2% faster avg than 128K grep)
    Packer->>Savant: Warm E03 diff only (3,005,452 tok · 3,003,776 cached · $0.0339)
    Savant-->>Packer: 2/2 exact failing tests in 106.3s · req_proxy_mxtvtwl2_bxf5yc
    Packer->>Oracle: Apply upstream sqlglot diff & run 69 real sqlmesh pytest tests
    Oracle-->>Packer: Verified 1.0000 Micro F1 (12 TP, 0 FP, 0 FN, 3/3 Exact Match)
```
<sub>Every 3.0M cross-repo call shares one deterministic 624-file prefix (`d592e32a...6215d`), achieving 99.94% warm KV cache reuse and lower average latency than 128K lexical retrieval.</sub>

### End-to-End PRECOG Architecture

```mermaid
%%{init: {'theme':'base','themeVariables':{'background':'#111111','primaryColor':'#1A1A1A','primaryTextColor':'#F5F5F5','primaryBorderColor':'#EE3F23','lineColor':'#EE3F23','secondaryColor':'#1A1A1A','tertiaryColor':'#111111','clusterBkg':'#141414','clusterBorder':'#2E2E2E','edgeLabelBackground':'#111111'}}}%%
flowchart LR
    subgraph Inputs["Codebase & Diff Sources"]
        S1["Single-Repo Compiler<br/>sqlglot · 186 files · 866K tok"]
        S2["Cross-Repo Ecosystem<br/>sqlglot + sqlmesh · 624 files · 3.0M tok"]
        S3["Any Git Repo PR Diff<br/>precog check / GitHub Action"]
    end

    subgraph Engine["PRECOG Execution & Verification Engine"]
        P["Deterministic Packer<br/>SHA-256 Pinned Prefix"]
        SV["SubQ Savant 1.4<br/>4M Window · Prefix KV Cache"]
        BT["BACKTRACE Engine<br/>Symptom → file:line + Patch"]
        CV["Deterministic Verifier<br/>18,069 SQL Oracle · pytest · AST Citations"]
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

- [`precog/`](precog/) — Core Python engine: deterministic packer (`corpus.py`), 18,069-behavior SQL oracle (`oracle.py`), 5-arm harness (`arms.py`), BACKTRACE reverse localizer (`backtrace.py`), drop-in PR gate (`check.py`), offline cryptographic verifier (`verify.py`), and CLI (`cli.py`).
- [`scripts/ecosystem_bench.py`](scripts/ecosystem_bench.py) — Standalone 3.0M-token cross-repo (`sqlglot` + `sqlmesh`) benchmark runner and pytest oracle.
- [`api/`](api/) — FastAPI server deployed on Render (`precog-api-rhx4.onrender.com`) exposing live Savant 1.4 streaming and 48 allowlisted AST mutation sites.
- [`web/`](web/) — Next.js App Router frontend deployed on Vercel (`precog-savant.vercel.app`) with Command Deck, Judges Proof Ledger (`/judges`), and Live Execution Lab (`/live`).
- [`action.yml`](action.yml) & [`.github/workflows/precog-pr-gate.yml`](.github/workflows/precog-pr-gate.yml) — Composite GitHub Action and ready-to-copy workflow for automated PR regression gating.
- [`data/`](data/) — Frozen `benchmark.json` and `data/bench/*.json` proof ledger (all receipts, predictions, McNemar statistics, failure autopsy, BACKTRACE runs, real PRs, and 3.0M ecosystem results).

---

## Production Tour

All screenshots below were captured live at `1440×900` (`2x` Retina DPI) directly from `https://precog-savant.vercel.app` with zero browser chrome.

### 1 · Whole-Compiler Command Deck

<p align="center">
  <img src="docs/screenshots/hero-command-deck.png" alt="PRECOG Command Deck hero showing the 865,882-token whole-compiler mental execution matrix and verified benchmark KPIs." width="100%">
</p>

The landing command deck ([`precog-savant.vercel.app`](https://precog-savant.vercel.app)) opens with the interactive 6-layer Mental Execution Matrix (`LEX → PAR → AST → OPT → GEN → 31D`), switching live across verified mutation cases (`M02`, `M04`, `M12`) alongside the headline `95.6% F1` (`100%` precision), `+27.3 pts` DEEP recall over 128K, and `82/93` exact byte-equal SQL predictions.

### 2 · The 128K Wall, 3.0M Ecosystem Proof & Real Post-Cutoff Upstream PRs

<table>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/wall-128k-ecosystem-3m.png" alt="The 128K Wall scaling visual comparing Arm D and Arm E retrieval against 866K single-repo and 3.0M cross-repo Savant 1.4 whole-context." width="100%">
  <br>
  <sub><b>The 128K Wall &amp; 3.0M Scaling Proof</b> — Empirical F1 jump from <code>0.6923</code> (128K BM25) and <code>0.7361</code> (Agentic Grep) to <code>0.9558</code> (866K) and <code>1.0000</code> (3.0M cross-repo, 99.94% warm cache, 23.2% faster).</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/real-prs-precog-check.png" alt="4 real post-cutoff upstream sqlglot PR cards with deterministic citation verification and request_id receipts." width="100%">
  <br>
  <sub><b>Real Post-Cutoff Upstream PRs &amp; PR Gate</b> — <code>4/4 (100%)</code> change-flag accuracy on live upstream <code>sqlglot</code> PRs (#9674, #9672, #9667, #9671) merged after cutoff <code>092da63c</code> for <code>$0.1303</code> total.</sub>
</td>
</tr>
</table>

### 3 · BACKTRACE Reverse Causality & Judges Proof Ledger (5-Arm Parity + McNemar)

<table>
<tr>
<td width="50%" valign="top">
  <img src="docs/screenshots/backtrace-real-receipts.png" alt="BACKTRACE reverse debugging view showing M13:A exact line localization at sqlglot/expressions/temporal.py:186 with 99.88% warm cache." width="100%">
  <br>
  <sub><b>BACKTRACE Reverse Debugging</b> — Given only failing SQL symptoms with the diff hidden, Savant 1.4 localizes <code>sqlglot/expressions/temporal.py:186</code> (<code>M13:A</code>, 99.88% warm cache) and <code>sqlglot/tokenizer_core.py:1109</code> (<code>M04:A</code>), restoring all <code>18,069/18,069</code> behaviors.</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/screenshots/judges-ledger-mcnemar.png" alt="Judges Proof Ledger showing complete 13/13 mutant 5-arm parity and exact two-sided McNemar significance p-values." width="100%">
  <br>
  <sub><b>Judges Proof Ledger (<code>/judges</code>)</b> — Complete 13/13 mutant 5-arm parity (<code>M01–M13</code>) and exact two-sided McNemar binomial tests (<code>p = 1.943e-05</code> vs Arm D &amp; Arm E on DEEP flips; <code>p = 4.629e-07</code> vs Arm E on all flips).</sub>
</td>
</tr>
</table>

### 4 · Interactive Live Execution & BACKTRACE Lab

<table>
<tr>
<td width="38%" valign="top">
  <h4>Live Savant 1.4 &amp; BACKTRACE Chamber</h4>
  <p>The <a href="https://precog-savant.vercel.app/live"><b>Live Lab (<code>/live</code>)</b></a> connects directly to the Render FastAPI backend (<code>precog-api-rhx4.onrender.com</code>) over Server-Sent Events.</p>
  <p>Select any of <b>48 server-allowlisted AST operator sites</b> (<code>S01–S48</code>), dispatch the full <code>865,882</code>-token cached Savant 1.4 prompt, and watch the isolated oracle grade all <code>18,069</code> deterministic SQL behaviors in real time — or toggle <b>Reverse · BACKTRACE</b> to localize a hidden bug from symptom pairs alone.</p>
</td>
<td width="62%" valign="top">
  <img src="docs/screenshots/live-lab-chamber.png" alt="Interactive Live Savant 1.4 and BACKTRACE Lab showing 48 safe AST mutation sites and live execution pipeline." width="100%">
</td>
</tr>
</table>

---

## Verified Proof Ledger

Every table below is transcribed verbatim from the frozen JSON proof files in [`data/bench/`](data/bench/) and [`data/benchmark.json`](data/benchmark.json).

### 3.0M-Token Cross-Repo Ecosystem Proof

Source: [`data/bench/ecosystem_3m.json`](data/bench/ecosystem_3m.json) · Upstream `tobymao/sqlglot@092da63c` (186 files) + Downstream `TobikoData/sqlmesh@6f9be725` (`sqlmesh/sqlmesh` 248 files + `sqlmesh/tests` 190 files) = **624 Python files · 12,104,570 chars · SHA-256 `d592e32a1acd2efd8de7f14767baa93d5ccb5434796f7195d1357d020106215d`**. Oracle: 69 baseline-passing `sqlmesh` pytest tests (`1.918 s` baseline).

#### Aggregate Summary

| Arm | Avg Prompt Tokens | Warm Cache Hit | TP / FP / FN | Micro Precision | Micro Recall | Micro F1 | Macro F1 | Exact Match | Avg Latency | Total Cost |
| :--- | ---: | ---: | :---: | ---: | ---: | ---: | ---: | :---: | ---: | ---: |
| **Arm A — 3.0M Whole-Ecosystem** | **3,005,450** | **99.94%** | **12 / 0 / 0** | **1.0000** | **1.0000** | **1.0000** | **1.0000** | **3 / 3 (100%)** | **179,366 ms** | **$0.377864** |
| **Arm D — 128K Grep + BM25** | 119,165 | 0.00% | 9 / 5 / 3 | 0.6429 | 0.7500 | 0.6923 | 0.7556 | 1 / 3 (33.3%) | 233,450 ms | $0.066404 |
| **Delta (Arm A − Arm D)** | +2,886,285 | +99.94 pts | +3 / −5 / −3 | +35.71 pts | +25.00 pts | **+30.77 pts** | +24.44 pts | +66.7 pts | **−23.2% faster** | Warm: **$0.034–$0.035** |

#### All 6 Verified Server-Issued `request_id` Receipts

| Case | Upstream `sqlglot` Mutation | Arm | `request_id` | Prompt Tok | Cached Tok (Hit %) | Latency | Cost | Score (TP/FP/FN) | F1 / EM |
| :--- | :--- | :---: | :--- | ---: | ---: | ---: | ---: | :---: | :---: |
| **E01** | `Generator.TYPE_MAPPING` (`INT → INTEGER`) | **A** | `req_proxy_mxtvknjw_a1wchv` | 3,005,434 | 0 (0.00% cold) | 302,820 ms | $0.309207 | 6 / 0 / 0 | **1.0000 · EM** |
| **E01** | `Generator.TYPE_MAPPING` (`INT → INTEGER`) | D | `req_proxy_mxtvw6wp_8ncpcd` | 126,224 | 0 (0.00%) | 219,217 ms | $0.020410 | 4 / 2 / 2 | 0.6667 · Miss |
| **E02** | `Dialect.NORMALIZE_FUNCTIONS` (`lower`) | **A** | `req_proxy_mxtvr50m_vnr3po` | 3,005,465 | 3,003,776 (**99.94%**) | 129,027 ms | **$0.034788** | 4 / 0 / 0 | **1.0000 · EM** |
| **E02** | `Dialect.NORMALIZE_FUNCTIONS` (`lower`) | D | `req_proxy_mxtw0wa7_l4lkyk` | 119,915 | 0 (0.00%) | 239,974 ms | $0.023495 | 3 / 3 / 1 | 0.6000 · Miss |
| **E03** | `expressions.alias_` (always quote) | **A** | `req_proxy_mxtvtwl2_bxf5yc` | 3,005,452 | 3,003,776 (**99.94%**) | 106,250 ms | **$0.033869** | 2 / 0 / 0 | **1.0000 · EM** |
| **E03** | `expressions.alias_` (always quote) | D | `req_proxy_mxtw61sw_9ucvpf` | 111,356 | 0 (0.00%) | 241,159 ms | $0.022499 | 2 / 0 / 0 | 1.0000 · EM |

---

### 19-Case Single-Repo Benchmark

Source: [`data/benchmark.json`](data/benchmark.json) · Pinned `tobymao/sqlglot@092da63c` (186 files, `3,437,879` chars, SHA-256 `966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627`, `865,882` real prompt tokens, tests held out of the prompt). **19 cases** (8 gate mutants + 5 new mutants + 6 real upstream reverts), **456 SQL candidates**, **130 flips**, **77 DEEP flips**, graded against **18,069 deterministic SQL behaviors**.

| Arm | Context | Overall P / R | Overall F1 | MCC | DEEP Recall | DEEP F1 | Exact Non-Exc SQL | Median Latency | Mean Cost/Call |
| :--- | :--- | :---: | ---: | ---: | ---: | ---: | :---: | ---: | ---: |
| **Arm A — Whole Compiler** | 186 files · 866,455 mean tok · 1 cached pass | **1.0000 / 0.9154** | **0.9558** | **0.9410** | **88.31%** (68/77) | **0.9379** | **82 / 93** (88.17%) | **74.98 s** | $0.027885 ($0.020747 warm) |
| **Arm D — 128K Grep + BM25** | 116,398 mean tok · lexical retrieval | 1.0000 / 0.7231 | 0.8393 | 0.8070 | 61.04% (47/77) | 0.7581 | 58 / 93 (62.37%) | 109.00 s | $0.016975 |
| **Blind Control** | 2,027 mean tok · diff only, 0 repo files | 0.6434 / 0.6385 | 0.6409 | 0.4985 | 49.35% (38/77) | 0.5547 | 47 / 93 (50.54%) | 117.06 s | $0.006848 |
| **Coverage Control** | Deterministic · predicts all candidates flip | 0.2851 / 1.0000 | 0.4437 | 0.0000 | 100.00% (77/77) | 0.4173 | 0 / 93 (0.00%) | 0.00 s | $0.000000 |

---

### Complete 13/13 Mutant 5-Arm Parity

Source: [`data/bench/arm_e_complete.json`](data/bench/arm_e_complete.json) · All 13 AST mutants (`M01–M13`, 312 candidates, 90 flips, 75 DEEP flips) evaluated identically across all 5 arms, including completed 13/13 Arm E (`grep_repo` + `read_file`, ≤8 tool calls, ≤128K context).

| Arm | TP / FP / FN | Overall P / R | Overall F1 | MCC | DEEP Recall | DEEP F1 | Total Cost | Mean Latency |
| :--- | :---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Arm A — Whole Compiler (866K)** | **80 / 0 / 10** | **1.0000 / 0.8889** | **0.9412** | **0.9223** | **88.00%** (66/75) | **0.9362** | $0.456581 | **87.53 s** |
| **Arm D — 128K Grep + BM25** | 58 / 0 / 32 | 1.0000 / 0.6444 | 0.7838 | 0.7505 | 61.33% (46/75) | 0.7603 | $0.221391 | 166.78 s |
| **Arm E — Agentic Grep (13/13)** | 53 / 1 / 37 | 0.9815 / 0.5889 | 0.7361 | 0.6998 | 60.00% (45/75) | 0.7438 | $0.067287 | 101.44 s |
| **Blind Control** | 45 / 46 / 45 | 0.4945 / 0.5000 | 0.4972 | 0.2918 | 48.00% (36/75) | 0.5414 | $0.091980 | 152.32 s |
| **Coverage Control** | 90 / 222 / 0 | 0.2885 / 1.0000 | 0.4478 | 0.0000 | 100.00% (75/75) | 0.4934 | $0.000000 | 0.00 s |

---

### Exact Two-Sided McNemar Significance

Source: [`data/bench/stats_mcnemar.json`](data/bench/stats_mcnemar.json) · Exact two-sided binomial tail on paired discordant items (`b` = Arm A right & comparator wrong; `c` = comparator right & Arm A wrong, $H_0: p = 0.5$).

| Cohort | Comparison | Subset | Arm A Correct | Comparator Correct | Discordant (`b` / `c`) | Delta | Exact Two-Sided `p` |
| :--- | :--- | :--- | :---: | :---: | :---: | ---: | :---: |
| All 19 Cases | **Arm A vs Arm D** | DEEP Flips (77) | 68 / 77 (88.31%) | 47 / 77 (61.04%) | `b=23 / c=2` | +27.27 pts | **`1.943e-05`** |
| All 19 Cases | **Arm A vs Arm D** | All Flips (130) | 119 / 130 (91.54%) | 94 / 130 (72.31%) | `b=27 / c=2` | +19.23 pts | **`1.624e-06`** |
| All 19 Cases | **Arm A vs Blind** | DEEP Flips (77) | 68 / 77 (88.31%) | 38 / 77 (49.35%) | `b=31 / c=1` | +38.96 pts | **`1.537e-08`** |
| Matched 13 Mutants | **Arm A vs Arm E** | DEEP Flips (75) | 66 / 75 (88.00%) | 45 / 75 (60.00%) | `b=23 / c=2` | +28.00 pts | **`1.943e-05`** |
| Matched 13 Mutants | **Arm A vs Arm E** | All Flips (90) | 80 / 90 (88.89%) | 53 / 90 (58.89%) | `b=29 / c=2` | +30.00 pts | **`4.629e-07`** |
| Matched 13 Mutants | **Arm A vs Arm D** | DEEP Flips (75) | 66 / 75 (88.00%) | 46 / 75 (61.33%) | `b=22 / c=2` | +26.67 pts | **`3.588e-05`** |

---

### Honest Failure Autopsy (M13 & M10)

Source: [`data/bench/failure_autopsy.json`](data/bench/failure_autopsy.json) & [`data/bench/failure_autopsy.md`](data/bench/failure_autopsy.md)

We publish our exact failure cases alongside our wins:

| Case | Site & Receipt | What Happened | Arm A | Arm D / Arm E | Root Cause |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **M13** | `sqlglot/expressions/temporal.py:186` · `req_proxy_mxtjiw2k_kvnp1p` | `len(unit.parts) != 1` mutated to `== 1` inside `TimeUnit.__init__` (9 flips, 8 DEEP). | `0/9` F1 `0.0000` (9 FN, 0 FP) | `2/9` F1 `0.3636` | Arm A under-predicted all 9 flips in forward mode (20.054s reasoning pass); in BACKTRACE mode (`M13:A`), Savant 1.4 localized exact line 186 and restored all `18,069/18,069` behaviors. |
| **M10** | `sqlglot/parser.py:5306` · `req_proxy_mxtj7cfl_uf2zd1` | `or` mutated to `and` in `_parse_table_hints` (10 flips, 7 DEEP). | `10/10` F1 **`1.0000`** (`0/10` exact str) | `10/10` F1 `1.0000` (`0/10` exact str) | Perfect flip detection (`1.0000` F1) and exact exception class (`EXCEPTION: ParseError`), but exact-string check requires the full formatted line/column traceback string emitted by `sqlglot`. |

---

### BACKTRACE Reverse Debugging Proof

Source: [`data/bench/backtrace.json`](data/bench/backtrace.json) · Given **only** failing SQL symptom pairs (`before → after`) with the diff hidden and zero stack traces, localize `file:line` and synthesize an operator-only patch verified across all **18,069** deterministic SQL behaviors.

| Run | `request_id` | Prompt Tok | Cached Tok (Hit %) | Latency | Cost | Localization | Oracle Verdict (18,069 Behaviors) |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- | :--- |
| **M13:A** | `req_proxy_mxtnwt6z_6lyr6m` | 865,768 | 864,768 (**99.88%**) | 166.428 s | **$0.016629** | `sqlglot/expressions/temporal.py:186` (`delta=0`) | **APPLIED · 18,069/18,069 RESTORED** (0 flips left, `5355.2 ms`) |
| **M04:A** | `req_proxy_mxtngpza_dumz47` | 865,190 | 0 (0.00% cold) | 226.458 s | $0.097708 | `sqlglot/tokenizer_core.py:1109` (`function_anchor`) | **APPLIED · 18,069/18,069 RESTORED** (0 flips left, `5481.1 ms`) |
| **M09:A / M11:A / M12:A** | `mxtngq1l` / `mxtnpqlr` / `mxtpm43s` | 865K | up to **99.99%** | 126–226 s | $0.016–$0.094 | `M12:A` file match (`delta=235`); `M09`/`M11` miss | **3 REJECTED** (`REJECTED_NON_OPERATOR_OR_NO_MATCH`) |
| **M10:A** | `req_proxy_mxto2e6w_x25zje` | — | — | 2579.557 s | — | Timeout / no prediction returned | **1 TIMEOUT** (`NO_PREDICTION`) |
| **Arm D (6/6 runs)** | `mxtngpzt` .. `mxto0hph` | 109–122K | 0 (0.00%) | 121–227 s | $0.017–$0.022 | 0 exact line matches | **0/6 RESTORED** (6/6 rejected) |

> **Honest BACKTRACE tally:** Arm A **2/6 fully restored** (`M13:A`, `M04:A`), **3 rejected**, **1 timeout** vs Arm D **0/6 restored**.

---

### 4 Real Post-Cutoff Upstream `sqlglot` PRs

Source: [`data/bench/real_prs.json`](data/bench/real_prs.json) · Evaluated strictly on real upstream `tobymao/sqlglot` pull requests opened or updated **after** pinned cutoff `092da63c` (`2026-12-18T17:48:27Z`): 3 behavioral fixes + 1 typing-only control. Total: **`3,036,707` prompt tokens**, **`2,274,688` cached tokens**, **`$0.130338` total cost**.

| PR | Kind | Title | `request_id` | Prompt / Cached Tok | Cost | Change Flag | Citation Verification |
| :--- | :--- | :--- | :--- | ---: | ---: | :---: | :--- |
| **[#9674](https://github.com/tobymao/sqlglot/pull/9674)** | Behavioral Fix | `fix: prevent quoted EXTRACT fields from being emitted as SQL` | `req_proxy_mxtve3an_gbpgv4` | 758,759 / 758,656 | $0.014735 | **Match** (`True`) | 0/3 strict · **3/3 dual-root** (`sqlglot/`-relative paths) |
| **[#9672](https://github.com/tobymao/sqlglot/pull/9672)** | Behavioral Fix | `fix(sqlite): preserve collation and sort direction in table primary keys` | `req_proxy_mxtvh6sc_wm0vo0` | 758,878 / 758,016 | $0.015672 | **Match** (`True`) | **4/6 verified** (2 cite `_parse_primary_key_part`, newly added by PR) |
| **[#9667](https://github.com/tobymao/sqlglot/pull/9667)** | Behavioral Fix | `fix(duckdb): preserve binary LPAD and RPAD semantics` | `req_proxy_mxtvkr5q_dqyac7` | 760,476 / 758,016 | $0.023264 | **Match** (`True`) | **6/11 verified** |
| **[#9671](https://github.com/tobymao/sqlglot/pull/9671)** | Typing Control | `fix: correct iter_expressions return type for mypyc` | `req_proxy_mxtvrwhf_yqq0qh` | 758,594 / 0 | $0.076667 | **Match** (`False`) | `0/0` (correctly predicted zero runtime change) |
| **Total** | **3 Fixes + 1 Control** | **4/4 (100%) Change-Flag Accuracy** | **4 HTTP 200 Receipts** | **3,036,707 / 2,274,688** | **$0.130338** | **4 / 4** | **10/20 strict · 13/20 dual-root** |

---

## Trust Model & "What is real, what is test"

<table>
<tr>
<th width="50%" align="left">What holds</th>
<th width="50%" align="left">Honest limits &amp; scope boundaries</th>
</tr>
<tr>
<td valign="top">
  <ul>
    <li><b>Deterministic ground truth:</b> Every single-repo label comes from executing real <code>sqlglot</code> (18,069 behaviors); every 3.0M cross-repo label comes from running real <code>sqlmesh</code> pytest (69 tests).</li>
    <li><b>Zero test leakage:</b> <code>sqlglot/tests/</code> is excluded from the 866K prompt; corpus SHA-256 is verified offline.</li>
    <li><b>Real API receipts:</b> Every call carries a server-issued <code>req_proxy_*</code> ID, exact token counts, cache hits, latency, and cost.</li>
    <li><b>Safe live sandbox:</b> Live Lab restricts mutations to 48 server-allowlisted AST operator swaps (<code>S01–S48</code>) in a throwaway copy — zero arbitrary code execution.</li>
  </ul>
</td>
<td valign="top">
  <ul>
    <li><b>Sample sizes:</b> Single-repo ablation covers 19 cases (456 candidates); 3.0M cross-repo covers 3 upstream mutations (69 downstream tests); BACKTRACE covers 6 mutants.</li>
    <li><b>Known misses:</b> Arm A missed all 9 flips on <code>M13</code> in forward mode, had 1 timeout on <code>M10:A</code> in BACKTRACE, and 3 rejected BACKTRACE patches (<code>M09</code>, <code>M11</code>, <code>M12</code>).</li>
    <li><b>Citation verification on new symbols:</b> Checking citations against a pre-PR base checkout flags symbols introduced by the PR itself (e.g., <code>_parse_primary_key_part</code> in PR #9672).</li>
    <li><b>Cold vs warm latency:</b> First cold 3.0M pass takes ~303s ($0.309); subsequent warm calls reuse 99.94% KV cache in 106–129s ($0.034–$0.035).</li>
  </ul>
</td>
</tr>
</table>

---

## Drop-In `precog check` CLI & GitHub Action

Run whole-repository behavioral regression prediction and deterministic citation verification on **any** git repository and unified diff — and optionally emit a runnable pytest regression suite.

### CLI Quickstart

```bash
export SUBQ_API_KEY="your-subq-api-key"

# Analyze a git range and emit a generated pytest regression file
python3 -m precog check \
  --repo /path/to/your-repo \
  --diff origin/main...HEAD \
  --out-test tests/test_precog_regression.py \
  --json

# Analyze a unified diff file without failing exit code on high-severity findings
python3 -m precog check \
  --repo . \
  --diff /tmp/pr.diff \
  --no-fail
```

### Copy-Paste GitHub Action Workflow

Drop [`.github/workflows/precog-pr-gate.yml`](.github/workflows/precog-pr-gate.yml) into any repository (backed by the composite [`action.yml`](action.yml) at the repo root):

```yaml
name: Precog PR Gate

on:
  pull_request:
    branches: [main]

permissions:
  contents: read
  pull-requests: write

jobs:
  precog-check:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Generate PR diff
        run: git diff "${{ github.event.pull_request.base.sha }}...${{ github.sha }}" > /tmp/pr.diff

      - name: Run Precog behavioral regression check
        id: precog
        uses: ./
        with:
          subq-api-key: ${{ secrets.SUBQ_API_KEY }}
          repo-path: .
          diff-ref: /tmp/pr.diff
          out-test: precog-generated-tests/test_precog_regression.py
          fail-on-high: "true"

      - name: Upload Precog report and generated pytest file
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: precog-pr-report
          path: |
            ${{ steps.precog.outputs.json-report }}
            precog-generated-tests/test_precog_regression.py
          if-no-files-found: ignore
```

---

## Independent Judge Verification & Reproduction

### 1. Live Production Endpoints (Zero Setup)

| Surface | URL | What to Inspect |
| :--- | :--- | :--- |
| **Command Deck** | [`https://precog-savant.vercel.app`](https://precog-savant.vercel.app) | 866K Mental Execution Matrix, 128K Wall, 3.0M Ecosystem Proof, Real PRs, Interactive 19-Case Workbench, BACKTRACE |
| **Judges Proof Ledger** | [`https://precog-savant.vercel.app/judges`](https://precog-savant.vercel.app/judges) | 5-Arm Ablation, Per-Case Wins/Ties/Misses, Raw API Receipts, 13/13 Parity, Exact McNemar, Failure Autopsy |
| **Live Execution Lab** | [`https://precog-savant.vercel.app/live`](https://precog-savant.vercel.app/live) | Dispatch live 866K Savant 1.4 forward & BACKTRACE runs on 48 safe AST sites |
| **Backend Health** | [`https://precog-api-rhx4.onrender.com/health`](https://precog-api-rhx4.onrender.com/health) | Live FastAPI status, pinned corpus hash, and allowlisted site count |

### 2. Offline Zero-Key Verification (~2 seconds)

```bash
# 1. Verify all 24 frozen integrity checks (SHA-256 hashes, receipts, parity, McNemar, 3.0M ecosystem, real PRs)
python3 -m precog verify

# 2. Run the full unit & integration test suite
pytest -q
```

### 3. Re-Run Deterministic Oracles & Live Savant 1.4 Benchmarks

```bash
# Re-verify the 18,069-behavior SQL oracle on all gate mutants (~45s, zero API key)
python3 -m precog verify --oracle

# Run a single live forward prediction on any of the 48 AST sites (needs SUBQ_API_KEY)
python3 -m precog run S01 --arm A --json

# Re-run the 3.0M-token cross-repo sqlglot + sqlmesh benchmark (needs SUBQ_API_KEY)
python3 scripts/ecosystem_bench.py --help
```

<details>
<summary><b>CLI Reference (`python3 -m precog --help`)</b></summary>

| Command | Purpose | Requires `SUBQ_API_KEY` |
| :--- | :--- | :---: |
| `precog verify [--oracle]` | Zero-key offline audit of all 24 integrity checks (plus optional oracle re-run) | No |
| `precog pack [--out DIR]` | Pack the pinned 186-file `sqlglot` compiler and verify SHA-256 | No |
| `precog oracle [--list \| SITE OP]` | List 48 safe AST swap sites or run the 18,069-behavior SQL oracle | No |
| `precog check --repo R --diff D` | Whole-repo PR regression prediction, citation verification, and pytest generation | Yes |
| `precog run SITE --arm {A,D,E,blind}` | Run a live prediction arm on a swap site with receipt stamping | Yes |
| `precog backtrace CASE` | Reverse-localize `file:line` from failing SQL symptoms + verify patch on 18,069 oracle | Yes |
| `precog export` | Rebuild `data/benchmark.json` from frozen benchmark artifacts | No |
| `precog serve` | Start the local FastAPI server (`api.server:app`) | For live runs |

</details>

---

## Judging Criteria Map

| Evaluation Dimension | Where to Verify |
| :--- | :--- |
| **Why 4M Context Matters (Beyond 128K/1M)** | [3.0M Cross-Repo Ecosystem Proof](#30m-token-cross-repo-ecosystem-proof) · `3,005,450` real prompt tokens, `1.0000` F1 vs `0.6923` Arm D (`+30.77 pts`), `99.94%` warm KV cache, `23.2%` lower latency |
| **Statistical & Methodological Rigor** | [13/13 5-Arm Parity](#complete-1313-mutant-5-arm-parity) · [Exact Two-Sided McNemar](#exact-two-sided-mcnemar-significance) (`p = 1.943e-05`, `p = 1.537e-08`, `p = 4.629e-07`) · [Honest Failure Autopsy](#honest-failure-autopsy-m13--m10) |
| **Real-World Generalization & Developer Utility** | [4 Post-Cutoff Upstream PRs](#4-real-post-cutoff-upstream-sqlglot-prs) (`4/4` accuracy, `$0.1303`) · [`precog check` CLI & GitHub Action](#drop-in-precog-check-cli--github-action) · [BACKTRACE Reverse Debugging](#backtrace-reverse-debugging-proof) |
| **Independent Reproducibility & Live Craft** | [`python3 -m precog verify`](#independent-judge-verification--reproduction) (`24/24 PASS`) · [Live App](https://precog-savant.vercel.app) · [Judges Ledger](https://precog-savant.vercel.app/judges) · [Live Lab](https://precog-savant.vercel.app/live) |

---

## Links & License

- **Live Web:** [`precog-savant.vercel.app`](https://precog-savant.vercel.app) · [`/judges`](https://precog-savant.vercel.app/judges) · [`/live`](https://precog-savant.vercel.app/live)
- **Live API:** [`precog-api-rhx4.onrender.com/health`](https://precog-api-rhx4.onrender.com/health)
- **Proof Artifacts:** [`data/benchmark.json`](data/benchmark.json) · [`data/bench/ecosystem_3m.json`](data/bench/ecosystem_3m.json) · [`data/bench/arm_e_complete.json`](data/bench/arm_e_complete.json) · [`data/bench/stats_mcnemar.json`](data/bench/stats_mcnemar.json) · [`data/bench/backtrace.json`](data/bench/backtrace.json) · [`data/bench/real_prs.json`](data/bench/real_prs.json) · [`data/bench/failure_autopsy.md`](data/bench/failure_autopsy.md)
- **License:** [MIT](LICENSE)

<p align="center"><sub>PRECOG · SubQ Savant 1.4 (4M Context) · Deterministic SQL &amp; Pytest Oracle Verification</sub></p>
