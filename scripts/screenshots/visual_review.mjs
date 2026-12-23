#!/usr/bin/env node
// Visual QA gate: records SHA-256 for every committed screenshot and requires a
// human review manifest before changed pixels can be accepted.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const shotsDir = join(root, "docs/screenshots");
const manifestPath = join(root, "docs/review/v5/screenshots.sha256.json");
const approve = process.argv.includes("--approve");
const files = readdirSync(shotsDir)
  .filter((name) => name.endsWith(".png"))
  .sort();
const hashes = {};
for (const name of files) {
  hashes[name] = createHash("sha256")
    .update(readFileSync(join(shotsDir, name)))
    .digest("hex");
}
const current = { format: "botforge.screenshot-hashes.v5", count: files.length, hashes };
if (approve) {
  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`Approved ${files.length} screenshots -> ${manifestPath}`);
} else {
  if (!existsSync(manifestPath)) {
    console.error("Missing review manifest. Run with --approve after human review.");
    process.exit(1);
  }
  const approved = JSON.parse(readFileSync(manifestPath, "utf8"));
  const diffs = [];
  for (const name of files) {
    if (approved.hashes?.[name] !== hashes[name]) diffs.push(name);
  }
  if (diffs.length > 0) {
    console.error(`Screenshots changed without review approval: ${diffs.join(", ")}`);
    process.exit(1);
  }
  console.log(`Visual review manifest matches ${files.length} committed screenshots.`);
}
