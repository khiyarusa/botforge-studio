#!/usr/bin/env node
// Checks built frontend bundle budgets and prints a JSON summary for CI trend tracking.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const root = process.cwd();
const dist = join(root, "apps/studio/dist");
const assets = join(dist, "assets");
const budgets = {
  totalJsGzip: 500 * 1024,
  entryJsGzip: 200 * 1024,
  totalCssGzip: 35 * 1024,
  largestChunkRaw: 1200 * 1024,
};

if (!existsSync(join(dist, "index.html")) || !existsSync(assets)) {
  console.error("Missing apps/studio/dist. Run pnpm build first.");
  process.exit(1);
}
const html = readFileSync(join(dist, "index.html"), "utf8");
const entryMatch = html.match(/src="\/assets\/([^"]+\.js)"/);
const entryName = entryMatch?.[1] ?? null;
const files = readdirSync(assets).filter((name) => /\.(js|css)$/.test(name));
let totalJs = 0;
let totalJsGzip = 0;
let totalCss = 0;
let totalCssGzip = 0;
let largestChunkRaw = 0;
let largestChunk = "";
let entryJsGzip = 0;
for (const name of files) {
  const raw = readFileSync(join(assets, name));
  const gz = gzipSync(raw).length;
  if (name.endsWith(".js")) {
    totalJs += raw.length;
    totalJsGzip += gz;
    if (raw.length > largestChunkRaw) {
      largestChunkRaw = raw.length;
      largestChunk = name;
    }
    if (entryName && name === entryName) {
      entryJsGzip = gz;
    }
  } else {
    totalCss += raw.length;
    totalCssGzip += gz;
  }
}
const result = {
  generatedAt: new Date().toISOString(),
  entry: entryName,
  chunks: files.length,
  totalJsRaw: totalJs,
  totalJsGzip,
  entryJsGzip,
  totalCssRaw: totalCss,
  totalCssGzip,
  largestChunk,
  largestChunkRaw,
  budgets,
};
console.log(JSON.stringify(result, null, 2));
const failures = [];
if (totalJsGzip > budgets.totalJsGzip)
  failures.push(`totalJsGzip ${totalJsGzip} > ${budgets.totalJsGzip}`);
if (entryName && entryJsGzip > budgets.entryJsGzip)
  failures.push(`entryJsGzip ${entryJsGzip} > ${budgets.entryJsGzip}`);
if (totalCssGzip > budgets.totalCssGzip)
  failures.push(`totalCssGzip ${totalCssGzip} > ${budgets.totalCssGzip}`);
if (largestChunkRaw > budgets.largestChunkRaw)
  failures.push(`largestChunkRaw ${largestChunkRaw} > ${budgets.largestChunkRaw}`);
if (failures.length > 0) {
  console.error("FRONTEND BUDGET FAILURES: " + failures.join("; "));
  process.exit(1);
}
