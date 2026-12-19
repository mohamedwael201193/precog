import React from "react";
import { loadBenchmarkServer } from "@/lib/benchmark-server";
import { loadExtendedDataServer } from "@/lib/extended-data";
import { PrecogLanding } from "@/components/PrecogLanding";

export default function HomePage() {
  const data = loadBenchmarkServer();
  const extended = loadExtendedDataServer();
  return <PrecogLanding data={data} extended={extended} />;
}
