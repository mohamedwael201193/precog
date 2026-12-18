import fs from "fs";
import path from "path";
import { BenchmarkData, BenchmarkDataSchema } from "./types";

export function loadBenchmarkServer(): BenchmarkData {
  const filePath = path.join(process.cwd(), "public", "data", "benchmark.json");
  const raw = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  return BenchmarkDataSchema.parse(raw);
}
