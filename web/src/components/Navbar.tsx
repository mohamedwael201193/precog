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
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <header
      className={`${
        floating ? "fixed inset-x-0 top-0" : "sticky top-0"
      } z-50 transition-all duration-300 ${
        scrolled
          ? "py-2.5 bg-[#05070B]/80 backdrop-blur-xl border-b border-white/[0.08]"
          : floating
            ? "py-4 bg-transparent"
            : "py-3 bg-[#05070B]/85 backdrop-blur-xl border-b border-white/[0.08]"
      }`}
    >
      <div className="mx-auto flex max-w-[1360px] items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Brand lockup */}
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-full py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0B101B]/80 shadow-[0_0_20px_rgba(59,130,246,0.28)]">
            <PrecogMark size={19} />
          </span>
          <span className="font-sans text-[15px] font-bold tracking-[0.12em] text-white">
            PRECOG
          </span>
        </Link>

        {/* Centered Floating Frosted-Glass Pill */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-1 rounded-full border border-white/[0.14] bg-[#0B101B]/65 p-1 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]"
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
                  active
                    ? "bg-white text-[#05070B] font-semibold shadow-sm"
                    : "text-[#CBD5E1] hover:text-white hover:bg-white/[0.06]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right live telemetry pill + glowing CTA */}
        <div className="hidden md:flex items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#0B101B]/70 px-3 py-1.5 font-mono text-[11px] text-[#CBD5E1] backdrop-blur-xl pc-num">
            <span className="relative flex h-2 w-2 text-[#10B981] pc-pulse-dot">
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
            </span>
            <span>Oracle: {oracleCases.toLocaleString("en-US")} SQL</span>
            <span className="text-white/25">·</span>
            <span className="text-[#93C5FD] font-semibold">SubQ Savant 1.4</span>
          </div>

          <Link
            href="/live"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#3B82F6] px-4 py-1.5 text-[13px] font-semibold text-white shadow-[0_0_24px_rgba(59,130,246,0.55)] hover:bg-[#2563EB] transition-all"
          >
            <span>Run Live</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <div className="flex md:hidden items-center gap-2">
          <span
            className="relative flex h-2 w-2 text-[#10B981] pc-pulse-dot"
            title={`Oracle: ${oracleCases.toLocaleString("en-US")} SQL`}
          >
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
          </span>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#0B101B]/80 text-white backdrop-blur-md"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="md:hidden mt-2 mx-4 rounded-2xl border border-white/15 bg-[#0B101B]/95 backdrop-blur-xl px-4 py-4 space-y-2 shadow-2xl">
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
                  active
                    ? "bg-[#3B82F6]/20 text-[#93C5FD] border border-[#3B82F6]/40"
                    : "text-[#CBD5E1] hover:bg-white/5"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-3 mt-1 border-t border-white/10 flex items-center justify-between text-xs font-mono text-[#94A3B8]">
            <span>Oracle: {oracleCases.toLocaleString("en-US")} SQL</span>
            <Link
              href="/live"
              className="rounded-full bg-[#3B82F6] px-3 py-1 font-sans text-xs font-semibold text-white"
            >
              Run Live
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
