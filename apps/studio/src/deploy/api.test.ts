import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProjectIr } from "../ir/types";
import {
  defaultDeployOptions,
  deployErrorMessage,
  generateDeployBundle,
  validateDeployOptions,
} from "./api";

const ir: ProjectIr = { irVersion: 5, projectId: "p1", name: "Demo Bot", blocks: [] };
const exportOptions = {
  outputMode: "multi_file" as const,
  structure: "package" as const,
  transport: "webhook" as const,
  docker: false,
  readmeLanguage: "both" as const,
  commentsLanguage: "en" as const,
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

describe("deployment API bridge", () => {
  it("validates deploy settings", () => {
    const defaults = defaultDeployOptions();
    expect(validateDeployOptions(defaults)).toEqual([]);
    expect(
      validateDeployOptions({ ...defaults, port: 0, adminPort: 70000, domain: "http://bad" }),
    ).toEqual(expect.arrayContaining(["port", "adminPort", "domain"]));
    expect(validateDeployOptions({ ...defaults, adminPort: defaults.port })).toContain("samePort");
    expect(validateDeployOptions({ ...defaults, domain: "https://bot.example.com" })).toEqual([]);
  });

  it("reports desktop-only outside Tauri and calls the Rust command inside Tauri", async () => {
    expect(await generateDeployBundle("python", ir, exportOptions, defaultDeployOptions())).toEqual(
      {
        ok: false,
        error: "desktop-only",
      },
    );

    const invoke = vi.fn(async (cmd: string, args: Record<string, unknown>) => {
      void args;
      if (cmd === "generate_deploy_bundle") {
        return JSON.stringify({
          ok: true,
          files: [
            { path: "DEPLOY.md", content: "# Deploy" },
            { path: "deploy/manifest.json", content: "{}" },
          ],
        });
      }
      throw new Error(`unexpected ${cmd}`);
    });
    mockTauri(invoke);
    const deploy = { ...defaultDeployOptions(), target: "paas" as const, provider: "fly" as const };
    const result = await generateDeployBundle("rust", ir, exportOptions, deploy);
    expect(result).toEqual({
      ok: true,
      files: [
        { path: "DEPLOY.md", content: "# Deploy" },
        { path: "deploy/manifest.json", content: "{}" },
      ],
    });
    const call = invoke.mock.calls.find(([cmd]) => cmd === "generate_deploy_bundle");
    expect(call?.[1]).toEqual({
      irJson: JSON.stringify(ir),
      language: "rust",
      optionsJson: JSON.stringify(exportOptions),
      deployJson: JSON.stringify(deploy),
    });
    expect(deployErrorMessage("unsupported-language")).toBe("unsupportedLanguage");
    expect(deployErrorMessage("invalid-deploy-options")).toBe("invalidOptions");
    expect(deployErrorMessage("invalid-ir")).toBe("invalidIr");
  });
});
