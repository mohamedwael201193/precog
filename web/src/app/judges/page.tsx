import React from "react";
import { loadBenchmarkServer } from "@/lib/benchmark-server";
import { JudgesLedgerClient } from "@/components/JudgesLedgerClient";

export const metadata = {
  title: "Judges Proof Ledger — PRECOG",
  description:
    "Complete 5-arm ablation table, honest ties and misses, latency and prefix cache charts, and downloadable raw Savant 1.4 receipts.",
};

export default function JudgesPage() {
  const data = loadBenchmarkServer();
  return <JudgesLedgerClient data={data} />;
}
