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
    <div className="min-h-screen bg-[#FAF9F6] text-[#09090B]">
      <Navbar oracleCases={data.corpus.oracle_cases} />

      <main className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Sticky Jump Rail */}
          <aside className="lg:col-span-3 lg:sticky lg:top-20 space-y-1.5">
            <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8] mb-3 px-3">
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
                className="block rounded-lg border border-transparent px-3 py-2 font-mono text-xs text-[#3F3F46] hover:border-[#E4E4E7] hover:bg-white hover:text-[#09090B] transition-colors"
              >
                {label}
              </a>
            ))}
          </aside>

          {/* Right Reading Column */}
          <article className="lg:col-span-9 max-w-[780px] space-y-12">
            <header className="pb-6 border-b border-[#E4E4E7]">
              <div className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-[#1D4ED8]">
                Architecture, Methodology &amp; Reproducibility
              </div>
              <h1 className="mt-2 font-display text-[40px] sm:text-[50px] leading-[1.05] tracking-[-0.02em] text-[#09090B]">
                PRECOG Technical Reference
              </h1>
              <p className="mt-3 text-base text-[#3F3F46] leading-relaxed">
                How PRECOG packs an entire 186-file SQL compiler into a single
                SubQ Savant 1.4 prefix, eliminates retrieval blind spots, and
                verifies every prediction against{" "}
                {fmtNum(data.corpus.oracle_cases)} deterministic SQL
                transpilation behaviors.
              </p>
            </header>

            {/* 01 Architecture */}
            <section id="architecture" className="scroll-mt-20 space-y-4">
              <h2 className="font-sans text-2xl font-semibold text-[#09090B]">
                01 · System Architecture
              </h2>
              <p className="text-[15px] leading-relaxed text-[#3F3F46]">
                Rather than chunking code through lexical BM25 or iterative grep
                calls—which break on dynamic dispatch like{" "}
                <code className="rounded bg-[#F0EEEA] border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-xs text-[#09090B]">
                  getattr(self, f&quot;&#123;key&#125;_sql&quot;)
                </code>
                —PRECOG loads all {data.corpus.files} source files of{" "}
                <code className="font-mono text-xs text-[#09090B]">sqlglot</code>{" "}
                into one immutable static prefix (
                {fmtNum(data.ribbon.prompt_tokens_full)} tokens — the full
                natural size of all 186 files of{" "}
                <code className="font-mono text-xs text-[#09090B]">sqlglot</code>{" "}
                with zero chunking). Subsequent edits reuse 99.8% of the cached
                KV prefix.
              </p>

              {/* Hairline SVG Pipeline Diagram */}
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-[var(--pc-shadow-card)] overflow-x-auto">
                <svg
                  viewBox="0 0 720 112"
                  className="w-full min-w-[580px] h-auto font-mono"
                  role="img"
                  aria-label="PRECOG architecture pipeline from 186 sqlglot files to hashed deterministic oracle receipt"
                >
                  {[
                    { x: 10, title: "sqlglot Corpus", sub: "186 files · 3.43M chars", accent: "#D4D4D8" },
                    { x: 152, title: "Static Prefix", sub: "866K tok · 0 tests/", accent: "#1D4ED8" },
                    { x: 294, title: "Savant 1.4", sub: "99.8% cached · 1 pass", accent: "#1D4ED8" },
                    { x: 436, title: "json_schema", sub: "changes + new_output", accent: "#D4D4D8" },
                    { x: 578, title: "SQL Oracle", sub: `${fmtNum(data.corpus.oracle_cases)} SQL · ${data.corpus.oracle_runtime_s} s`, accent: "#047857" },
                  ].map((box, idx) => (
                    <g key={box.title}>
                      <rect
                        x={box.x}
                        y={22}
                        width={126}
                        height={68}
                        rx={8}
                        fill="#FAF9F6"
                        stroke={box.accent}
                        strokeWidth="1.4"
                      />
                      <text
                        x={box.x + 63}
                        y={50}
                        textAnchor="middle"
                        fill="#09090B"
                        style={{ fontSize: "11px", fontWeight: 700 }}
                      >
                        {box.title}
                      </text>
                      <text
                        x={box.x + 63}
                        y={70}
                        textAnchor="middle"
                        fill="#71717A"
                        style={{ fontSize: "9.5px" }}
                      >
                        {box.sub}
                      </text>
                      {idx < 4 && (
                        <path
                          d={`M ${box.x + 126} 56 L ${box.x + 148} 56 M ${box.x + 143} 51 L ${box.x + 149} 56 L ${box.x + 143} 61`}
                          fill="none"
                          stroke="#1D4ED8"
                          strokeWidth="1.4"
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
            <section id="corpus" className="scroll-mt-20 space-y-3">
              <h2 className="font-sans text-2xl font-semibold text-[#09090B]">
                02 · Corpus Pin &amp; Holdout Discipline
              </h2>
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-[var(--pc-shadow-card)] font-mono text-xs space-y-2.5 pc-num">
                <div className="flex flex-wrap justify-between gap-2 pb-2 border-b border-[#F0F0F3]">
                  <span className="text-[#71717A]">Repository</span>
                  <span className="font-semibold text-[#09090B]">
                    {data.corpus.repo} ({data.corpus.license})
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 pb-2 border-b border-[#F0F0F3]">
                  <span className="text-[#71717A]">Commit</span>
                  <span className="font-semibold text-[#1D4ED8]">
                    {data.corpus.commit}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 pb-2 border-b border-[#F0F0F3]">
                  <span className="text-[#71717A]">Corpus SHA-256</span>
                  <span className="font-semibold text-[#047857] break-all">
                    {data.corpus.sha256}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 pb-2 border-b border-[#F0F0F3]">
                  <span className="text-[#71717A]">Gate Private SHA-256</span>
                  <span className="text-[#3F3F46] break-all">
                    {data.freeze.gate_private_sha256}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 pb-2 border-b border-[#F0F0F3]">
                  <span className="text-[#71717A]">Oracle Scope</span>
                  <span className="text-[#09090B]">
                    {fmtNum(data.corpus.oracle_cases)} HEAD-passing behaviors
                    extracted from 18,328 tests/dialects assertions
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#71717A]">Holdout Rule</span>
                  <span className="text-[#09090B]">
                    tests/ (3.35M chars) strictly excluded from every prompt
                  </span>
                </div>
              </div>
            </section>

            {/* 03 DEEP Methodology */}
            <section id="methodology" className="scroll-mt-20 space-y-3">
              <h2 className="font-sans text-2xl font-semibold text-[#09090B]">
                03 · DEEP Stratum &amp; Coverage-Matched Decoys
              </h2>
              <p className="text-[15px] leading-relaxed text-[#3F3F46]">
                A candidate SQL behavior is classified as{" "}
                <strong className="text-[#09090B]">DEEP</strong> before any
                model call if and only if all three conditions hold:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-[15px] text-[#3F3F46]">
                <li>
                  <strong className="text-[#09090B]">Zero lexical anchor:</strong>{" "}
                  No identifier token overlaps between the mutated line/function
                  and the candidate SQL query.
                </li>
                <li>
                  <strong className="text-[#09090B]">Cross-layer distance:</strong>{" "}
                  The mutated file is neither the source nor destination dialect
                  module.
                </li>
                <li>
                  <strong className="text-[#09090B]">BM25 blind spot:</strong>{" "}
                  BM25 ranking over all 186 files places the mutated file worse
                  than rank #10 for the candidate SQL.
                </li>
              </ul>
              <p className="text-[15px] leading-relaxed text-[#3F3F46]">
                Negative decoys are mined via{" "}
                <code className="rounded bg-[#F0EEEA] border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-xs text-[#09090B]">
                  sys.settrace
                </code>{" "}
                from behaviors that actually execute the mutated line yet stay
                unchanged—defeating trivial coverage-only heuristics (Coverage
                Control scores 42.0% F1, 0/34 non-exception exact).
              </p>
            </section>

            {/* 04 Zero-Key Reproducibility */}
            <section id="reproducibility" className="scroll-mt-20 space-y-3">
              <h2 className="font-sans text-2xl font-semibold text-[#09090B]">
                04 · Zero-Key Offline Verification
              </h2>
              <p className="text-[15px] leading-relaxed text-[#3F3F46]">
                Any judge can verify every SHA-256 hash, score metric, and
                deterministic SQL oracle output offline in under 10 seconds with
                zero API keys:
              </p>
              <div className="relative rounded-xl border border-[#E4E4E7] bg-[#F0EEEA] p-4 font-mono text-xs text-[#09090B]">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg border border-[#D4D4D8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3F3F46] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#047857]" />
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
              <p className="text-xs text-[#71717A] leading-relaxed">
                For full deterministic SQL oracle replay after fetching the
                pinned{" "}
                <code className="font-mono text-[#09090B]">sqlglot</code> commit
                (
                <code className="font-mono text-[#09090B]">
                  bash scripts/fetch_sqlglot.sh
                </code>
                ), run{" "}
                <code className="font-mono font-semibold text-[#1D4ED8]">
                  python3 -m precog verify --oracle
                </code>
                .
              </p>
            </section>

            {/* 05 Live Proxy API Contract */}
            <section id="api" className="scroll-mt-20 space-y-3">
              <h2 className="font-sans text-2xl font-semibold text-[#09090B]">
                05 · Live Execution Proxy API Contract
              </h2>
              <p className="text-[15px] leading-relaxed text-[#3F3F46]">
                The <code className="font-mono text-xs text-[#09090B]">/live</code>{" "}
                frontend communicates with the FastAPI proxy specified by{" "}
                <code className="rounded bg-[#F0EEEA] border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-xs text-[#1D4ED8]">
                  NEXT_PUBLIC_API_URL
                </code>
                . All mutations are restricted to a server-validated AST
                operator allowlist (zero arbitrary Python execution).
              </p>
              <div className="rounded-xl border border-[#E4E4E7] bg-white shadow-[var(--pc-shadow-card)] divide-y divide-[#E4E4E7] font-mono text-xs">
                {[
                  ["GET", "/health", "Returns proxy readiness, corpus SHA-256, and live key status."],
                  ["GET", "/api/mutation-sites", "Lists 48 AST-validated safe operator swap sites (S01–S48) across sqlglot."],
                  ["POST", "/api/oracle/run", `Runs the ${fmtNum(data.corpus.oracle_cases)}-SQL deterministic oracle (~5 s local / ~60 s free-tier API) for any site_id and new_op.`],
                  ["POST", "/api/live/predict", "Runs Savant 1.4 forward prediction (Arm A or D) + parallel oracle grading."],
                  ["POST", "/api/live/backtrace", "Accepts a masked case_id, localizes file:line, and verifies the patch."],
                ].map(([method, path, desc]) => (
                  <div
                    key={path}
                    className="p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
                  >
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded px-2 py-0.5 text-[10.5px] font-bold ${
                          method === "GET"
                            ? "bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]"
                            : "bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]"
                        }`}
                      >
                        {method}
                      </span>
                      <span className="text-[#09090B] font-semibold">
                        {path}
                      </span>
                    </div>
                    <span className="font-sans text-xs text-[#71717A]">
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
        commit={data.corpus.commit}
        corpusSha={data.corpus.sha256}
      />
    </div>
  );
}
