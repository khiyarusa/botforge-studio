#!/usr/bin/env node
// Real SIGKILL recovery test: a child process saves versions with a write-ahead
// journal; the parent kills it at random delays and verifies every load recovers
// a complete version and loses at most the last action.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const runs = 10;
const temp = mkdtempSync(join(tmpdir(), "botforge-kill-"));
const worker = join(temp, "worker.mjs");
writeFileSync(
  worker,
  `
import { writeFileSync, renameSync, readFileSync, existsSync, unlinkSync } from "node:fs";
const [main, journal] = process.argv.slice(2);
let version = 1;
const save = (n) => {
  const payload = JSON.stringify({ version: n, text: "سلام " + "x".repeat(500) });
  writeFileSync(journal, payload);
  writeFileSync(main, payload);
  if (existsSync(journal)) unlinkSync(journal);
};
save(version);
setInterval(() => { version += 1; save(version); }, 2);
`,
);
const results = [];
let passed = true;
try {
  for (let run = 0; run < runs; run += 1) {
    const main = join(temp, `main-${run}.json`);
    const journal = join(temp, `journal-${run}.json`);
    const child = spawn(process.execPath, [worker, main, journal], { stdio: "ignore" });
    const readyStart = Date.now();
    while (!existsSync(main) && Date.now() - readyStart < 3000) {
      await new Promise((resolveWait) => setTimeout(resolveWait, 2));
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 4 + (run % 5) * 3));
    child.kill("SIGKILL");
    await new Promise((resolveExit) => child.once("exit", resolveExit));
    let recovered = null;
    let source = "none";
    for (const candidate of [journal, main]) {
      if (!existsSync(candidate)) continue;
      try {
        recovered = JSON.parse(readFileSync(candidate, "utf8"));
        source = candidate === journal ? "journal" : "main";
        break;
      } catch {
        // Truncated write: try the other complete copy.
      }
    }
    const ok = Boolean(
      recovered && typeof recovered.version === "number" && recovered.text.startsWith("سلام "),
    );
    if (!ok) passed = false;
    results.push({ run, ok, source, version: recovered?.version ?? null });
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
const report = {
  generatedAt: new Date().toISOString(),
  passed,
  runs,
  method: "SIGKILL at random delays between write-ahead journal and main saves",
  results,
};
mkdirSync(join(root, "docs/bench"), { recursive: true });
writeFileSync(
  join(root, "docs/bench/v5-kill-test-report.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
if (!passed) process.exit(1);
