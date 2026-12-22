#!/usr/bin/env node
// Release smoke: fresh onboarding welcome project -> validate -> simulate /start
// -> run scenario tests -> export Python, TypeScript and Rust. Runs in CI on
// Linux and on the clean Windows build runner.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const outIndex = process.argv.indexOf("--out");
const outPath =
  outIndex >= 0 ? resolve(root, process.argv[outIndex + 1] ?? "release-smoke-report.json") : null;
const cli = join(root, "scripts/cli/botforge.mjs");
const temp = mkdtempSync(join(tmpdir(), "botforge-release-smoke-"));

function runCli(args) {
  const output = execFileSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const parsed = JSON.parse(output);
  if (parsed.ok !== true) {
    throw new Error(`CLI failed: botforge ${args.join(" ")}: ${output.slice(0, 400)}`);
  }
  return parsed;
}

function countFiles(dir) {
  let count = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) count += countFiles(full);
    else if (statSync(full).size > 0) count += 1;
  }
  return count;
}

const checks = [];
try {
  const validate = runCli(["validate", "fixtures/ir/valid-welcome.json"]);
  checks.push({ step: "validate", ok: validate.valid === true });

  const simulate = runCli([
    "simulate",
    "fixtures/templates/welcome.json",
    "--input",
    "/start",
    "--expect",
    "Welcome",
  ]);
  checks.push({ step: "simulate-onboarding-welcome", ok: simulate.ok === true });

  const scenario = runCli(["test", "fixtures/project/welcome-tests.botforge"]);
  checks.push({ step: "scenario-tests", ok: scenario.ok === true });

  const exported = {};
  const expectedFiles = {
    python: ["welcome_bot/main.py", "requirements.lock", "tests/test_bot.py", "sbom.cdx.json"],
    typescript: ["package.json", "package-lock.json", "welcome_bot/main.ts", "sbom.cdx.json"],
    rust: ["Cargo.toml", "Cargo.lock", "src/lib.rs", "sbom.cdx.json"],
  };
  for (const language of ["python", "typescript", "rust"]) {
    const outDir = join(temp, language);
    mkdirSync(outDir, { recursive: true });
    const result = runCli([
      "export",
      "fixtures/templates/welcome.json",
      "--language",
      language,
      "--out",
      outDir,
    ]);
    for (const file of expectedFiles[language]) {
      if (!existsSync(join(outDir, file))) {
        throw new Error(`Missing ${language} export file ${file}`);
      }
    }
    const fileCount = countFiles(outDir);
    const combined = readFileSync(join(outDir, expectedFiles[language][0]), "utf8");
    if (combined.length < 100) throw new Error(`Export ${language} looks too small`);
    exported[language] = { files: fileCount, ok: result.ok === true };
  }
  checks.push({ step: "export-python-typescript-rust", ok: true });
  if (checks.some((check) => !check.ok)) throw new Error("Release smoke check failed");
  const report = {
    ok: true,
    generatedAt: new Date().toISOString(),
    onboardingFlow: "welcome template /start -> Welcome",
    checks,
    exported,
    platform: process.platform,
    node: process.version,
  };
  if (outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
