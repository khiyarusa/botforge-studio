#!/usr/bin/env node
// Stage 56 CI gate: tightened v5 budgets for open/validate/virtualization,
// bundle gzip, and weak-system profile report.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const root = process.cwd();
const failures = [];
const budgets = {
  coldStartMs: 1500,
  projectOpen500Ms: 300,
  projectOpen2000Ms: 900,
  validate2000Ms: 900,
  idleRamMb: 160,
  installerMb: 14,
  totalJsGzipBytes: 500 * 1024,
  entryJsGzipBytes: 168 * 1024,
};

const reportPath = join(root, "docs/bench/v5-performance-report.json");
if (!existsSync(reportPath)) failures.push("missing docs/bench/v5-performance-report.json");
let report = null;
if (existsSync(reportPath)) {
  report = JSON.parse(readFileSync(reportPath, "utf8"));
  if (report.projectOpen500Ms > budgets.projectOpen500Ms)
    failures.push(`projectOpen500Ms ${report.projectOpen500Ms} > ${budgets.projectOpen500Ms}`);
  if (report.projectOpen2000Ms > budgets.projectOpen2000Ms)
    failures.push(`projectOpen2000Ms ${report.projectOpen2000Ms} > ${budgets.projectOpen2000Ms}`);
  if (report.validate2000Ms > budgets.validate2000Ms)
    failures.push(`validate2000Ms ${report.validate2000Ms} > ${budgets.validate2000Ms}`);
  if (report.stressBlocks < 2000) failures.push(`stressBlocks ${report.stressBlocks} < 2000`);
  if (report.stressTables < 50) failures.push(`stressTables ${report.stressTables} < 50`);
  if (!(report.visibleTopLevels < 500))
    failures.push(`visibleTopLevels ${report.visibleTopLevels} not virtualized`);
  if (JSON.stringify(report.budgets) !== JSON.stringify({ ...report.budgets, ...budgets })) {
    // verify each key so older reports cannot relax gates
    for (const [key, value] of Object.entries(budgets)) {
      if (report.budgets?.[key] !== value)
        failures.push(`report budget ${key}=${report.budgets?.[key]} != ${value}`);
    }
  }
}

const weakPath = join(root, "docs/bench/v5-weak-profile-report.json");
if (!existsSync(weakPath)) failures.push("missing docs/bench/v5-weak-profile-report.json");
let weak = null;
if (existsSync(weakPath)) {
  weak = JSON.parse(readFileSync(weakPath, "utf8"));
  if (weak.passed !== true) failures.push("weak profile did not pass");
  if (!(weak.idleRamMb <= budgets.idleRamMb))
    failures.push(`idleRamMb ${weak.idleRamMb} > ${budgets.idleRamMb}`);
  if (weak.cpuThrottle < 4) failures.push(`weak profile cpuThrottle ${weak.cpuThrottle} < 4`);
  if (weak.offline !== true) failures.push("weak profile must prove offline core flow");
}

const dist = join(root, "apps/studio/dist/assets");
if (!existsSync(dist)) failures.push("missing apps/studio/dist (run build first)");
let totalJsGzipBytes = 0;
let entryJsGzipBytes = 0;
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
  if (totalJsGzipBytes > budgets.totalJsGzipBytes)
    failures.push(`totalJsGzipBytes ${totalJsGzipBytes} > ${budgets.totalJsGzipBytes}`);
  if (entryJsGzipBytes > budgets.entryJsGzipBytes)
    failures.push(`entryJsGzipBytes ${entryJsGzipBytes} > ${budgets.entryJsGzipBytes}`);
  if (chunks < 8) failures.push(`expected lazy chunks >= 8, found ${chunks}`);
}
console.log(
  JSON.stringify(
    {
      ok: failures.length === 0,
      chunks,
      entryJsGzipBytes,
      totalJsGzipBytes,
      measured: report
        ? {
            projectOpen500Ms: report.projectOpen500Ms,
            projectOpen2000Ms: report.projectOpen2000Ms,
            validate2000Ms: report.validate2000Ms,
            virtualizationMs: report.virtualizationMs,
            visibleTopLevels: report.visibleTopLevels,
          }
        : null,
      weak,
      budgets,
      failures,
    },
    null,
    2,
  ),
);
if (failures.length > 0) process.exit(1);
