"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { PrecogMark } from "./PrecogMark";

interface NavbarProps {
  floating?: boolean;
  oracleCases?: number;
}

const NAV_ITEMS = [
  { href: "/#workbench", label: "Workbench", match: "/" },
  { href: "/live", label: "Live Lab", match: "/live" },
  { href: "/judges", label: "Judges", match: "/judges" },
  { href: "/docs", label: "Docs", match: "/docs" },
];

export function Navbar({}: NavbarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E5E5E5]">
      <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Lockup */}
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[#000000] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black rounded-[8px]"
        >
          <PrecogMark size={24} />
          <span className="font-display text-[17px] font-semibold tracking-[0.08em] text-[#000000]">
            PRECOG<span className="text-[#FA4616]">*</span>
          </span>
        </Link>

        {/* Center: Nav Links + Dashed Telemetry Pill */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6"
        >
          <div className="flex items-center gap-5">
            {NAV_ITEMS.map((item) => {
              const active =
                item.match === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.match);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative py-1 font-display text-[13px] font-medium uppercase tracking-[0.025em] transition-colors ${
                    active
                      ? "text-[#101828]"
                      : "text-[#364153] hover:text-[#101828]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#FA4616]" />
                  )}
                </Link>
              );
            })}
          </div>

          <span className="h-4 w-[1px] bg-[#E5E5E5]" aria-hidden="true" />

          {/* Signature Dashed Monospace Pill */}
          <div className="inline-flex items-center gap-2 rounded-[8px] border border-dashed border-[#D4D4D4] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[11px] font-medium text-[#1A1A1A] pc-num">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FA4616] pc-pulse-dot" />
            <span>SUBQ SAVANT 1.4 · 3.005M TOKENS</span>
          </div>
        </nav>

        {/* Right: GitHub + Sunset Flux CTA */}
        <div className="hidden md:flex items-center gap-4">
          <a
            href="https://github.com/mohamedwael201193/precog"
            target="_blank"
            rel="noopener noreferrer"
            className="font-display text-[13px] font-medium text-[#364153] hover:text-[#000000] transition-colors"
          >
            GitHub
          </a>
          <Link
            href="/live"
            className="pc-btn-sheen pc-btn-sunset px-4 py-2 text-[12px] uppercase"
          >
            <span>RUN LIVE LAB</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E5E5E5] bg-white text-[#1A1A1A] hover:border-[#1A1A1A] transition-colors"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-b border-[#E5E5E5] bg-[#FFFFFF] px-4 py-4 shadow-subtle">
          <div className="mb-3 inline-flex items-center gap-2 rounded-[8px] border border-dashed border-[#D4D4D4] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[11px] text-[#1A1A1A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FA4616]" />
            SUBQ SAVANT 1.4 · 3.005M TOKENS
          </div>
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-[8px] px-3 font-display text-[14px] font-medium uppercase tracking-[0.025em] text-[#1A1A1A] hover:bg-[#F5F5F5]"
              >
                {item.label}
              </Link>
            ))}
            <a
              href="https://github.com/mohamedwael201193/precog"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-[8px] px-3 font-display text-[14px] font-medium text-[#364153] hover:bg-[#F5F5F5]"
            >
              GitHub Repository
            </a>
          </div>
          <div className="mt-3 pt-3 border-t border-[#E5E5E5]">
            <Link
              href="/live"
              onClick={() => setMobileOpen(false)}
              className="pc-btn-sheen pc-btn-vermillion w-full py-3 text-[13px] uppercase"
            >
              <span>RUN LIVE LAB</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
