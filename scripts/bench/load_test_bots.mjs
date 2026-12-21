#!/usr/bin/env node
// Runs 1k and 10k synthetic updates against generated Python, TypeScript and
// Rust welcome bots and publishes wall time, CPU time and peak RSS.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}
const root = resolve(new URL("../..", import.meta.url).pathname);
const pythonDir = arg("--python-dir", "examples/python/welcome-single");
const tsEntry = arg("--ts-entry", "examples/typescript/welcome-single/dist/bot.js");
const rustRunner = arg("--rust-runner", "target/rust-export/debug/botforge-load-runner");
const outPath = arg("--out", "docs/bench/load-report.json");
const counts = (arg("--counts", "1000,10000") ?? "1000,10000")
  .split(",")
  .map((value) => Number(value.trim()))
  .filter((value) => Number.isInteger(value) && value > 0);

const results = [];
for (const count of counts) {
  for (const [backend, command, args] of [
    [
      "python",
      "python3",
      [resolve(root, "scripts/bench/load_python.py"), resolve(root, pythonDir), String(count)],
    ],
    [
      "typescript",
      "node",
      [resolve(root, "scripts/bench/load_ts.mjs"), resolve(root, tsEntry), String(count)],
    ],
    ["rust", resolve(root, rustRunner), [String(count)]],
  ]) {
    const raw = execFileSync(command, args, {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    }).trim();
    const line = raw.split("\n").filter(Boolean).at(-1);
    const parsed = JSON.parse(line);
    if (parsed.messages !== count) {
      throw new Error(`${backend}: expected ${count} replies, got ${parsed.messages}`);
    }
    results.push(parsed);
    console.log(
      `${backend.padEnd(10)} ${String(count).padStart(5)} updates: ${parsed.wallMs} ms wall, ${parsed.cpuMs} ms cpu, ${parsed.peakRssKb} KB RSS`,
    );
  }
}
for (const entry of results) {
  if (entry.updates >= 10000 && entry.wallMs > 60_000) {
    throw new Error(`${entry.backend} 10k load budget exceeded: ${entry.wallMs} ms`);
  }
  if (entry.updates >= 1000 && entry.wallMs > 10_000) {
    throw new Error(`${entry.backend} 1k load budget exceeded: ${entry.wallMs} ms`);
  }
}
const report = {
  generatedAt: new Date().toISOString(),
  platform: process.platform,
  node: process.version,
  bots: {
    python: pythonDir,
    typescript: tsEntry,
    rust: rustRunner,
  },
  results,
};
const destination = resolve(root, outPath);
mkdirSync(dirname(destination), { recursive: true });
writeFileSync(destination, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Wrote ${outPath}`);
