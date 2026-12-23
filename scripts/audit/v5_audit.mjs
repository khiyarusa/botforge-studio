#!/usr/bin/env node
// Stage 50 findings register gate: zero open P0/P1/P2 and IR v5 contract checks.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const register = readFileSync(join(root, "docs/audit/v5-findings.md"), "utf8");
const rows = register
  .split(/\r?\n/)
  .filter((line) => /^\|\s*V5-\d+/.test(line))
  .map((line) => line.split("|").map((cell) => cell.trim()))
  .map((cells) => ({ id: cells[1], severity: cells[2], status: cells[3] }));
const openBlocking = rows.filter(
  (row) =>
    !row.status.toLowerCase().startsWith("fixed") && ["P0", "P1", "P2"].includes(row.severity),
);
const tsTypes = readFileSync(join(root, "apps/studio/src/ir/types.ts"), "utf8");
const rustModel = readFileSync(join(root, "crates/ir/src/model.rs"), "utf8");
const checks = {
  registerPresent: rows.length >= 8,
  openBlockingZero: openBlocking.length === 0,
  typescriptIrVersion5: /IR_VERSION = 5/.test(tsTypes),
  rustIrVersion5: /IR_VERSION: u32 = 5/.test(rustModel),
  corpusPresent: existsSync(join(root, "fixtures/fuzz/v5-corpus.json")),
  goldenPresent: existsSync(join(root, "fixtures/golden/codegen-hashes.json")),
};
const report = {
  generatedAt: new Date().toISOString(),
  ok: Object.values(checks).every(Boolean),
  checks,
  findings: rows.length,
  openBlocking,
};
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
