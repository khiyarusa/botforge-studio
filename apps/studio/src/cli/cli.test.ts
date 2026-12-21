import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { runCli } from "./main";

function cli(args: string[]) {
  return runCli(args, repoRoot(), repoRoot());
}

function repoRoot(): string {
  const cwd = process.cwd();
  return existsSync(join(cwd, "scripts/cli/botforge.mjs")) ? cwd : resolve(cwd, "../..");
}

describe("stage 23 headless CLI", () => {
  it("validates valid and invalid projects with structured JSON exit codes", async () => {
    const valid = await cli(["validate", "fixtures/ir/valid-welcome.json"]);
    expect(valid.exitCode).toBe(0);
    expect(JSON.parse(valid.stdout)).toMatchObject({ ok: true, valid: true, diagnostics: [] });

    const invalid = await cli(["validate", "fixtures/ir/invalid-missing-input.json"]);
    expect(invalid.exitCode).toBe(1);
    const report = JSON.parse(invalid.stdout) as { valid: boolean; diagnostics: unknown[] };
    expect(report.valid).toBe(false);
    expect(report.diagnostics.length).toBeGreaterThan(0);

    const v1Project = await cli(["validate", "fixtures/project/v1-editor-only.botforge"]);
    expect(v1Project.exitCode).toBe(0);
    expect(JSON.parse(v1Project.stdout)).toMatchObject({
      ok: true,
      valid: true,
      projectFormatVersion: 3,
    });
  });

  it("simulates projects and checks --expect replies without a GUI", async () => {
    const ok = await cli([
      "simulate",
      "fixtures/templates/welcome.json",
      "--input",
      "/start",
      "--expect",
      "Welcome",
    ]);
    expect(ok.exitCode).toBe(0);
    expect(JSON.parse(ok.stdout)).toMatchObject({
      ok: true,
      matchedEvent: true,
      replies: ["Welcome! Pick an option."],
      expectationMet: true,
    });

    const wrong = await cli([
      "simulate",
      "fixtures/templates/welcome.json",
      "--input",
      "/start",
      "--expect",
      "Goodbye",
    ]);
    expect(wrong.exitCode).toBe(1);
    expect(JSON.parse(wrong.stdout)).toMatchObject({ ok: false, expectationMet: false });

    const noMatch = await cli(["simulate", "fixtures/templates/welcome.json", "--input", "/nope"]);
    expect(noMatch.exitCode).toBe(1);
    expect(JSON.parse(noMatch.stdout)).toMatchObject({ matchedEvent: false });
  });

  it("simulates stage 24 reliability blocks with time travel from the CLI", async () => {
    const logic = await cli(["simulate", "fixtures/ir/stage24-logic.json", "--input", "/logic"]);
    expect(logic.exitCode).toBe(0);
    expect(JSON.parse(logic.stdout)).toMatchObject({
      ok: true,
      replies: ["Sorry, try again.", "Finished."],
      errors: [],
      tables: { "dead_letter:1": "order-42|order check failed" },
    });
    const timed = await cli([
      "simulate",
      "fixtures/ir/stage24-logic.json",
      "--input",
      "/async",
      "--time",
      "250",
      "--expect",
      "Async done",
    ]);
    expect(timed.exitCode).toBe(0);
    expect(JSON.parse(timed.stdout)).toMatchObject({
      ok: true,
      virtualTime: 251,
      replies: ["Allowed", "Debounced", "Locked", "Async done"],
    });
    const badTime = await cli([
      "simulate",
      "fixtures/ir/stage24-logic.json",
      "--input",
      "/logic",
      "--time",
      "-5",
    ]);
    expect(badTime.exitCode).toBe(2);
    expect(badTime.stderr).toContain("--time");
  });

  it("runs project scenario tests and reports missing scenarios plainly", async () => {
    const passed = await cli(["test", "fixtures/project/welcome-tests.botforge"]);
    expect(passed.exitCode).toBe(0);
    const report = JSON.parse(passed.stdout) as {
      ok: boolean;
      scenarios: Array<{ passed: boolean; steps: unknown[] }>;
    };
    expect(report.ok).toBe(true);
    expect(report.scenarios[0]?.passed).toBe(true);
    expect(report.scenarios[0]?.steps).toHaveLength(1);

    const missing = await cli(["test", "fixtures/project/v1-editor-only.botforge"]);
    expect(missing.exitCode).toBe(1);
    expect(JSON.parse(missing.stdout)).toMatchObject({ ok: false, error: "no-scenarios" });
  });

  it("prints help and keeps unknown commands error-safe without raw stacks", async () => {
    expect((await cli(["--help"])).stdout).toContain("botforge simulate");
    const unknown = await cli(["explode"]);
    expect(unknown.exitCode).toBe(2);
    expect(unknown.stderr).toContain("unknown command");
    expect(unknown.stderr).not.toContain("at ");
    const missingInput = await cli(["simulate", "fixtures/templates/welcome.json"]);
    expect(missingInput.exitCode).toBe(2);
    expect(missingInput.stderr).toContain("--input");
  });

  it("works through the terminal wrapper script", () => {
    const output = execFileSync(
      process.execPath,
      [
        "scripts/cli/botforge.mjs",
        "simulate",
        "fixtures/templates/welcome.json",
        "--input",
        "/start",
      ],
      { cwd: repoRoot(), encoding: "utf8" },
    );
    expect(JSON.parse(output)).toMatchObject({ ok: true, replies: ["Welcome! Pick an option."] });
  });
});
