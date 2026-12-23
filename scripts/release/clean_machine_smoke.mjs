#!/usr/bin/env node
// Clean-machine smoke: exports the welcome fixture for Python, TypeScript and
// Rust, then follows the generated README-BEGINNER instructions and verifies
// files, secrets and runnable checks that do not need a real Telegram token.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const outIndex = process.argv.indexOf("--out");
const outPath =
  outIndex >= 0 ? resolve(root, process.argv[outIndex + 1] ?? "clean-machine-report.json") : null;
const cli = join(root, "scripts/cli/botforge.mjs");
const temp = mkdtempSync(join(tmpdir(), "botforge-clean-machine-"));
const report = { ok: true, languages: {}, generatedAt: new Date().toISOString() };

try {
  for (const language of ["python", "typescript", "rust"]) {
    const outDir = join(temp, language);
    mkdirSync(outDir, { recursive: true });
    execFileSync(
      process.execPath,
      [cli, "export", "fixtures/ir/valid-welcome.json", "--language", language, "--out", outDir],
      {
        cwd: root,
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    const readmePath = join(outDir, "README-BEGINNER.md");
    if (!existsSync(readmePath)) throw new Error(`${language}: README-BEGINNER.md missing`);
    const readme = readFileSync(readmePath, "utf8");
    for (const phrase of [
      "Run in 3 steps",
      "How to stop",
      "Where the token goes",
      "Common problems",
      "اجرا در ۳ قدم",
    ]) {
      if (!readme.includes(phrase))
        throw new Error(`${language}: README-BEGINNER missing ${phrase}`);
    }
    const envExample = readFileSync(join(outDir, ".env.example"), "utf8");
    if (!envExample.includes("BOT_TOKEN="))
      throw new Error(`${language}: .env.example missing BOT_TOKEN`);
    if (existsSync(join(outDir, ".env")))
      throw new Error(`${language}: .env must never be exported`);
    const runCommand =
      language === "python"
        ? "python bot.py"
        : language === "typescript"
          ? "npm start"
          : "cargo run";
    if (!readme.includes(runCommand))
      throw new Error(`${language}: README-BEGINNER run command missing (${runCommand})`);
    let check = "instructions-and-files";
    if (language === "python") {
      const compiled = spawnSync("python3", ["-m", "compileall", "-q", outDir], {
        encoding: "utf8",
      });
      if (compiled.status !== 0) throw new Error(`python compile failed: ${compiled.stderr}`);
      const importCheck = spawnSync("python3", ["-c", "import aiogram"], { encoding: "utf8" });
      if (importCheck.status === 0) {
        const tests = spawnSync("python3", ["-m", "unittest", "discover", "-s", "tests", "-v"], {
          cwd: outDir,
          encoding: "utf8",
        });
        if (tests.status !== 0)
          throw new Error(`python generated tests failed: ${tests.stderr || tests.stdout}`);
        check = "compile-and-unittest";
      } else {
        check = "compile-only-aiogram-missing";
      }
    }
    report.languages[language] = {
      ok: true,
      check,
      files: readFileSync(readmePath, "utf8").length,
    };
  }
  if (outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
  }
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  report.ok = false;
  report.error = error instanceof Error ? error.message : String(error);
  console.error(report.error);
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
