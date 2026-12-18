"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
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
    <footer className="border-t border-white/[0.08] bg-[#04060A] text-[#94A3B8]">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-4 px-4 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <div className="flex items-center gap-2 text-white">
            <PrecogMark size={18} />
            <span className="font-sans font-bold tracking-[0.1em]">PRECOG</span>
          </div>
          <span className="font-mono pc-num text-[#94A3B8]">
            tobymao/sqlglot @ {commit.slice(0, 8)} (MIT)
          </span>
          <button
            type="button"
            onClick={handleCopySha}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-[#CBD5E1] hover:border-[#3B82F6]/60 transition-colors"
            title="Copy full corpus SHA-256"
          >
            <span>SHA-256: {shortHash(corpusSha, 8, 6)}</span>
            {copied ? (
              <Check className="h-3 w-3 text-[#34D399]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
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
        </div>
      </div>
    </footer>
  );
}
