import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { PROJECT_FILE_FORMAT, parseProjectFileDetailed } from "../project-file";
import { migrateIrObject } from "../ir/migrate";
import { buildBeginnerReadme, envExampleFile } from "../export/clarity";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import { runSimulation, type ChatMessage } from "../simulator/engine";
import { runScenario, type ProjectScenario } from "../simulator/scenario";

const DEFAULT_OPTIONS = {
  outputMode: "multi_file",
  structure: "package",
  transport: "polling",
  docker: false,
  readmeLanguage: "both",
  commentsLanguage: "en",
};

export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

class CliUsageError extends Error {}

function flagValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  if (index < 0) {
    return undefined;
  }
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new CliUsageError(`missing value for ${flag}`);
  }
  return value;
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

interface LoadedProject {
  ir: ProjectIr;
  scenarios: ProjectScenario[];
  projectFormatVersion?: number;
}

function loadProject(filePath: string, cwd: string): LoadedProject {
  let raw: string;
  try {
    raw = readFileSync(resolve(cwd, filePath), "utf8");
  } catch {
    throw new CliUsageError(`file not found or unreadable: ${filePath}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CliUsageError(`file is not valid JSON: ${filePath}`);
  }
  if (
    parsed &&
    typeof parsed === "object" &&
    (parsed as Record<string, unknown>).format === PROJECT_FILE_FORMAT
  ) {
    const detailed = parseProjectFileDetailed(raw);
    return {
      ir: detailed.file.ir,
      scenarios: detailed.file.tests.scenarios,
      projectFormatVersion: detailed.file.formatVersion,
    };
  }
  try {
    return { ir: migrateIrObject(parsed), scenarios: [] };
  } catch (error) {
    throw new CliUsageError(
      `project or IR could not be read: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function optionsPayload(optionsPath: string | undefined, cwd: string): Record<string, unknown> {
  if (!optionsPath) {
    return DEFAULT_OPTIONS;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(resolve(cwd, optionsPath), "utf8"));
  } catch {
    throw new CliUsageError(`options file is not valid JSON: ${optionsPath}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new CliUsageError("options file must contain a JSON object");
  }
  return parsed as Record<string, unknown>;
}

function findCoreCli(root: string): string | null {
  const override = process.env.BOTFORGE_CORE_CLI;
  if (override && existsSync(override)) {
    return override;
  }
  const candidates = [
    join(root, "target", "debug", "botforge-core-cli"),
    join(root, "target", "release", "botforge-core-cli"),
    join(root, "target", "debug", "botforge-core-cli.exe"),
    join(root, "target", "release", "botforge-core-cli.exe"),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (found) {
    return found;
  }
  const build = spawnSync(
    "cargo",
    ["build", "--quiet", "-p", "botforge-core", "--bin", "botforge-core-cli"],
    { cwd: root, encoding: "utf8" },
  );
  if (build.status === 0) {
    return candidates.find((candidate) => existsSync(candidate)) ?? null;
  }
  return null;
}

function botMessages(messages: readonly ChatMessage[]): string[] {
  return messages.filter((message) => message.sender === "bot").map((message) => message.text);
}

export function usage(): string {
  return [
    "BotForge Studio headless CLI",
    "",
    "Usage:",
    "  botforge validate <project.botforge|ir.json> [--json]",
    "  botforge simulate <project.botforge|ir.json> --input <text> [--expect <text>] [--time <ms>] [--group] [--admin]",
    "  botforge test <project.botforge>",
    "  botforge export <project.botforge|ir.json> --language <python|typescript|rust> --out <dir> [--options <json>]",
    "",
    "All commands run without opening the GUI and print JSON to stdout.",
  ].join("\n");
}

export async function runCli(
  argv: string[],
  root = process.cwd(),
  cwd = process.cwd(),
): Promise<CliResult> {
  const [command, ...rest] = argv;
  if (!command || command === "--help" || command === "-h" || command === "help") {
    return { exitCode: 0, stdout: `${usage()}\n`, stderr: "" };
  }
  if (command === "--version" || command === "version") {
    return {
      exitCode: 0,
      stdout: `${JSON.stringify({ version: "4.0.0", stage: 49 })}\n`,
      stderr: "",
    };
  }
  try {
    if (command === "validate") {
      const file = rest.find((arg) => !arg.startsWith("--"));
      if (!file) throw new CliUsageError("validate needs a project file");
      const loaded = loadProject(file, cwd);
      const report = validateIr(loaded.ir);
      const payload = {
        ok: report.valid,
        command: "validate",
        source: file,
        projectFormatVersion: loaded.projectFormatVersion,
        valid: report.valid,
        diagnostics: report.diagnostics,
      };
      return {
        exitCode: report.valid ? 0 : 1,
        stdout: `${JSON.stringify(payload, null, 2)}\n`,
        stderr: "",
      };
    }
    if (command === "simulate") {
      const file = rest.find(
        (arg, index) => !arg.startsWith("--") && !rest[index - 1]?.startsWith("--"),
      );
      if (!file) throw new CliUsageError("simulate needs a project file");
      const input = flagValue(rest, "--input");
      if (!input) throw new CliUsageError("simulate needs --input <text>");
      const expect = flagValue(rest, "--expect");
      const loaded = loadProject(file, cwd);
      const report = validateIr(loaded.ir);
      if (!report.valid) {
        return {
          exitCode: 1,
          stdout: `${JSON.stringify({ ok: false, command: "simulate", error: "invalid-ir", diagnostics: report.diagnostics }, null, 2)}\n`,
          stderr: "",
        };
      }
      const timeRaw = flagValue(rest, "--time");
      let virtualTime: number | undefined;
      if (timeRaw !== undefined) {
        virtualTime = Number(timeRaw);
        if (!Number.isFinite(virtualTime) || virtualTime < 0) {
          throw new CliUsageError("--time needs a non-negative number of milliseconds");
        }
      }
      const result = runSimulation(
        loaded.ir,
        { text: input },
        {
          groupMode: hasFlag(rest, "--group"),
          admin: hasFlag(rest, "--admin"),
          ...(virtualTime !== undefined ? { virtualTime } : {}),
        },
      );
      const replies = botMessages(result.finalState.messages);
      const expectationMet =
        expect === undefined ||
        replies.some((reply) => reply.toLocaleLowerCase().includes(expect.toLocaleLowerCase()));
      const ok = result.matchedEvent && expectationMet;
      const payload = {
        ok,
        command: "simulate",
        source: file,
        input,
        matchedEvent: result.matchedEvent,
        replies,
        expectation: expect ?? null,
        expectationMet,
        variables: result.finalState.variables,
        data: result.finalState.data,
        tables: result.finalState.tables,
        errors: result.errors,
        virtualTime: result.finalState.virtualNow,
      };
      return { exitCode: ok ? 0 : 1, stdout: `${JSON.stringify(payload, null, 2)}\n`, stderr: "" };
    }
    if (command === "test") {
      const file = rest.find((arg) => !arg.startsWith("--"));
      if (!file) throw new CliUsageError("test needs a .botforge project file");
      const loaded = loadProject(file, cwd);
      if (loaded.scenarios.length === 0) {
        return {
          exitCode: 1,
          stdout: `${JSON.stringify({ ok: false, command: "test", error: "no-scenarios", source: file }, null, 2)}\n`,
          stderr: "",
        };
      }
      const scenarios = loaded.scenarios.map((scenario) => runScenario(loaded.ir, scenario));
      const ok = scenarios.every((scenario) => scenario.passed);
      return {
        exitCode: ok ? 0 : 1,
        stdout: `${JSON.stringify({ ok, command: "test", source: file, scenarios }, null, 2)}\n`,
        stderr: "",
      };
    }
    if (command === "export") {
      const file = rest.find(
        (arg, index) => !arg.startsWith("--") && !rest[index - 1]?.startsWith("--"),
      );
      if (!file) throw new CliUsageError("export needs a project file");
      const language = flagValue(rest, "--language");
      if (!language || !["python", "typescript", "rust"].includes(language)) {
        throw new CliUsageError("export needs --language python|typescript|rust");
      }
      const out = flagValue(rest, "--out");
      if (!out) throw new CliUsageError("export needs --out <dir>");
      const options = optionsPayload(flagValue(rest, "--options"), cwd);
      const loaded = loadProject(file, cwd);
      const report = validateIr(loaded.ir);
      if (!report.valid) {
        return {
          exitCode: 1,
          stdout: `${JSON.stringify({ ok: false, command: "export", error: "invalid-ir", diagnostics: report.diagnostics }, null, 2)}\n`,
          stderr: "",
        };
      }
      const coreCli = findCoreCli(root);
      if (!coreCli) {
        throw new CliUsageError(
          "Rust core CLI was not found and could not be built. Install Rust or set BOTFORGE_CORE_CLI.",
        );
      }
      const tempDir = mkdtempSync(join(tmpdir(), "botforge-cli-"));
      try {
        const irPath = join(tempDir, "project.json");
        const optionsPath = join(tempDir, "options.json");
        writeFileSync(irPath, JSON.stringify(loaded.ir));
        writeFileSync(optionsPath, JSON.stringify(options));
        const spawn = spawnSync(coreCli, ["export", irPath, language, optionsPath, resolve(out)], {
          cwd: root,
          encoding: "utf8",
        });
        if (spawn.status !== 0) {
          return {
            exitCode: spawn.status ?? 1,
            stdout: spawn.stdout ?? "",
            stderr: spawn.stderr ?? "",
          };
        }
        const written = JSON.parse(spawn.stdout) as {
          ok?: boolean;
          count?: number;
          folder?: string;
        };
        let extraCount = 0;
        if (written.ok === true) {
          const folder = resolve(out);
          const readmePath = join(folder, "README-BEGINNER.md");
          if (!existsSync(readmePath)) {
            writeFileSync(readmePath, buildBeginnerReadme(loaded.ir.name, language));
            extraCount += 1;
          }
          const envPath = join(folder, ".env.example");
          if (!existsSync(envPath)) {
            writeFileSync(envPath, envExampleFile().content);
            extraCount += 1;
          }
        }
        return {
          exitCode: written.ok ? 0 : 1,
          stdout: `${JSON.stringify(
            {
              ok: written.ok === true,
              command: "export",
              source: file,
              language,
              output: out,
              count: (written.count ?? 0) + extraCount,
              folder: written.folder ?? out,
            },
            null,
            2,
          )}\n`,
          stderr: spawn.stderr ?? "",
        };
      } finally {
        rmSync(tempDir, { recursive: true, force: true });
      }
    }
    throw new CliUsageError(`unknown command: ${command}`);
  } catch (error) {
    return {
      exitCode: 2,
      stdout: "",
      stderr: `botforge: ${error instanceof Error ? error.message : String(error)}\n`,
    };
  }
}
