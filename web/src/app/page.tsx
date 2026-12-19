import React from "react";
import { loadBenchmarkServer } from "@/lib/benchmark-server";
import { PrecogLanding } from "@/components/PrecogLanding";

export default function HomePage() {
  const data = loadBenchmarkServer();
  return <PrecogLanding data={data} />;
}
