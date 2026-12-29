"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  GitPullRequest,
  Terminal,
} from "lucide-react";
import { RealPRsData } from "@/lib/extended-data";
import { fmtNum } from "@/lib/benchmark";

interface RealPRsSectionProps {
  realPrs: RealPRsData;
  embedded?: boolean;
}

const ANSI_ESCAPE_RE = /\x1b\[[0-9;]*m/g;

function stripAnsi(s: string | null | undefined): string {
  if (!s) return "";
  return s.replace(ANSI_ESCAPE_RE, "");
}

function renderInlineCode(text: string | null | undefined): React.ReactNode {
  const clean = stripAnsi(text);
  if (!clean || !clean.includes("`")) return clean;
  const parts = clean.split(/`([^`]+)`/g);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <code
        key={idx}
        className="px-1.5 py-0.5 rounded bg-neutral-100 border border-neutral-200 font-mono text-[0.85em] text-neutral-900"
      >
        {part}
      </code>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

const CLI_SNIPPET = `# Run whole-repo behavioral regression check on any git diff
SUBQ_API_KEY=... python3 -m precog check \\
  --repo ./my-repo \\
  --diff origin/main...HEAD \\
  --out-test tests/test_precog_regression.py \\
  --json`;

const GHA_SNIPPET = `# .github/workflows/precog-pr-gate.yml
- name: Run Precog behavioral regression check
  uses: mohamedwael201193/precog@main
  with:
    subq-api-key: \${{ secrets.SUBQ_API_KEY }}
    repo-path: .
    diff-ref: origin/main...HEAD
    out-test: precog-generated-tests/test_precog_regression.py
    fail-on-high: "true"`;

export function RealPRsSection({
  realPrs,
  embedded = false,
}: RealPRsSectionProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section
      id="real-prs"
      className={
        embedded
          ? "bg-transparent"
          : "border-t border-[#E5E5E5] bg-[#F5F5F5] py-20"
      }
    >
      <div
        className={
          embedded ? "" : "mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8"
        }
      >
        {/* Header */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[760px]">
            <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#D4D4D4] bg-white px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#4A5565]">
              <GitPullRequest className="h-3.5 w-3.5 text-[#E42B0C]" />
              UPSTREAM PRs &amp; DROP-IN PR GATE
            </div>
            <h2 className="mt-4 font-display text-[36px] sm:text-[48px] font-light leading-[1.1] tracking-[-0.025em] text-[#101828]">
              {realPrs.summary.n_prs} upstream sqlglot PRs, checked with the CLI
              &amp; GitHub Action.
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[#4A5565]">
              Evaluated on PRs opened or updated{" "}
              <strong className="font-medium text-[#101828]">after</strong>{" "}
              pinned commit{" "}
              <code className="rounded-[6px] border border-[#E5E5E5] bg-white px-1.5 py-0.5 font-mono text-xs text-[#101828]">
                {realPrs.pinned_cutoff_commit.slice(0, 8)}
              </code>{" "}
              ({realPrs.pinned_cutoff_date}):{" "}
              {realPrs.summary.n_behavioral_fixes} behavioral fixes +{" "}
              {realPrs.summary.n_no_behavior_controls} typing-only control.
              Each citation is checked for the symbol&apos;s presence in the cited
              file. Individual findings were not executed, and some restate the
              change the PR itself makes.
            </p>
          </div>

          <div className="rounded-[8px] border border-[#E5E5E5] bg-white px-4 py-3 font-mono text-xs text-[#101828] pc-num shadow-subtle">
            <div>
              Yes/no change flag:{" "}
              <span className="font-bold text-[#047857]">
                {realPrs.summary.change_flag_accuracy}/{realPrs.summary.n_prs}
              </span>{" "}
              <span className="text-[#4A5565]">
                (always-yes: {realPrs.summary.n_behavioral_fixes}/
                {realPrs.summary.n_prs})
              </span>
            </div>
            <div className="mt-1 text-[#4A5565]">
              Citations verified: {realPrs.summary.verified_citations}/
              {realPrs.summary.total_citations} strict ·{" "}
              {realPrs.summary.verified_citations_dual_root}/
              {realPrs.summary.total_citations} dual-root
            </div>
            <div className="mt-1 text-[#4A5565]">
              Total cost: ${realPrs.summary.total_est_cost_usd.toFixed(4)} (
              {fmtNum(realPrs.summary.total_prompt_tokens)} tok)
            </div>
          </div>
        </div>

        {/* 4 Post-Cutoff PR Cards */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          {realPrs.prs.map((pr) => {
            const isControl = !pr.verified_behavior.any_behavior_changed;
            const dualVer = pr.savant_prediction.citation_verification_dual_root;
            const strictVer = pr.savant_prediction.citation_verification;
            const strictVerified = strictVer?.verified_citations ?? 0;
            const strictTotal = strictVer?.total_citations ?? 0;
            const dualVerified =
              dualVer?.verified_against_either_root ??
              dualVer?.verified_citations ??
              strictVerified;
            const dualTotal = dualVer?.total_citations ?? strictTotal;
            const showDual =
              dualVer !== undefined &&
              dualTotal > 0 &&
              dualVerified !== strictVerified;
            return (
              <div
                key={pr.pr_number}
                className="flex flex-col justify-between rounded-[8px] border border-[#E5E5E5] bg-white p-5 shadow-subtle"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <a
                        href={pr.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#101828] hover:text-[#E42B0C]"
                      >
                        PR #{pr.pr_number}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <span
                        className={`rounded-[6px] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          isControl
                            ? "bg-[#F5F5F5] text-[#4A5565]"
                            : "bg-[#FFF4F1] text-[#E42B0C]"
                        }`}
                      >
                        {isControl ? "Typing-Only Control" : "Behavioral Fix"}
                      </span>
                    </div>
                    <span className="rounded-[6px] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
                      {pr.savant_prediction.matches_ground_truth_change_flag
                        ? "Flag Match ✓"
                        : "Mismatch"}
                    </span>
                  </div>

                  <h3 className="mt-2 font-sans text-[15px] font-semibold text-[#101828]">
                    {renderInlineCode(pr.title)}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#4A5565]">
                    {renderInlineCode(pr.savant_prediction.summary)}
                  </p>

                  {/* First verified probe */}
                  {pr.verified_behavior.probes[0] && (
                    <div className="mt-3 rounded-[8px] border border-[#E5E5E5] bg-[#F5F5F5] p-2.5 font-mono text-[10.5px] text-[#364153]">
                      <div className="font-semibold text-[#101828]">
                        Probe: {renderInlineCode(pr.verified_behavior.probes[0].label)}{" "}
                        (
                        {pr.verified_behavior.probes[0].changed
                          ? "changed"
                          : "unchanged"}
                        )
                      </div>
                      <div className="mt-1 truncate text-[#676767]">
                        before:{" "}
                        {stripAnsi(pr.verified_behavior.probes[0].before)}
                      </div>
                      <div className="truncate text-[#101828]">
                        after: {stripAnsi(pr.verified_behavior.probes[0].after)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5E5] pt-3 font-mono text-[10.5px] text-[#4A5565] pc-num">
                  <span>
                    req: <strong className="text-[#101828]">{pr.receipt.request_id}</strong>
                  </span>
                  <span>
                    {fmtNum(pr.receipt.prompt_tokens)} tok · $
                    {pr.receipt.est_cost_usd.toFixed(4)}
                  </span>
                  <span>
                    citations: {strictVerified}/{strictTotal}
                    {showDual ? ` (${dualVerified}/${dualTotal} dual-root)` : ""}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Transparent Citation Disclosure Note */}
        <div className="mt-4 rounded-[8px] border border-[#E5E5E5] bg-white px-4 py-3 font-mono text-[11px] leading-relaxed text-[#4A5565]">
          <strong className="text-[#101828]">
            Transparent Citation Verification Note:
          </strong>{" "}
          {renderInlineCode(realPrs.summary.citation_verification_note)}
        </div>

        {/* Copyable CLI & GitHub Action Snippets */}
        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-5 shadow-subtle">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.03em] text-[#101828]">
                <Terminal className="h-4 w-4 text-[#E42B0C]" />
                precog check CLI
              </div>
              <button
                type="button"
                onClick={() => handleCopy("cli", CLI_SNIPPET)}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#D4D4D4] bg-[#F5F5F5] px-3 py-1 font-mono text-[11px] text-[#101828] hover:border-[#101828]"
              >
                {copiedKey === "cli" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#047857]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy CLI
                  </>
                )}
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-[8px] bg-[#1F1F1F] p-4 font-mono text-xs leading-relaxed text-[#F5F5F5]">
              {CLI_SNIPPET}
            </pre>
          </div>

          <div className="rounded-[8px] border border-[#E5E5E5] bg-white p-5 shadow-subtle">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.03em] text-[#101828]">
                <GitPullRequest className="h-4 w-4 text-[#E42B0C]" />
                Drop-In GitHub Action PR Gate
              </div>
              <button
                type="button"
                onClick={() => handleCopy("gha", GHA_SNIPPET)}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#D4D4D4] bg-[#F5F5F5] px-3 py-1 font-mono text-[11px] text-[#101828] hover:border-[#101828]"
              >
                {copiedKey === "gha" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#047857]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy YAML
                  </>
                )}
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-[8px] bg-[#1F1F1F] p-4 font-mono text-xs leading-relaxed text-[#F5F5F5]">
              {GHA_SNIPPET}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
