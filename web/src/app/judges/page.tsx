import React from "react";
import { loadBenchmarkServer } from "@/lib/benchmark-server";
import { loadExtendedDataServer } from "@/lib/extended-data";
import { JudgesLedgerClient } from "@/components/JudgesLedgerClient";

export const metadata = {
  title: "Judges Proof Ledger — PRECOG",
  description:
    "Complete 5-arm ablation table, 13/13 mutant parity, exact McNemar significance, honest failure autopsy, and downloadable raw Savant 1.4 receipts.",
};

export default function JudgesPage() {
  const data = loadBenchmarkServer();
  const extended = loadExtendedDataServer();
  return <JudgesLedgerClient data={data} extended={extended} />;
}
