"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy } from "lucide-react";
import { PrecogMark } from "./PrecogMark";

interface FooterProps {
  corpusSha256?: string;
}

const DEFAULT_SHA =
  "966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627";

export function Footer({ corpusSha256 = DEFAULT_SHA }: FooterProps) {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedSha, setCopiedSha] = useState(false);

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText("python3 -m precog verify");
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const copySha = async () => {
    try {
      await navigator.clipboard.writeText(corpusSha256);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <footer className="w-full">
      <div className="border-t border-[#E5E5E5] bg-[#F5F5F5] px-4 py-3 text-center font-mono text-[12px] text-[#364153]">
        Post-deadline Savant 1.5 addendum · results are the frozen Savant 1.4 runs ·{" "}
        <a className="underline" href="https://github.com/mohamedwael201193/precog/blob/savant-1.5/ERRATA.md">Errata</a>{" · "}
        <a className="underline" href="https://x.com/Mowael777/status/2134190023666757744">Demo video</a>
      </div>
      {/* Thick Full-Width #FA4616 Signature Top Bar */}
      <div className="bg-[#FA4616] text-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-white"
          >
            <PrecogMark size={24} inverted />
            <span className="font-display text-[18px] font-semibold tracking-[0.08em]">
              PRECOG*
            </span>
          </Link>

          <nav
            aria-label="Footer quick links"
            className="hidden md:flex items-center gap-6 font-display text-[13px] font-medium uppercase tracking-[0.025em] text-white/95"
          >
            <Link href="/#workbench" className="hover:text-white/75 transition-colors">
              Workbench
            </Link>
            <Link href="/live" className="hover:text-white/75 transition-colors">
              Live Lab
            </Link>
            <Link href="/judges" className="hover:text-white/75 transition-colors">
              Judges
            </Link>
            <Link href="/docs" className="hover:text-white/75 transition-colors">
              Docs
            </Link>
            <a
              href="https://github.com/mohamedwael201193/precog"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white/75 transition-colors"
            >
              GitHub
            </a>
          </nav>

          <Link
            href="/live"
            className="pc-btn-sheen pc-btn-carbon px-5 py-2.5 text-[12px] uppercase"
          >
            <span>RUN LIVE LAB</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Main Spacious 5-Column #FFFFFF Footer */}
      <div className="border-t border-[#E5E5E5] bg-[#FFFFFF] text-[#1A1A1A]">
        <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5">
            {/* Col 1: Product */}
            <div>
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A5565]">
                Product
              </h3>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#364153]">
                <li>
                  <Link href="/#workbench" className="hover:text-[#000000] transition-colors">
                    Workbench
                  </Link>
                </li>
                <li>
                  <Link href="/live" className="hover:text-[#000000] transition-colors">
                    Live Lab
                  </Link>
                </li>
                <li>
                  <Link
                    href="/live?mode=backtrace"
                    className="hover:text-[#000000] transition-colors"
                  >
                    Reverse BACKTRACE
                  </Link>
                </li>
                <li>
                  <Link href="/#workbench" className="hover:text-[#000000] transition-colors">
                    6-Step Judge Tour
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 2: Benchmark */}
            <div>
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A5565]">
                Benchmark
              </h3>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#364153]">
                <li>
                  <Link href="/judges" className="hover:text-[#000000] transition-colors">
                    19-Case Ledger
                  </Link>
                </li>
                <li>
                  <Link href="/judges#ablation" className="hover:text-[#000000] transition-colors">
                    5-Arm Ablation
                  </Link>
                </li>
                <li>
                  <Link href="/judges?tab=overview#backtrace" className="hover:text-[#000000] transition-colors">
                    12-Run BACKTRACE
                  </Link>
                </li>
                <li>
                  <Link
                    href="/judges#honest-losses"
                    className="hover:text-[#000000] transition-colors"
                  >
                    Honest Losses
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Verification */}
            <div>
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A5565]">
                Verification
              </h3>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#364153]">
                <li>
                  <Link href="/judges?tab=receipts" className="hover:text-[#000000] transition-colors">
                    67 API Receipts
                  </Link>
                </li>
                <li>
                  <Link
                    href="/docs#reproducibility"
                    className="hover:text-[#000000] transition-colors"
                  >
                    Offline Verifier
                  </Link>
                </li>
                <li>
                  <Link href="/docs#corpus" className="hover:text-[#000000] transition-colors">
                    Corpus SHA-256
                  </Link>
                </li>
                <li>
                  <a
                    href="/data/benchmark.json"
                    download="precog-benchmark.json"
                    className="hover:text-[#000000] transition-colors"
                  >
                    Download JSON
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 4: Pages */}
            <div>
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A5565]">
                Pages
              </h3>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#364153]">
                <li>
                  <Link href="/" className="hover:text-[#000000] transition-colors">
                    Home Observatory
                  </Link>
                </li>
                <li>
                  <Link href="/live" className="hover:text-[#000000] transition-colors">
                    Live Savant Lab
                  </Link>
                </li>
                <li>
                  <Link href="/judges" className="hover:text-[#000000] transition-colors">
                    Judges Ledger
                  </Link>
                </li>
                <li>
                  <Link href="/docs" className="hover:text-[#000000] transition-colors">
                    Technical Docs
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 5: Resources */}
            <div>
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A5565]">
                Resources
              </h3>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#364153]">
                <li>
                  <a
                    href="https://github.com/mohamedwael201193/precog"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#000000] transition-colors"
                  >
                    GitHub Repository
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/tobymao/sqlglot"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#000000] transition-colors"
                  >
                    sqlglot @ 092da63c
                  </a>
                </li>
                <li>
                  <a
                    href="https://precog-api-rhx4.onrender.com/health"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#000000] transition-colors"
                  >
                    Live API Health
                  </a>
                </li>
                <li>
                  <Link href="/docs#corpus" className="hover:text-[#000000] transition-colors">
                    MIT License
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Verification CLI Copy Bar */}
          <div className="mt-12 flex flex-col justify-between gap-4 border-t border-[#E5E5E5] pt-8 lg:flex-row lg:items-center">
            <div className="flex w-full items-center justify-between gap-3 rounded-[8px] border border-[#D4D4D4] bg-[#F5F5F5] py-1.5 pl-4 pr-1.5 lg:max-w-[420px]">
              <code className="font-mono text-[13px] text-[#1A1A1A] truncate">
                python3 -m precog verify
              </code>
              <button
                type="button"
                onClick={copyCommand}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] bg-[#FA4616] px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[#E42B0C] transition-colors"
              >
                {copiedCmd ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    COPIED
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    COPY
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[12px] text-[#676767] pc-num">
              <span>
                tobymao/sqlglot @ 092da63c (MIT) · 18,069 SQL behaviors · SubQ Savant 1.4
              </span>
              <button
                type="button"
                onClick={copySha}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-1 text-[11px] text-[#364153] hover:border-[#FA4616] hover:text-[#101828] transition-colors"
                title={`Copy Corpus SHA-256: ${corpusSha256}`}
              >
                <span>
                  SHA-256: {corpusSha256.slice(0, 8)}…{corpusSha256.slice(-6)}
                </span>
                {copiedSha ? (
                  <Check className="h-3 w-3 text-[#047857]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
