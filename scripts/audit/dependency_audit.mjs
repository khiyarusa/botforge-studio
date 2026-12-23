#!/usr/bin/env node
// Dependency inventory: license summary, workspace unused-dependency check and
// lockfile presence. Offline and deterministic for CI.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const workspaceManifests = [
  "package.json",
  "apps/studio/package.json",
  "packages/blocks/package.json",
  "packages/ui/package.json",
];

function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  if (!statSync(dir).isDirectory()) {
    files.push(dir);
    return files;
  }
  for (const name of readdirSync(dir)) {
    if (["node_modules", "target", "dist", ".git", "coverage"].includes(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, files);
    else if (/\.(ts|tsx|js|mjs|css)$/.test(name)) files.push(full);
  }
  return files;
}

const sourceFiles = walk(join(root, "apps/studio/src")).concat(
  walk(join(root, "packages/blocks/src")),
  walk(join(root, "packages/ui/src")),
  walk(join(root, "apps/studio/index.html")),
);
const allSource = sourceFiles.map((file) => readFileSync(file, "utf8")).join("\n");
const unused = [];
const packages = workspaceManifests.map((manifestPath) => {
  const pkg = JSON.parse(readFileSync(join(root, manifestPath), "utf8"));
  for (const name of Object.keys(pkg.dependencies ?? {})) {
    if (name.startsWith("@botforge/")) continue;
    if (
      !allSource.includes(`"${name}"`) &&
      !allSource.includes(`'${name}'`) &&
      !allSource.includes(`${name}/`)
    ) {
      unused.push({ manifest: manifestPath, dependency: name });
    }
  }
  return {
    manifest: manifestPath,
    name: pkg.name,
    version: pkg.version,
    license: pkg.license ?? "UNKNOWN",
  };
});

const licenseCounts = {};
const pnpmDir = join(root, "node_modules/.pnpm");
if (existsSync(pnpmDir)) {
  const seen = new Set();
  for (const entry of readdirSync(pnpmDir)) {
    const inner = join(pnpmDir, entry, "node_modules");
    if (!existsSync(inner)) continue;
    for (const name of readdirSync(inner)) {
      if (name.startsWith(".")) continue;
      const dirs = name.startsWith("@")
        ? readdirSync(join(inner, name)).map((child) => [
            join(name, child),
            join(inner, name, child),
          ])
        : [[name, join(inner, name)]];
      for (const [pkgName, pkgDir] of dirs) {
        if (seen.has(pkgName)) continue;
        const packageJson = join(pkgDir, "package.json");
        if (!existsSync(packageJson)) continue;
        try {
          const license = JSON.parse(readFileSync(packageJson, "utf8")).license ?? "UNKNOWN";
          licenseCounts[typeof license === "string" ? license : JSON.stringify(license)] =
            (licenseCounts[typeof license === "string" ? license : JSON.stringify(license)] ?? 0) +
            1;
          seen.add(pkgName);
        } catch {
          // ignore malformed transitive metadata
        }
      }
    }
  }
}

const lockfilePresent =
  existsSync(join(root, "pnpm-lock.yaml")) && existsSync(join(root, "Cargo.lock"));
const report = {
  generatedAt: new Date().toISOString(),
  ok: lockfilePresent && unused.length === 0 && packages.every((pkg) => pkg.license !== "UNKNOWN"),
  lockfilePresent,
  workspacePackages: packages,
  unusedDependencies: unused,
  nodeLicenseSummary: Object.entries(licenseCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([license, count]) => ({ license, count })),
};
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
