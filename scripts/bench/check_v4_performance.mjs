#!/usr/bin/env node
// Stage 45 CI gate: verifies bundle size and measured v4 performance budgets.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const root = process.cwd();
const failures = [];
const budgets = {
  coldStartMs: 2000,
  projectOpenMs: 1000,
  idleRamMb: 180,
  installerMb: 15,
  totalJsGzipBytes: 500 * 1024,
  entryJsGzipBytes: 200 * 1024,
};

const reportPath = join(root, "docs/bench/v4-performance-report.json");
if (!existsSync(reportPath)) {
  failures.push("missing docs/bench/v4-performance-report.json (run unit tests first)");
}
let report = null;
if (existsSync(reportPath)) {
  report = JSON.parse(readFileSync(reportPath, "utf8"));
  if (report.projectOpenMs > budgets.projectOpenMs) {
    failures.push(`projectOpenMs ${report.projectOpenMs} > ${budgets.projectOpenMs}`);
  }
  if (report.validate1000Ms > budgets.projectOpenMs) {
    failures.push(`validate1000Ms ${report.validate1000Ms} > ${budgets.projectOpenMs}`);
  }
  if (report.snapshotDiff500Ms > 500) {
    failures.push(`snapshotDiff500Ms ${report.snapshotDiff500Ms} > 500`);
  }
}

const dist = join(root, "apps/studio/dist/assets");
if (!existsSync(dist)) {
  failures.push("missing apps/studio/dist (run build first)");
}
let entryJsGzipBytes = 0;
let totalJsGzipBytes = 0;
let chunks = 0;
if (existsSync(dist)) {
  const html = readFileSync(join(root, "apps/studio/dist/index.html"), "utf8");
  const entry = html.match(/src="\/assets\/([^"]+\.js)"/)?.[1] ?? "";
  for (const name of readdirSync(dist).filter((file) => file.endsWith(".js"))) {
    chunks += 1;
    const gz = gzipSync(readFileSync(join(dist, name))).length;
    totalJsGzipBytes += gz;
    if (name === entry) entryJsGzipBytes = gz;
  }
  if (entryJsGzipBytes > budgets.entryJsGzipBytes) {
    failures.push(`entryJsGzipBytes ${entryJsGzipBytes} > ${budgets.entryJsGzipBytes}`);
  }
  if (totalJsGzipBytes > budgets.totalJsGzipBytes) {
    failures.push(`totalJsGzipBytes ${totalJsGzipBytes} > ${budgets.totalJsGzipBytes}`);
  }
  if (chunks < 6) {
    failures.push(`expected lazy panel chunks (>=6 JS chunks), found ${chunks}`);
  }
}

const summary = {
  ok: failures.length === 0,
  chunks,
  entryJsGzipBytes,
  totalJsGzipBytes,
  measured: report
    ? {
        projectOpenMs: report.projectOpenMs,
        validate1000Ms: report.validate1000Ms,
        snapshotDiff500Ms: report.snapshotDiff500Ms,
      }
    : null,
  budgets,
  failures,
};
console.log(JSON.stringify(summary, null, 2));
if (failures.length > 0) process.exit(1);
