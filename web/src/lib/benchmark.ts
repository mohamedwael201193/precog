import { BenchmarkData, BenchmarkDataSchema } from "./types";

let cachedBenchmark: BenchmarkData | null = null;

export async function fetchBenchmarkData(): Promise<BenchmarkData> {
  if (cachedBenchmark) return cachedBenchmark;
  const res = await fetch("/data/benchmark.json", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to load /data/benchmark.json (${res.status})`);
  }
  const raw = await res.json();
  const parsed = BenchmarkDataSchema.parse(raw);
  cachedBenchmark = parsed;
  return parsed;
}

export function fmtPct(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return `${(val * 100).toFixed(digits)}%`;
}

export function fmtNum(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toLocaleString("en-US");
}

export function shortHash(hash: string | undefined, head = 12, tail = 7): string {
  if (!hash) return "—";
  if (hash.length <= head + tail + 3) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}
