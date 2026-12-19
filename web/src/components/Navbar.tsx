"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { PrecogMark } from "./PrecogMark";

interface NavbarProps {
  dark?: boolean;
  oracleCases?: number;
  floating?: boolean;
}

const NAV_LINKS = [
  { href: "/", label: "Workbench" },
  { href: "/live", label: "Live Lab" },
  { href: "/judges", label: "Judges" },
  { href: "/docs", label: "Docs" },
];

export function Navbar({
  oracleCases = 18069,
  floating = false,
}: NavbarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onScroll = () => {
      setScrollY(window.scrollY);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Over the dark atmospheric hero on `/`, stay in dark frosted mode until scrolled past hero
  const isDarkHeroMode = floating && scrollY < 520;
  const isHeroScrolled = isDarkHeroMode && scrollY > 24;

  return (
    <header
      className={`${
        floating ? "fixed inset-x-0 top-0" : "sticky top-0"
      } z-50 transition-all duration-300 ${
        isDarkHeroMode
          ? isHeroScrolled
            ? "py-2.5 bg-[#060B1A]/85 backdrop-blur-xl border-b border-white/[0.08]"
            : "py-4 bg-transparent"
          : "py-2.5 bg-white/92 backdrop-blur-xl border-b border-slate-900/[0.08] shadow-[0_1px_12px_rgba(15,23,42,0.04)]"
      }`}
    >
      <div className="mx-auto flex max-w-[1360px] items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Brand lockup */}
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-full py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
        >
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
              isDarkHeroMode
                ? "border-white/15 bg-[#0C152B]/80 shadow-[0_0_18px_rgba(59,130,246,0.22)]"
                : "border-slate-900/[0.08] bg-white shadow-sm"
            }`}
          >
            <PrecogMark size={19} />
          </span>
          <span
            className={`font-sans text-[15px] font-bold tracking-[0.12em] transition-colors ${
              isDarkHeroMode ? "text-white" : "text-[#09090B]"
            }`}
          >
            PRECOG
          </span>
        </Link>

        {/* Centered Navigation Pill */}
        <nav
          aria-label="Primary"
          className={`hidden md:flex items-center gap-1 rounded-full border p-1 transition-all ${
            isDarkHeroMode
              ? "border-white/[0.14] bg-[#0C152B]/70 backdrop-blur-xl"
              : "border-slate-900/[0.08] bg-[#F1F5F9]"
          }`}
        >
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-all ${
                  isDarkHeroMode
                    ? active
                      ? "bg-white text-[#09090B] font-semibold shadow-sm"
                      : "text-[#CBD5E1] hover:text-white hover:bg-white/[0.06]"
                    : active
                      ? "bg-white text-[#1D4ED8] font-semibold shadow-sm"
                      : "text-[#3F3F46] hover:text-[#09090B]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right live telemetry pill + disciplined cobalt CTA */}
        <div className="hidden md:flex items-center gap-2.5">
          <div
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] pc-num transition-colors ${
              isDarkHeroMode
                ? "border-white/[0.12] bg-[#0C152B]/75 text-[#CBD5E1] backdrop-blur-xl"
                : "border-slate-900/[0.08] bg-[#F1F5F9] text-[#334155]"
            }`}
          >
            <span className="inline-flex h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
            <span>Oracle: {oracleCases.toLocaleString("en-US")} SQL</span>
            <span className={isDarkHeroMode ? "text-white/25" : "text-slate-300"}>
              ·
            </span>
            <span
              className={`font-semibold ${
                isDarkHeroMode ? "text-[#F8FAFC]" : "text-[#1D4ED8]"
              }`}
            >
              SubQ Savant 1.4
            </span>
          </div>

          <Link
            href="/live"
            className="pc-btn-luminous rounded-full px-4 py-1.5 text-[13px] font-semibold group"
          >
            <span>Run Live</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <div className="flex md:hidden items-center gap-2">
          <span
            className="inline-flex h-2 w-2 rounded-full bg-[#047857]"
            title={`Oracle: ${oracleCases.toLocaleString("en-US")} SQL`}
          />
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
              isDarkHeroMode
                ? "border-white/15 bg-[#0B101B]/80 text-white backdrop-blur-md"
                : "border-[#E4E4E7] bg-white text-[#09090B]"
            }`}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div
          className={`md:hidden mt-2 mx-4 rounded-2xl border px-4 py-4 space-y-2 shadow-xl ${
            isDarkHeroMode
              ? "border-white/15 bg-[#0B101B]/95 backdrop-blur-xl text-white"
              : "border-[#E4E4E7] bg-white text-[#09090B]"
          }`}
        >
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium ${
                  isDarkHeroMode
                    ? active
                      ? "bg-white/10 text-white font-semibold"
                      : "text-[#CBD5E1] hover:bg-white/5"
                    : active
                      ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold border border-[#BFDBFE]"
                      : "text-[#3F3F46] hover:bg-[#F4F4F5]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div
            className={`pt-3 mt-1 border-t flex items-center justify-between text-xs font-mono ${
              isDarkHeroMode
                ? "border-white/10 text-[#94A3B8]"
                : "border-[#E4E4E7] text-[#71717A]"
            }`}
          >
            <span>Oracle: {oracleCases.toLocaleString("en-US")} SQL</span>
            <Link
              href="/live"
              className="rounded-full bg-[#1D4ED8] px-3 py-1 font-sans text-xs font-semibold text-white"
            >
              Run Live
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
