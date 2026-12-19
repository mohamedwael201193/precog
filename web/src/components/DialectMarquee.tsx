"use client";

import React from "react";

const DIALECT_LOGOS = [
  "Postgres",
  "Snowflake",
  "Spark",
  "DuckDB",
  "ClickHouse",
  "Presto",
  "Trino",
  "Athena",
  "Redshift",
  "TSQL",
  "MySQL",
  "SQLite",
  "Oracle",
  "Databricks",
  "Doris",
  "Hive",
  "Teradata",
  "Exasol",
  "StarRocks",
  "Materialize",
  "Dremio",
  "Fabric",
  "Druid",
  "RisingWave",
] as const;

export function DialectMarquee() {
  return (
    <section
      aria-label="Verified SQL Dialects"
      className="relative overflow-hidden border-b border-[#E5E5E5] bg-[#FFFFFF] py-8"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <p className="mb-5 text-center font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#4A5565] pc-num">
          VERIFIED ACROSS 31 PRODUCTION SQL DIALECTS · 18,069 DETERMINISTIC BEHAVIORS
        </p>
      </div>

      {/* Edge fade masks */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-[#FFFFFF] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-[#FFFFFF] to-transparent"
        />

        <div className="pc-marquee-track items-center gap-10 py-1">
          {[...DIALECT_LOGOS, ...DIALECT_LOGOS].map((dialect, idx) => (
            <div
              key={`${dialect}-${idx}`}
              className="inline-flex shrink-0 items-center gap-2.5 text-[#364153] opacity-85 hover:opacity-100 hover:text-[#000000] transition-opacity"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="2"
                  y="2"
                  width="12"
                  height="12"
                  rx="2.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <circle cx="8" cy="8" r="2" fill="currentColor" />
              </svg>
              <span className="font-display text-[15px] font-semibold tracking-[-0.01em] whitespace-nowrap">
                {dialect}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
