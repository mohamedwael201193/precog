import React from "react";
import { loadBenchmarkServer } from "@/lib/benchmark-server";
import { DocsClient } from "@/components/DocsClient";

export const metadata = {
  title: "Docs & Reproducibility — PRECOG",
  description:
    "PRECOG system architecture, corpus SHA-256 holdout discipline, DEEP stratum rules, zero-key verification CLI, and live proxy API contract.",
};

export default function DocsPage() {
  const data = loadBenchmarkServer();
  return <DocsClient data={data} />;
}
