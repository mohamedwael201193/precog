"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { BenchmarkData } from "@/lib/types";
import { fmtNum } from "@/lib/benchmark";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

interface DocsClientProps {
  data: BenchmarkData;
}

const VERIFY_CMD = `git clone https://github.com/mohamedwael201193/precog.git && cd precog
pip install -r requirements.txt
python3 -m precog verify`;

export function DocsClient({ data }: DocsClientProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(VERIFY_CMD);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1A1A]">
      <Navbar oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1240px] px-4 pt-24 pb-20 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
          {/* Left Sticky Jump Rail */}
          <aside className="space-y-1.5 lg:sticky lg:top-24 lg:col-span-3 lg:border-r lg:border-[#E5E5E5] lg:pr-6">
            <div className="mb-3 px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FA4616]">
              Documentation
            </div>
            {[
              ["#architecture", "01 · System Architecture"],
              ["#corpus", "02 · Corpus & Holdout"],
              ["#methodology", "03 · DEEP Stratum Rules"],
              ["#reproducibility", "04 · Zero-Key Replay"],
              ["#api", "05 · Live Proxy Contract"],
              ["#precog-check", "06 · precog check CLI"],
              ["#github-action", "07 · GitHub Action Gate"],
              ["#ecosystem-repro", "08 · 3.0M Ecosystem Bench"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="block rounded-[8px] border border-transparent px-3 py-2 font-mono text-xs text-[#4A5565] hover:border-[#FECBC0] hover:bg-[#FFF4F1] hover:text-[#101828] transition-colors"
              >
                {label}
              </a>
            ))}
          </aside>

          {/* Right Reading Column */}
          <article className="max-w-[780px] space-y-12 lg:col-span-9">
            <header className="border-b border-[#E5E5E5] pb-6">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4A5565]">
                ARCHITECTURE, METHODOLOGY &amp; REPRODUCIBILITY
              </div>
              <h1 className="mt-2 font-display text-[36px] font-normal leading-[1.06] tracking-[-0.025em] text-[#101828] sm:text-[48px]">
                PRECOG Technical Reference
              </h1>
              <p className="mt-3 text-[16px] leading-relaxed text-[#4A5565]">
                How PRECOG packs an entire 186-file SQL compiler into a single
                SubQ Savant 1.4 prefix, eliminates retrieval blind spots, and
                verifies every prediction against{" "}
                {fmtNum(data.corpus.oracle_cases)} deterministic SQL
                transpilation behaviors.
              </p>
            </header>

            {/* 01 Architecture */}
            <section id="architecture" className="scroll-mt-24 space-y-4">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#101828]">
                01 · System Architecture
              </h2>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                Rather than chunking code through lexical BM25 or iterative grep
                calls — which break on dynamic dispatch like{" "}
                <code className="rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#101828]">
                  getattr(self, f&quot;&#123;key&#125;_sql&quot;)
                </code>{" "}
                — PRECOG loads all {data.corpus.files} source files of{" "}
                <code className="font-mono text-xs text-[#101828]">sqlglot</code>{" "}
                into one immutable static prefix (
                {fmtNum(data.ribbon.prompt_tokens_full)} tokens — the full
                natural size of all 186 files of{" "}
                <code className="font-mono text-xs text-[#101828]">sqlglot</code>{" "}
                with zero chunking). Subsequent edits reuse up to 99.8% of the
                cached KV prefix.
              </p>

              {/* Hairline SVG Pipeline Diagram (Monochrome + #FA4616 + #047857) */}
              <div className="overflow-x-auto rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] p-5 shadow-subtle">
                <svg
                  viewBox="0 0 800 112"
                  className="h-auto w-full min-w-[640px] font-mono"
                  role="img"
                  aria-label="PRECOG architecture pipeline from 186 sqlglot files to hashed deterministic oracle receipt"
                >
                  {[
                    {
                      x: 8,
                      title: "sqlglot Corpus",
                      sub: "186 files · 3.44M chars",
                      accent: "#1A1A1A",
                      fill: "#F5F5F5",
                    },
                    {
                      x: 168,
                      title: "Static Prefix",
                      sub: "866K tok · 0 tests/",
                      accent: "#FA4616",
                      fill: "#FFF4F1",
                    },
                    {
                      x: 328,
                      title: "Savant 1.4",
                      sub: "up to 99.8% cached",
                      accent: "#FA4616",
                      fill: "#FFF4F1",
                    },
                    {
                      x: 488,
                      title: "json_schema",
                      sub: "changes + new_output",
                      accent: "#1A1A1A",
                      fill: "#F5F5F5",
                    },
                    {
                      x: 648,
                      title: "SQL Oracle",
                      sub: `${fmtNum(data.corpus.oracle_cases)} SQL · ${data.corpus.oracle_runtime_s} s`,
                      accent: "#047857",
                      fill: "#ECFDF5",
                    },
                  ].map((box, idx) => (
                    <g key={box.title}>
                      <rect
                        x={box.x}
                        y={22}
                        width={144}
                        height={68}
                        rx={8}
                        fill={box.fill}
                        stroke={box.accent}
                        strokeWidth="1.4"
                      />
                      <text
                        x={box.x + 72}
                        y={50}
                        textAnchor="middle"
                        fill="#101828"
                        style={{ fontSize: "11px", fontWeight: 700 }}
                      >
                        {box.title}
                      </text>
                      <text
                        x={box.x + 72}
                        y={70}
                        textAnchor="middle"
                        fill="#4A5565"
                        style={{ fontSize: "8.8px" }}
                      >
                        {box.sub}
                      </text>
                      {idx < 4 && (
                        <path
                          d={`M ${box.x + 144} 56 L ${box.x + 164} 56 M ${box.x + 159} 51 L ${box.x + 165} 56 L ${box.x + 159} 61`}
                          fill="none"
                          stroke="#FA4616"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </g>
                  ))}
                </svg>
              </div>
            </section>

            {/* 02 Corpus & Holdout */}
            <section id="corpus" className="scroll-mt-24 space-y-3">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#101828]">
                02 · Corpus Pin &amp; Holdout Discipline
              </h2>
              <div className="space-y-2.5 rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] p-5 font-mono text-xs shadow-subtle pc-num">
                <div className="flex flex-wrap justify-between gap-2 border-b border-[#E5E5E5] pb-2">
                  <span className="text-[#676767]">Repository</span>
                  <span className="font-semibold text-[#101828]">
                    {data.corpus.repo} ({data.corpus.license})
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-[#E5E5E5] pb-2">
                  <span className="text-[#676767]">Commit</span>
                  <span className="font-semibold text-[#FA4616]">
                    {data.corpus.commit}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-[#E5E5E5] pb-2">
                  <span className="text-[#676767]">Corpus SHA-256</span>
                  <span className="break-all font-semibold text-[#047857]">
                    {data.corpus.sha256}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-[#E5E5E5] pb-2">
                  <span className="text-[#676767]">Gate Private SHA-256</span>
                  <span className="break-all text-[#364153]">
                    {data.freeze.gate_private_sha256}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-b border-[#E5E5E5] pb-2">
                  <span className="text-[#676767]">Oracle Scope</span>
                  <span className="text-[#101828]">
                    {fmtNum(data.corpus.oracle_cases)} HEAD-passing behaviors
                    across 32 dialect test modules
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#676767]">Holdout Rule</span>
                  <span className="text-[#101828]">
                    sqlglot tests/ (3.35M chars) excluded from the single-repo prompt
                  </span>
                </div>
              </div>
            </section>

            {/* 03 DEEP Methodology */}
            <section id="methodology" className="scroll-mt-24 space-y-3">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#101828]">
                03 · DEEP Stratum &amp; Coverage-Matched Decoys
              </h2>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                A candidate SQL behavior is classified as{" "}
                <strong className="text-[#101828]">DEEP</strong> if and only if all three conditions hold:
              </p>
              <ul className="list-disc space-y-2 pl-5 text-[15px] text-[#4A5565]">
                <li>
                  <strong className="text-[#101828]">
                    Zero lexical anchor:
                  </strong>{" "}
                  No identifier token overlaps between the mutated line/function
                  and the candidate SQL query.
                </li>
                <li>
                  <strong className="text-[#101828]">
                    Cross-layer distance:
                  </strong>{" "}
                  The mutated file is neither the source nor destination dialect
                  module.
                </li>
                <li>
                  <strong className="text-[#101828]">BM25 blind spot:</strong>{" "}
                  BM25 ranking over all 186 files places the mutated file worse
                  than rank #10 for the candidate SQL.
                </li>
              </ul>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                Negative decoys are mined via{" "}
                <code className="rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#101828]">
                  sys.settrace
                </code>{" "}
                from behaviors that actually execute the mutated line yet stay
                unchanged, or from the same test or class. The all-positive
                control scores 44.37% F1 with 100% recall.
              </p>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                Selecting mutants for DEEP flips, which require a weak BM25
                rank, favors full context over retrieval. The selection was
                documented after the runs and is not a pre-registration. See
                the{" "}
                <a className="underline" href="https://github.com/mohamedwael201193/precog/blob/savant-1.5/ERRATA.md">errata</a>.
              </p>
            </section>

            {/* 04 Zero-Key Reproducibility */}
            <section id="reproducibility" className="scroll-mt-24 space-y-3">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#101828]">
                04 · Zero-Key Offline Verification
              </h2>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                Any judge can verify every SHA-256 hash, score metric, and
                deterministic SQL oracle output offline in under 10 seconds with
                zero API keys (24/24 checks):
              </p>
              <div className="relative rounded-[8px] border border-[#262626] bg-[#0A0A0A] p-5 font-mono text-xs text-[#E5E5E5]">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-[6px] bg-[#FA4616] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[#E42B0C] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <pre className="overflow-x-auto pr-24 leading-relaxed">
                  {VERIFY_CMD}
                </pre>
                <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-[#34D399]">
                  Expected: 24/24 [PASS] · Corpus SHA-256, 67 receipts (57 bench
                  + 6 ecosystem + 4 PRs), Arm A 95.58% F1, Arm D 83.93% F1
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[#676767]">
                For full deterministic SQL oracle replay after fetching the
                pinned{" "}
                <code className="font-mono text-[#101828]">sqlglot</code> commit
                (
                <code className="font-mono text-[#101828]">
                  bash scripts/fetch_sqlglot.sh
                </code>
                ), run{" "}
                <code className="whitespace-nowrap font-mono font-semibold text-[#FA4616]">
                  python3 -m precog verify --oracle
                </code>
                .
              </p>
            </section>

            {/* 05 Live Proxy API Contract */}
            <section id="api" className="scroll-mt-24 space-y-3">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#101828]">
                05 · Live Execution Proxy API Contract
              </h2>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                The{" "}
                <code className="font-mono text-xs text-[#101828]">/live</code>{" "}
                frontend communicates with the FastAPI proxy specified by{" "}
                <code className="rounded-[6px] border border-[#FECBC0] bg-[#FFF4F1] px-1.5 py-0.5 font-mono text-xs text-[#E42B0C]">
                  NEXT_PUBLIC_API_URL
                </code>
                . All mutations are restricted to a server-validated AST
                operator allowlist (zero arbitrary Python execution).
              </p>
              <div className="divide-y divide-[#E5E5E5] rounded-[8px] border border-[#E5E5E5] bg-[#FFFFFF] font-mono text-xs shadow-subtle">
                {[
                  [
                    "GET",
                    "/health",
                    "Returns proxy readiness, corpus SHA-256, and live key status.",
                  ],
                  [
                    "GET",
                    "/api/mutation-sites",
                    "Lists 48 AST-validated safe operator swap sites (S01–S48) across sqlglot.",
                  ],
                  [
                    "POST",
                    "/api/oracle/run",
                    `Runs the ${fmtNum(data.corpus.oracle_cases)}-SQL deterministic oracle for any site_id and new_op.`,
                  ],
                  [
                    "POST",
                    "/api/live/predict",
                    "Runs Savant 1.4 forward prediction (Arm A or D) + parallel oracle grading.",
                  ],
                  [
                    "POST",
                    "/api/live/backtrace",
                    "Accepts a masked case_id, localizes file:line, and verifies the patch.",
                  ],
                ].map(([method, path, desc]) => (
                  <div
                    key={path}
                    className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-[6px] px-2 py-0.5 text-[10.5px] font-bold ${
                          method === "GET"
                            ? "border border-[#E5E5E5] bg-[#F5F5F5] text-[#1A1A1A]"
                            : "border border-[#FECBC0] bg-[#FFF4F1] text-[#E42B0C]"
                        }`}
                      >
                        {method}
                      </span>
                      <span className="font-semibold text-[#101828]">
                        {path}
                      </span>
                    </div>
                    <span className="font-sans text-xs text-[#676767]">
                      {desc}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* 06 precog check CLI & Citation Verification */}
            <section id="precog-check" className="scroll-mt-24 space-y-4">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#101828]">
                06 · <code className="font-mono text-xl">precog check</code> CLI
                &amp; Citation Verification
              </h2>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                Run whole-repository behavioral regression prediction on any
                local repository and git diff. Every predicted regression is
                cross-checked deterministically against the checkout (file
                existence, line range validity, and symbol presence), and
                PRECOG optionally emits a{" "}
                <code className="rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#101828]">
                  pytest
                </code>{" "}
                regression test scaffold.
              </p>
              <div className="rounded-[8px] border border-[#262626] bg-[#0A0A0A] p-5 font-mono text-xs text-[#E5E5E5]">
                <pre className="overflow-x-auto leading-relaxed">{`SUBQ_API_KEY=... python3 -m precog check \\
  --repo <path> \\
  --diff <file|git-ref> \\
  [--out-test <path>] \\
  [--json]`}</pre>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 font-mono text-xs">
                <div className="rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-4">
                  <div className="font-semibold text-[#101828]">
                    Deterministic Citations
                  </div>
                  <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#4A5565]">
                    Verifies every cited file path, line number, and symbol name
                    directly against the target repository checkout — flagging
                    any unverified reference explicitly.
                  </p>
                </div>
                <div className="rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-4">
                  <div className="font-semibold text-[#101828]">
                    Pytest Regression Scaffold
                  </div>
                  <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#4A5565]">
                    Pass <code className="font-mono text-[#101828]">--out-test</code>{" "}
                    to synthesize a pytest regression test scaffold (using{" "}
                    <code className="font-mono text-[#101828]">pytest.xfail</code>)
                    directly from predicted behavioral changes.
                  </p>
                </div>
                <div className="rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-4">
                  <div className="font-semibold text-[#101828]">
                    Machine-Readable JSON
                  </div>
                  <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#4A5565]">
                    Pass <code className="font-mono text-[#101828]">--json</code>{" "}
                    for CI pipelines: emits <code className="font-mono text-[#101828]">has_behavioral_change</code>,
                    citation verification summary, and full Savant 1.4 receipt.
                  </p>
                </div>
              </div>
            </section>

            {/* 07 Drop-In GitHub Action PR Gate */}
            <section id="github-action" className="scroll-mt-24 space-y-4">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#101828]">
                07 · Drop-In GitHub Action PR Gate
              </h2>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                PRECOG ships a composite GitHub Action in{" "}
                <code className="rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#101828]">
                  action.yml
                </code>{" "}
                and a ready-to-use pull request workflow in{" "}
                <code className="rounded-[6px] border border-[#E5E5E5] bg-[#F5F5F5] px-1.5 py-0.5 font-mono text-xs text-[#101828]">
                  .github/workflows/precog-pr-gate.yml
                </code>
                . It computes the PR diff, runs{" "}
                <code className="font-mono text-xs text-[#101828]">
                  precog check
                </code>
                , uploads the JSON report and generated pytest file as workflow
                artifacts, and optionally fails the check on high-severity
                behavioral regressions.
              </p>
              <div className="rounded-[8px] border border-[#262626] bg-[#0A0A0A] p-5 font-mono text-xs text-[#E5E5E5]">
                <pre className="overflow-x-auto leading-relaxed">{`name: Precog PR Gate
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
      - run: git diff "\${{ github.event.pull_request.base.sha }}...\${{ github.sha }}" > /tmp/pr.diff
      - uses: mohamedwael201193/precog@main
        with:
          subq-api-key: \${{ secrets.SUBQ_API_KEY }}
          repo-path: .
          diff-ref: /tmp/pr.diff
          out-test: precog-generated-tests/test_precog_regression.py
          fail-on-high: "true"`}</pre>
              </div>
            </section>

            {/* 08 Reproducing the 3.0M Cross-Repo Ecosystem Benchmark */}
            <section id="ecosystem-repro" className="scroll-mt-24 space-y-4">
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#101828]">
                08 · Reproducing the 3.0M Cross-Repo Demonstration
              </h2>
              <p className="text-[15px] leading-relaxed text-[#4A5565]">
                The 3.0M-token cross-repo demonstration packs all 624 Python files from{" "}
                <code className="font-mono text-xs text-[#101828]">
                  tobymao/sqlglot
                </code>{" "}
                (186 files) and{" "}
                <code className="font-mono text-xs text-[#101828]">
                  TobikoData/sqlmesh
                </code>{" "}
                (248 core + 190 test files) into a single Savant 1.4 prefix and
                evaluates Arm A (3.0M) vs Arm D (128K BM25) against real{" "}
                <code className="font-mono text-xs text-[#101828]">pytest</code>{" "}
                ground truth on curated mutations E01–E03.
              </p>
              <div className="rounded-[8px] border border-[#262626] bg-[#0A0A0A] p-5 font-mono text-xs text-[#E5E5E5]">
                <pre className="overflow-x-auto leading-relaxed">{`# Run the 3.0M cross-repo benchmark (sqlglot + sqlmesh)
SUBQ_API_KEY=... python3 scripts/ecosystem_bench.py \\
  --out data/bench/ecosystem_3m.json

# Verify all frozen receipts & public web data hashes offline (zero API keys)
python3 -m precog verify`}</pre>
              </div>
            </section>
          </article>
        </div>
      </main>

      <Footer corpusSha256={data.corpus.sha256} />
    </div>
  );
}
