import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProjectIr } from "../ir/types";
import {
  defaultExportDestination,
  exportErrorMessage,
  generateExport,
  generatePythonExport,
  isTauriRuntime,
  writeExportFiles,
} from "./api";

const ir: ProjectIr = {
  irVersion: 5,
  projectId: "p1",
  name: "Demo Bot",
  blocks: [],
};

function mockTauri(invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown>) {
  Object.defineProperty(window, "__TAURI_INTERNALS__", {
    configurable: true,
    value: { invoke },
  });
}

afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("export API bridge", () => {
  it("reports desktop-only outside Tauri", async () => {
    expect(isTauriRuntime()).toBe(false);
    expect(
      await generatePythonExport(ir, {
        outputMode: "single_file",
        structure: "package",
        transport: "polling",
        docker: false,
        readmeLanguage: "en",
        commentsLanguage: "en",
      }),
    ).toEqual({ ok: false, error: "desktop-only" });
    expect(await writeExportFiles("/tmp/out", [])).toEqual({
      ok: false,
      error: "desktop-only",
    });
    expect(await defaultExportDestination("Demo Bot")).toBe("BotForgeExports/demo-bot");
  });

  it("calls Rust commands with JSON arguments inside Tauri", async () => {
    const invoke = vi.fn(async (cmd: string, args: Record<string, unknown>) => {
      void args;
      if (cmd === "generate_python_export") {
        return JSON.stringify({ ok: true, files: [{ path: "bot.py", content: "print(1)" }] });
      }
      if (cmd === "generate_typescript_export") {
        return JSON.stringify({ ok: true, files: [{ path: "bot.ts", content: "export {};" }] });
      }
      if (cmd === "generate_rust_export") {
        return JSON.stringify({
          ok: true,
          files: [{ path: "src/lib.rs", content: "pub fn main() {}" }],
        });
      }
      if (cmd === "write_export_files") {
        return JSON.stringify({ ok: true, count: 1, folder: "/tmp/out" });
      }
      if (cmd === "plugin:path|resolve_directory") {
        return "/tmp/downloads";
      }
      throw new Error(`unexpected ${cmd}`);
    });
    mockTauri(invoke);
    expect(isTauriRuntime()).toBe(true);

    const options = {
      outputMode: "multi_file" as const,
      structure: "package" as const,
      transport: "webhook" as const,
      docker: true,
      readmeLanguage: "both" as const,
      commentsLanguage: "fa" as const,
    };
    const generated = await generatePythonExport(ir, options);
    expect(generated).toEqual({ ok: true, files: [{ path: "bot.py", content: "print(1)" }] });
    const generateCall = invoke.mock.calls.find(([cmd]) => cmd === "generate_python_export");
    expect(generateCall?.[1]).toEqual({
      irJson: JSON.stringify(ir),
      optionsJson: JSON.stringify(options),
    });

    const tsGenerated = await generateExport("typescript", ir, options);
    expect(tsGenerated).toEqual({
      ok: true,
      files: [{ path: "bot.ts", content: "export {};" }],
    });
    const tsCall = invoke.mock.calls.find(([cmd]) => cmd === "generate_typescript_export");
    expect(tsCall?.[1]).toEqual({
      irJson: JSON.stringify(ir),
      optionsJson: JSON.stringify(options),
    });

    const rustGenerated = await generateExport("rust", ir, options);
    expect(rustGenerated).toEqual({
      ok: true,
      files: [{ path: "src/lib.rs", content: "pub fn main() {}" }],
    });
    const rustCall = invoke.mock.calls.find(([cmd]) => cmd === "generate_rust_export");
    expect(rustCall?.[1]).toEqual({
      irJson: JSON.stringify(ir),
      optionsJson: JSON.stringify(options),
    });

    const written = await writeExportFiles("/tmp/out", [{ path: "bot.py", content: "print(1)" }]);
    expect(written).toEqual({ ok: true, count: 1, folder: "/tmp/out" });

    expect(await defaultExportDestination("Demo Bot")).toBe(
      "/tmp/downloads/BotForgeExports/demo-bot",
    );
  });

  it("turns bridge errors into stable friendly keys", async () => {
    mockTauri(async () => {
      throw new Error("bridge broke");
    });
    expect(
      await generatePythonExport(ir, {
        outputMode: "single_file",
        structure: "package",
        transport: "polling",
        docker: false,
        readmeLanguage: "en",
        commentsLanguage: "en",
      }),
    ).toEqual({ ok: false, error: "invoke-failed" });
    expect(await writeExportFiles("/tmp/out", [{ path: "bot.py", content: "x" }])).toEqual({
      ok: false,
      error: "invoke-failed",
    });

    for (const code of [
      "destination-not-empty",
      "destination-not-a-folder",
      "empty-destination",
      "write-failed",
      "invalid-path",
      "invalid-options",
      "invalid-ir",
      "desktop-only",
    ]) {
      expect(exportErrorMessage(code)).not.toBe("invokeFailed");
    }
    expect(exportErrorMessage("unknown-code")).toBe("invokeFailed");
  });
});
