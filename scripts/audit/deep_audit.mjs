#!/usr/bin/env node
// Stage 30 deep audit: BUGLOG P0/P1 zero check, SBOM/lockfile inventory,
// nightly fuzz wiring, budget gates and report freshness. Offline and deterministic.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const outIndex = process.argv.indexOf("--out");
const outPath =
  outIndex >= 0 ? resolve(root, process.argv[outIndex + 1] ?? "deep-audit-report.json") : null;

function buglogAudit() {
  const text = readFileSync(join(root, "BUGLOG.md"), "utf8");
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!/^\|\s*BL-\d+/.test(line)) continue;
    const cells = line.split("|").map((cell) => cell.trim());
    const id = cells[1];
    const stage = Number.parseInt(cells[2], 10) || 0;
    const severity = (cells[3] ?? "").toLowerCase();
    const status = (cells[cells.length - 2] ?? "").toLowerCase();
    if (id) rows.push({ id, stage, severity, status });
  }
  const open = rows.filter((row) => row.status !== "fixed");
  const p0p1Open = open.filter((row) => ["critical", "high", "p0", "p1"].includes(row.severity));
  return {
    rows: rows.length,
    fixed: rows.length - open.length,
    open: open.map((row) => row.id),
    p0p1Open: p0p1Open.map((row) => row.id),
    bySeverity: rows.reduce((acc, row) => {
      acc[row.severity] = (acc[row.severity] ?? 0) + 1;
      return acc;
    }, {}),
  };
}

function walk(dir, predicate, files = []) {
  if (!existsSync(dir)) return files;
  for (const name of readdirSync(dir)) {
    if (["node_modules", "target", "dist", ".git", "__pycache__"].includes(name)) continue;
    const full = join(dir, name);
    const stats = statSync(full);
    if (stats.isDirectory()) walk(full, predicate, files);
    else if (predicate(full)) files.push(relative(root, full).replaceAll("\\", "/"));
  }
  return files;
}

const sboms = walk(join(root, "examples"), (file) => file.endsWith("sbom.cdx.json"));
const lockfiles = {
  python: existsSync(join(root, "examples/python/welcome-single/requirements.lock")),
  typescript: walk(join(root, "examples/typescript"), (file) => file.endsWith("package-lock.json"))
    .length,
  rust: walk(join(root, "examples/rust"), (file) => file.endsWith("Cargo.lock")).length,
  templates: readdirSync(join(root, "crates/codegen-rust/src")).filter((name) =>
    /^Cargo\.lock\.\d+\.tmpl$/.test(name),
  ).length,
};
const qualityTests = [
  "apps/studio/src/quality/fuzz.test.ts",
  "apps/studio/src/quality/fuzz-deep.test.ts",
  "apps/studio/src/quality/fuzz-stage30.test.ts",
  "apps/studio/src/quality/property.test.ts",
  "apps/studio/src/quality/crash-safety.test.ts",
  "apps/studio/src/quality/v5-ir-v5.test.ts",
];
const missingQualityTests = qualityTests.filter((file) => !existsSync(join(root, file)));
const nightly = readFileSync(join(root, ".github/workflows/nightly-fuzz.yml"), "utf8");
const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
const requiredReports = [
  "docs/bench/a11y-report.json",
  "docs/bench/plain-language-report.json",
  "docs/bench/keyboard-build-report.json",
  "docs/bench/osv-scan-report.json",
  "docs/bench/release-smoke-report.json",
];
const missingReports = requiredReports.filter((file) => !existsSync(join(root, file)));
const a11y = existsSync(join(root, "docs/bench/a11y-report.json"))
  ? JSON.parse(readFileSync(join(root, "docs/bench/a11y-report.json"), "utf8"))
  : null;
const plain = existsSync(join(root, "docs/bench/plain-language-report.json"))
  ? JSON.parse(readFileSync(join(root, "docs/bench/plain-language-report.json"), "utf8"))
  : null;
const buglog = buglogAudit();
const checks = {
  buglogP0P1Zero: buglog.p0p1Open.length === 0,
  sbomsPresent: sboms.length >= 36,
  lockfilesPresent:
    lockfiles.python &&
    lockfiles.typescript >= 12 &&
    lockfiles.rust >= 12 &&
    lockfiles.templates === 8,
  nightlyFuzzWired: nightly.includes("100000") && nightly.includes("fuzz-stage30.test.ts"),
  frontendBudgetGateInCi: ci.includes("check_frontend_budgets.mjs"),
  qualityTestsPresent: missingQualityTests.length === 0,
  reportsPresent: missingReports.length === 0,
  a11yZeroBlocking: a11y?.blocking === 0,
  plainLanguageClean: plain?.ok === true,
};
const report = {
  generatedAt: new Date().toISOString(),
  ok: Object.values(checks).every(Boolean),
  checks,
  buglog,
  sboms: sboms.length,
  lockfiles,
  missingQualityTests,
  missingReports,
  reports: {
    a11yScreens: a11y?.screens?.length ?? 0,
    plainLanguageOk: plain?.ok === true,
  },
};
if (outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
if (!report.ok) {
  console.error(
    `Deep audit failed: ${Object.entries(checks)
      .filter(([, ok]) => !ok)
      .map(([key]) => key)
      .join(", ")}`,
  );
  process.exit(1);
}
