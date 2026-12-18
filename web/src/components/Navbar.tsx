"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { PrecogMark } from "./PrecogMark";

interface NavbarProps {
  dark?: boolean;
  oracleCases?: number;
}

const NAV_LINKS = [
  { href: "/", label: "Workbench" },
  { href: "/live", label: "Live Lab" },
  { href: "/judges", label: "Judges" },
  { href: "/docs", label: "Docs" },
];

export function Navbar({ dark = false, oracleCases = 18069 }: NavbarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md ${
        dark
          ? "border-[#1E293B] bg-[#0B0F19]/90 text-[#F8FAFC]"
          : "border-[#E2E8F0] bg-[#F8F9FB]/90 text-[#0F172A]"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Brand lockup */}
        <Link
          href="/"
          className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pc-cobalt)] rounded-md py-1"
        >
          <PrecogMark size={24} />
          <span className="font-sans text-[15px] font-bold tracking-[0.08em]">
            PRECOG
          </span>
        </Link>

        {/* Center nav links (desktop) */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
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
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? dark
                      ? "bg-[#3B82F6]/15 text-[#60A5FA]"
                      : "bg-[#EFF6FF] text-[#1D4ED8]"
                    : dark
                      ? "text-[#94A3B8] hover:text-[#F8FAFC]"
                      : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right status + CTA */}
        <div className="hidden md:flex items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs pc-num ${
              dark
                ? "border-[#1E293B] bg-[#111827] text-[#CBD5E1]"
                : "border-[#E2E8F0] bg-white text-[#334155]"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[var(--pc-emerald)]" />
            <span>Oracle: {oracleCases.toLocaleString("en-US")} passing</span>
          </div>

          {dark ? (
            <Link
              href="/"
              className="rounded-lg border border-[#334155] bg-[#111827] px-3.5 py-1.5 text-sm font-medium text-[#F8FAFC] hover:border-[#60A5FA] transition-colors"
            >
              Back to workbench
            </Link>
          ) : (
            <Link
              href="/live"
              className="rounded-lg bg-[var(--pc-cobalt)] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
            >
              Try Live
            </Link>
          )}
        </div>

        {/* Mobile menu trigger */}
        <div className="flex md:hidden items-center gap-2">
          <span
            className="h-2 w-2 rounded-full bg-[var(--pc-emerald)]"
            title={`Oracle: ${oracleCases.toLocaleString("en-US")} passing`}
          />
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--pc-line)]"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div
          className={`md:hidden border-t px-4 py-4 space-y-2 ${
            dark
              ? "border-[#1E293B] bg-[#0B0F19]"
              : "border-[#E2E8F0] bg-white"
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
                className={`flex min-h-[44px] items-center rounded-lg px-3 text-base font-medium ${
                  active
                    ? dark
                      ? "bg-[#3B82F6]/15 text-[#60A5FA]"
                      : "bg-[#EFF6FF] text-[#1D4ED8]"
                    : dark
                      ? "text-[#CBD5E1]"
                      : "text-[#334155]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-2 border-t border-[var(--pc-line)] flex items-center justify-between text-xs font-mono text-[var(--pc-muted)]">
            <span>Oracle: {oracleCases.toLocaleString("en-US")} passing</span>
            <Link
              href={dark ? "/" : "/live"}
              className="font-sans font-semibold text-[var(--pc-cobalt-ink)]"
            >
              {dark ? "Workbench" : "Try Live"}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
