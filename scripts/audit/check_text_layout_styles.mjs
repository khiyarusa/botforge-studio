#!/usr/bin/env node
// Stage 64 CI guard: keeps vertical-letter CSS roots out of app/package styles.
// `overflow-wrap: anywhere` is allowed only for code/pre blocks with an
// explicit `/* allowlist: ... */` comment on the preceding lines.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const roots = [join(root, "apps"), join(root, "packages")];
const violations = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist" || entry === "target") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (entry.endsWith(".css")) inspect(full);
  }
}

function inspect(file) {
  const text = readFileSync(file, "utf8");
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    const where = `${relative(root, file)}:${index + 1}`;
    const code = line.replace(/\/\*.*?\*\//g, "");
    if (/writing-mode:\s*vertical-/.test(code)) {
      violations.push(`${where} forbidden writing-mode: vertical-*`);
    }
    if (/word-break:\s*break-all/.test(code)) {
      violations.push(`${where} forbidden word-break: break-all`);
    }
    if (/overflow-wrap:\s*anywhere/.test(code)) {
      const nearby = lines.slice(Math.max(0, index - 4), index).join("\n");
      if (!nearby.includes("allowlist:")) {
        violations.push(`${where} overflow-wrap: anywhere needs an allowlist comment`);
      }
    }
  });
}

for (const dir of roots) walk(dir);
if (violations.length > 0) {
  console.error(`Text layout style violations:\n${violations.join("\n")}`);
  process.exit(1);
}
console.log(JSON.stringify({ passed: true, roots: roots.map((item) => relative(root, item)) }));
