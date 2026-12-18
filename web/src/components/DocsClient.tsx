"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { BenchmarkData } from "@/lib/types";
import { fmtNum } from "@/lib/benchmark";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { SpotlightCard } from "./KineticPrimitives";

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
    <div className="pc-dark min-h-screen bg-[#05070B] pc-grid-bg text-[#F8FAFC]">
      <Navbar dark oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Sticky Jump Rail */}
          <aside className="lg:col-span-3 lg:sticky lg:top-20 space-y-2">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#60A5FA] mb-3">
              Documentation
            </div>
            {[
              ["#architecture", "01 · System Architecture"],
              ["#corpus", "02 · Corpus & Holdout"],
              ["#methodology", "03 · DEEP Stratum Rules"],
              ["#reproducibility", "04 · Zero-Key Replay"],
              ["#api", "05 · Live Proxy Contract"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="block rounded-lg border border-transparent px-3 py-2 font-mono text-xs text-[#94A3B8] hover:border-[#1E293B] hover:bg-[#111827] hover:text-[#F8FAFC] transition-colors"
              >
                {label}
              </a>
            ))}
          </aside>

          {/* Right Reading Column */}
          <article className="lg:col-span-9 max-w-[780px] space-y-12">
            <header className="pb-6 border-b border-[#1E293B]">
              <div className="font-mono text-xs text-[#60A5FA]">
                ARCHITECTURE, METHODOLOGY &amp; REPRODUCIBILITY
              </div>
              <h1 className="mt-1 font-display text-[40px] sm:text-[50px] leading-[1.05] text-[#F8FAFC]">
                PRECOG Technical Reference
              </h1>
              <p className="mt-3 text-base text-[#CBD5E1] leading-relaxed">
                How PRECOG packs an entire 186-file SQL compiler into a single
                SubQ Savant 1.4 prefix, eliminates retrieval blind spots, and
                verifies every prediction against {fmtNum(data.corpus.oracle_cases)}{" "}
                deterministic SQL transpilation behaviors.
              </p>
            </header>

            {/* 01 Architecture */}
            <section id="architecture" className="scroll-mt-20 space-y-4">
              <h2 className="font-sans text-2xl font-semibold text-[#F8FAFC]">
                01 · System Architecture
              </h2>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                Rather than chunking code through lexical BM25 or iterative
                grep calls—which break on dynamic dispatch like{" "}
                <code className="rounded bg-[#111827] px-1.5 py-0.5 font-mono text-xs text-[#60A5FA]">
                  getattr(self, f&quot;&#123;key&#125;_sql&quot;)
                </code>
                —PRECOG loads all {data.corpus.files} source files of{" "}
                <code className="font-mono text-xs">sqlglot</code> into one
                immutable static prefix ({fmtNum(data.ribbon.prompt_tokens_full)}{" "}
                tokens — the full natural size of all 186 files of{" "}
                <code className="font-mono text-xs">sqlglot</code> with zero
                chunking). Subsequent edits reuse 99.8% of the cached KV prefix.
              </p>

              {/* Hairline SVG Pipeline Diagram */}
              <SpotlightCard className="p-4 overflow-x-auto">
                <svg
                  viewBox="0 0 720 112"
                  className="w-full min-w-[580px] h-auto font-mono"
                  role="img"
                  aria-label="PRECOG architecture pipeline from 186 sqlglot files to hashed deterministic oracle receipt"
                >
                  {[
                    { x: 10, title: "sqlglot Corpus", sub: "186 files · 3.43M chars", accent: "#334155" },
                    { x: 152, title: "Static Prefix", sub: "866K tok · 0 tests/", accent: "#3B82F6" },
                    { x: 294, title: "Savant 1.4", sub: "99.8% cached · 1 pass", accent: "#3B82F6" },
                    { x: 436, title: "json_schema", sub: "changes + new_output", accent: "#334155" },
                    { x: 578, title: "SQL Oracle", sub: `${fmtNum(data.corpus.oracle_cases)} SQL · ${data.corpus.oracle_runtime_s} s`, accent: "#10B981" },
                  ].map((box, idx) => (
                    <g key={box.title}>
                      <rect
                        x={box.x}
                        y={22}
                        width={126}
                        height={68}
                        rx={8}
                        fill="#111827"
                        stroke={box.accent}
                        strokeWidth="1.4"
                      />
                      <text
                        x={box.x + 63}
                        y={50}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        style={{ fontSize: "11px", fontWeight: 700 }}
                      >
                        {box.title}
                      </text>
                      <text
                        x={box.x + 63}
                        y={70}
                        textAnchor="middle"
                        fill="#94A3B8"
                        style={{ fontSize: "9.5px" }}
                      >
                        {box.sub}
                      </text>
                      {idx < 4 && (
                        <path
                          d={`M ${box.x + 126} 56 L ${box.x + 148} 56 M ${box.x + 143} 51 L ${box.x + 149} 56 L ${box.x + 143} 61`}
                          fill="none"
                          stroke="#60A5FA"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </g>
                  ))}
                </svg>
              </SpotlightCard>
            </section>

            {/* 02 Corpus & Holdout */}
            <section id="corpus" className="scroll-mt-20 space-y-3">
              <h2 className="font-sans text-2xl font-semibold text-[#F8FAFC]">
                02 · Corpus Pin &amp; Holdout Discipline
              </h2>
              <div className="pc-card p-4 font-mono text-xs space-y-2 pc-num">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#94A3B8]">Repository</span>
                  <span className="text-[#F8FAFC]">
                    {data.corpus.repo} ({data.corpus.license})
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#94A3B8]">Commit</span>
                  <span className="text-[#60A5FA]">{data.corpus.commit}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#94A3B8]">Corpus SHA-256</span>
                  <span className="text-[#34D399] break-all">
                    {data.corpus.sha256}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#94A3B8]">Gate Private SHA-256</span>
                  <span className="text-[#CBD5E1] break-all">
                    {data.freeze.gate_private_sha256}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#94A3B8]">Oracle Scope</span>
                  <span className="text-[#F8FAFC]">
                    {fmtNum(data.corpus.oracle_cases)} HEAD-passing behaviors extracted from 18,328 tests/dialects assertions
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#94A3B8]">Holdout Rule</span>
                  <span className="text-[#F8FAFC]">
                    tests/ (3.35M chars) strictly excluded from every prompt
                  </span>
                </div>
              </div>
            </section>

            {/* 03 DEEP Methodology */}
            <section id="methodology" className="scroll-mt-20 space-y-3">
              <h2 className="font-sans text-2xl font-semibold text-[#F8FAFC]">
                03 · DEEP Stratum &amp; Coverage-Matched Decoys
              </h2>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                A candidate SQL behavior is classified as{" "}
                <strong className="text-[#F8FAFC]">DEEP</strong> before any
                model call if and only if all three conditions hold:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#CBD5E1]">
                <li>
                  <strong className="text-[#F8FAFC]">Zero lexical anchor:</strong>{" "}
                  No identifier token overlaps between the mutated line/function
                  and the candidate SQL query.
                </li>
                <li>
                  <strong className="text-[#F8FAFC]">Cross-layer distance:</strong>{" "}
                  The mutated file is neither the source nor destination dialect
                  module.
                </li>
                <li>
                  <strong className="text-[#F8FAFC]">BM25 blind spot:</strong>{" "}
                  BM25 ranking over all 186 files places the mutated file worse
                  than rank #10 for the candidate SQL.
                </li>
              </ul>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                Negative decoys are mined via{" "}
                <code className="font-mono text-xs text-[#60A5FA]">
                  sys.settrace
                </code>{" "}
                from behaviors that actually execute the mutated line yet stay
                unchanged—defeating trivial coverage-only heuristics (Coverage
                Control scores 42.0% F1, 0/34 non-exception exact).
              </p>
            </section>

            {/* 04 Zero-Key Reproducibility */}
            <section id="reproducibility" className="scroll-mt-20 space-y-3">
              <h2 className="font-sans text-2xl font-semibold text-[#F8FAFC]">
                04 · Zero-Key Offline Verification
              </h2>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                Any judge can verify every SHA-256 hash, score metric, and
                deterministic SQL oracle output offline in under 10 seconds with
                zero API keys:
              </p>
              <div className="relative rounded-xl border border-[#1E293B] bg-[#070A12] p-4 font-mono text-xs text-[#CBD5E1]">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded border border-[#334155] bg-[#111827] px-2.5 py-1 text-[11px] text-[#CBD5E1] hover:border-[#60A5FA]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#34D399]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <pre className="overflow-x-auto pr-20">{VERIFY_CMD}</pre>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                For full deterministic SQL oracle replay after fetching the pinned{" "}
                <code className="font-mono text-[#CBD5E1]">sqlglot</code> commit (
                <code className="font-mono text-[#CBD5E1]">bash scripts/fetch_sqlglot.sh</code>
                ), run{" "}
                <code className="font-mono text-[#60A5FA]">
                  python3 -m precog verify --oracle
                </code>
                .
              </p>
            </section>

            {/* 05 Live Proxy API Contract */}
            <section id="api" className="scroll-mt-20 space-y-3">
              <h2 className="font-sans text-2xl font-semibold text-[#F8FAFC]">
                05 · Live Execution Proxy API Contract
              </h2>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                The <code className="font-mono text-xs">/live</code> frontend
                communicates with the FastAPI proxy specified by{" "}
                <code className="font-mono text-xs text-[#60A5FA]">
                  NEXT_PUBLIC_API_URL
                </code>
                . All mutations are restricted to a server-validated AST
                operator allowlist (zero arbitrary Python execution).
              </p>
              <div className="pc-card divide-y divide-white/[0.08] font-mono text-xs">
                {[
                  ["GET", "/health", "Returns proxy readiness, corpus SHA-256, and live key status."],
                  ["GET", "/api/mutation-sites", "Lists 48 AST-validated safe operator swap sites (S01–S48) across sqlglot."],
                  ["POST", "/api/oracle/run", `Runs the ${fmtNum(data.corpus.oracle_cases)}-SQL deterministic oracle (~5 s local / ~60 s free-tier API) for any site_id and new_op.`],
                  ["POST", "/api/live/predict", "Runs Savant 1.4 forward prediction (Arm A or D) + parallel oracle grading."],
                  ["POST", "/api/live/backtrace", "Accepts a masked case_id, localizes file:line, and verifies the patch."],
                ].map(([method, path, desc]) => (
                  <div
                    key={path}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
                  >
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded px-2 py-0.5 text-[10.5px] font-bold ${
                          method === "GET"
                            ? "bg-[#10B981]/15 text-[#34D399]"
                            : "bg-[#3B82F6]/15 text-[#60A5FA]"
                        }`}
                      >
                        {method}
                      </span>
                      <span className="text-[#F8FAFC] font-semibold">
                        {path}
                      </span>
                    </div>
                    <span className="font-sans text-xs text-[#94A3B8]">
                      {desc}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </article>
        </div>
      </main>

      <Footer
        dark
        commit={data.corpus.commit}
        corpusSha={data.corpus.sha256}
      />
    </div>
  );
}
