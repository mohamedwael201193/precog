"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink } from "lucide-react";
import { PrecogMark } from "./PrecogMark";
import { shortHash } from "@/lib/benchmark";

interface FooterProps {
  dark?: boolean;
  commit?: string;
  corpusSha?: string;
}

export function Footer({
  commit = "092da63c78b32888f75e9f1cabc6673193370f35",
  corpusSha = "966d014cd7d3dc214ac4ca45bef611a17aae73767cb22510968262e73656a627",
}: FooterProps) {
  const [copied, setCopied] = useState(false);

  const handleCopySha = async () => {
    try {
      await navigator.clipboard.writeText(corpusSha);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <footer className="border-t border-white/[0.08] bg-[#09090B] text-[#A1A1AA]">
      <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10">
        {/* Row 1: Brand + Corpus Pin + SHA-256 Badge */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Link href="/" className="flex items-center gap-2.5 text-white">
              <PrecogMark size={22} />
              <span className="font-sans text-[15px] font-bold tracking-[0.1em]">
                PRECOG
              </span>
            </Link>
            <span className="text-white/20">·</span>
            <span className="font-mono text-xs text-[#A1A1AA] pc-num">
              tobymao/sqlglot @ {commit.slice(0, 8)} (MIT)
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopySha}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 font-mono text-[11px] text-[#E4E4E7] hover:border-white/30 hover:text-white transition-colors pc-num"
            title="Copy full corpus SHA-256"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" />
            <span>Corpus SHA-256: {shortHash(corpusSha, 8, 6)}</span>
            {copied ? (
              <Check className="h-3 w-3 text-[#34D399]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
        </div>

        {/* Row 2: Navigation & Source Links */}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#A1A1AA]">
          <Link href="/" className="hover:text-white transition-colors">
            Workbench
          </Link>
          <Link href="/live" className="hover:text-white transition-colors">
            Live Lab
          </Link>
          <Link href="/judges" className="hover:text-white transition-colors">
            Judges Ledger
          </Link>
          <Link href="/docs" className="hover:text-white transition-colors">
            Docs &amp; Reproducibility
          </Link>
          <a
            href="https://github.com/mohamedwael201193/precog"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-white transition-colors"
          >
            <span>GitHub</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <span className="sm:ml-auto rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-[#D4D4D8]">
            SubQ Savant 1.4
          </span>
        </div>

        {/* Row 3: Closing Statement & License */}
        <div className="mt-6 pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#71717A]">
          <p>
            18,069 executable SQL behaviors verified deterministically. Built on
            sqlglot (MIT). Powered by SubQ Savant 1.4.
          </p>
          <span className="shrink-0 font-mono">
            MIT License · Contextmaxxing Hackathon 2026
          </span>
        </div>
      </div>
    </footer>
  );
}
