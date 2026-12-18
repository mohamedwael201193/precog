import React from "react";
import { loadBenchmarkServer } from "@/lib/benchmark-server";
import { LiveLabClient } from "@/components/LiveLabClient";

export const metadata = {
  title: "Live Lab — PRECOG",
  description:
    "Run live AST operator swaps or reverse BACKTRACE localization against SubQ Savant 1.4 and the 18,069-SQL deterministic oracle.",
};

export default function LivePage() {
  const data = loadBenchmarkServer();
  return <LiveLabClient data={data} />;
}
