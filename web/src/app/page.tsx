import React from "react";
import { loadBenchmarkServer } from "@/lib/benchmark-server";
import { PrecogWorkbench } from "@/components/PrecogWorkbench";

export default function HomePage() {
  const data = loadBenchmarkServer();
  return <PrecogWorkbench data={data} />;
}
