#!/usr/bin/env node
// Offline repository audit: TODO/FIXME triage, error-path coverage, license inventory and secret scan.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const check = process.argv.includes("--check");
const skippedDirs = new Set([
  "node_modules",
  ".git",
  "target",
  "dist",
  ".pnpm-store",
  "coverage",
  "artifacts",
]);

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    if (skippedDirs.has(name)) continue;
    const full = join(dir, name);
    const stats = statSync(full);
    if (stats.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const files = walk(root).filter((file) =>
  /\.(ts|tsx|js|jsx|mjs|rs|json|css|md|yml|yaml)$/.test(file),
);
const todoPattern = /(?:\/\/|#|\/\*|\*)\s*(TODO|FIXME|HACK|XXX)\b/;
const todos = [];
const errorBoundaries = [];
const secretHits = [];
const secretPattern =
  /(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----)/;
for (const file of files) {
  const rel = relative(root, file).replaceAll("\\", "/");
  const text = readFileSync(file, "utf8");
  if (
    !rel.startsWith("docs/stages/") &&
    !rel.startsWith(".opencode/") &&
    !rel.includes("repo_audit.mjs")
  ) {
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      if (todoPattern.test(line)) {
        todos.push({ file: rel, line: index + 1, text: line.trim().slice(0, 160) });
      }
    }
  }
  if (
    secretPattern.test(text) &&
    !rel.includes("workflows/") &&
    !rel.includes("docs/templates/ci.yml")
  ) {
    secretHits.push(rel);
  }
  if (
    rel.startsWith("apps/studio/src/") &&
    !rel.includes(".test.") &&
    text.includes("throw new Error(")
  ) {
    errorBoundaries.push(rel);
  }
}

function scanLicenses() {
  const pnpmDir = join(root, "node_modules/.pnpm");
  const licenses = new Map();
  const missing = [];
  const denied = [];
  if (!existsSync(pnpmDir)) return { total: 0, licenses: [], missing, denied };
  for (const entry of readdirSync(pnpmDir)) {
    if (!entry.startsWith("@") && entry.includes("@")) {
      // package@version folder
    }
    const inner = join(pnpmDir, entry, "node_modules");
    if (!existsSync(inner)) continue;
    for (const name of readdirSync(inner)) {
      if (name.startsWith(".")) continue;
      const candidates = name.startsWith("@")
        ? readdirSync(join(inner, name)).map((child) => [
            join(name, child),
            join(inner, name, child),
          ])
        : [[name, join(inner, name)]];
      for (const [pkgName, pkgDir] of candidates) {
        const pkgJson = join(pkgDir, "package.json");
        if (!existsSync(pkgJson)) continue;
        if (licenses.has(pkgName)) continue;
        try {
          const pkg = JSON.parse(readFileSync(pkgJson, "utf8"));
          const license = typeof pkg.license === "string" ? pkg.license : "UNKNOWN";
          licenses.set(pkgName, license);
          if (license === "UNKNOWN") missing.push(pkgName);
          if (/\b(AGPL|GPL-3|GPL-2|SSPL)\b/i.test(license) && !/LGPL/i.test(license))
            denied.push(`${pkgName}: ${license}`);
        } catch {
          missing.push(pkgName);
        }
      }
    }
  }
  const counts = new Map();
  for (const license of licenses.values()) counts.set(license, (counts.get(license) ?? 0) + 1);
  return {
    total: licenses.size,
    licenses: [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([license, count]) => ({ license, count })),
    missing: [...new Set(missing)].sort(),
    denied: [...new Set(denied)].sort(),
  };
}

const licenseReport = scanLicenses();
const workspacePackages = [
  "package.json",
  "apps/studio/package.json",
  "packages/blocks/package.json",
  "packages/ui/package.json",
].map((path) => {
  const pkg = JSON.parse(readFileSync(join(root, path), "utf8"));
  return { path, name: pkg.name, version: pkg.version, license: pkg.license ?? "UNKNOWN" };
});
const errorCatalogSource = readFileSync(join(root, "apps/studio/src/errors/catalog.ts"), "utf8");
const catalogCodes = [...errorCatalogSource.matchAll(/entry\(\s*"([^"]+)"/g)].map(
  (match) => match[1],
);
const report = {
  generatedAt: new Date().toISOString(),
  scannedFiles: files.length,
  todoFixme: todos,
  filesWithInternalThrows: errorBoundaries,
  secretHits,
  workspacePackages,
  nodeLicenses: licenseReport,
  errorCatalogManualEntries: new Set(catalogCodes).size,
  errorBoundaryPresent: existsSync(join(root, "apps/studio/src/errors/ErrorBoundary.tsx")),
  nightlyFuzzWorkflow: existsSync(join(root, ".github/workflows/nightly-fuzz.yml")),
};
console.log(JSON.stringify(report, null, 2));
if (check) {
  const failures = [];
  if (todos.length > 0) failures.push(`unresolved TODO/FIXME markers: ${todos.length}`);
  if (secretHits.length > 0) failures.push(`possible secrets: ${secretHits.join(", ")}`);
  if (licenseReport.denied.length > 0)
    failures.push(`denied licenses: ${licenseReport.denied.join(", ")}`);
  if (workspacePackages.some((pkg) => pkg.license === "UNKNOWN"))
    failures.push("workspace package without license");
  if (!report.errorBoundaryPresent) failures.push("missing ErrorBoundary");
  if (!report.nightlyFuzzWorkflow) failures.push("missing nightly fuzz workflow");
  if (failures.length > 0) {
    console.error("AUDIT CHECK FAILED: " + failures.join("; "));
    process.exit(1);
  }
}
