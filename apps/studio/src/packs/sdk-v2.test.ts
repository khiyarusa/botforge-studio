import {
  DEFAULT_TRUSTED_PLUGIN_KEYS,
  PLUGIN_FORMAT_V2,
  PLUGIN_V1_DEPRECATION,
  canonicalPluginPayload,
  getBlockDefinition,
  pluginBlockDefinitions,
  pluginDeprecationNotice,
  validatePluginManifest,
  verifyPluginSignature,
} from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import sampleV2Raw from "../../../../fixtures/packs/example-plugin-v2.json?raw";
import { runSimulation } from "../simulator/engine";
import { validateIr } from "../ir/validate";
import type { ProjectIr } from "../ir/types";
import { expandPluginMacros } from "./macro";
import { installPluginText, loadInstalledPlugins, saveInstalledPlugins } from "./registry";

function sampleV2() {
  const result = validatePluginManifest(JSON.parse(sampleV2Raw) as unknown);
  if (!result.ok) {
    throw new Error(result.errors.join("; "));
  }
  return result.plugin;
}

describe("plugin SDK v2: sample package, signatures, values, themes and tutorials", () => {
  it("validates the signed third-party-style sample built only from SDK docs", async () => {
    const plugin = sampleV2();
    expect(plugin.format).toBe(PLUGIN_FORMAT_V2);
    expect(plugin.permissions).toEqual(["network"]);
    expect(plugin.blocks.map((block) => block.type)).toEqual([
      "plugin_api_ping",
      "plugin_shout_text",
    ]);
    expect(plugin.blocks[1]?.output).toBe("text");
    expect(plugin.themes?.[0]).toMatchObject({ id: "sunset", mode: "light" });
    expect(plugin.tutorials?.[0]?.steps).toHaveLength(2);
    expect(pluginDeprecationNotice(plugin)).toBeNull();
    expect(DEFAULT_TRUSTED_PLUGIN_KEYS["botforge-sample"]).toBeDefined();
    expect(await verifyPluginSignature(plugin)).toBe("valid");

    const tampered = {
      ...plugin,
      description: `${plugin.description} modified`,
    };
    expect(await verifyPluginSignature(tampered)).toBe("invalid");
    expect(
      await verifyPluginSignature({
        ...plugin,
        signature: { ...plugin.signature!, keyId: "unknown" },
      }),
    ).toBe("unknown-key");
    expect(
      await verifyPluginSignature({
        ...plugin,
        signature: undefined,
      }),
    ).toBe("unsigned");

    const definitions = pluginBlockDefinitions(plugin);
    expect(definitions[0]?.previousStatement).toBe(true);
    expect(definitions[1]?.output).toBe("text");
    expect(definitions[1]?.previousStatement).toBeUndefined();
    expect(getBlockDefinition("plugin_shout_text")).toBeUndefined();
  });

  it("keeps v1 accepted with a deprecation notice and rejects v1-only v2 features", () => {
    const v1 = validatePluginManifest({
      format: "botforge.plugin.v1",
      id: "com.example.old",
      name: "Old plugin",
      version: "1.0.0",
      author: "Author",
      description: "Legacy plugin",
      permissions: [],
      blocks: [
        {
          type: "plugin_old_hello",
          category: "messages",
          name: { en: "Old hello" },
          description: { en: "Says hello" },
          sentence: { en: "old hello" },
          parts: [],
          previousStatement: true,
          nextStatement: true,
          body: [{ id: "send", type: "send_message", inputs: { text: "#hello" } }],
          helpers: [{ id: "hello", type: "text_literal", fields: { value: "Hi" } }],
        },
      ],
    });
    expect(v1.ok).toBe(true);
    if (v1.ok) {
      expect(pluginDeprecationNotice(v1.plugin)).toBe(PLUGIN_V1_DEPRECATION);
    }
    const base = JSON.parse(sampleV2Raw) as Record<string, unknown>;
    const noNetwork = validatePluginManifest({
      ...base,
      permissions: [],
    });
    expect(noNetwork.ok).toBe(false);
    if (!noNetwork.ok) {
      expect(noNetwork.errors.join(" ")).toContain("network");
    }
    const badV1Value = validatePluginManifest({
      ...base,
      format: "botforge.plugin.v1",
    });
    expect(badV1Value.ok).toBe(false);
    const darkPrimary = validatePluginManifest({
      ...base,
      themes: [
        {
          ...(base.themes as Array<Record<string, unknown>>)[0],
          palette: {
            ...((base.themes as Array<{ palette: Record<string, string> }>)[0]?.palette ?? {}),
            onPrimary: "#EEEEEE",
            primary: "#FFFFFF",
          },
        },
      ],
    });
    expect(darkPrimary.ok).toBe(false);
    const mismatch = validatePluginManifest({
      ...base,
      blocks: [
        (base.blocks as Array<Record<string, unknown>>)[0],
        { ...(base.blocks as Array<Record<string, unknown>>)[1], output: "number" },
      ],
    });
    expect(mismatch.ok).toBe(false);
    const invalidSig = validatePluginManifest({
      ...base,
      signature: { algorithm: "ECDSA-P256-SHA256", keyId: "botforge-sample", value: "bad" },
    });
    expect(invalidSig.ok).toBe(false);
  });

  it("expands value and statement macros into valid core IR and simulates identically", () => {
    const plugin = sampleV2();
    const raw: ProjectIr = {
      irVersion: 5,
      projectId: "sdk-v2-project",
      name: "SDK v2 project",
      blocks: [
        { id: "evt", type: "event_command", fields: { command: "/shout" }, next: "send" },
        { id: "send", type: "send_message", inputs: { text: "macro-text" } },
        { id: "macro-text", type: "plugin_shout_text", inputs: { text: "reply" } },
        { id: "reply", type: "text_literal", fields: { value: "Hello SDK" } },
        { id: "evt-ping", type: "event_command", fields: { command: "/ping" }, next: "ping" },
        { id: "ping", type: "plugin_api_ping", inputs: { url: "ping-url" } },
        { id: "ping-url", type: "text_literal", fields: { value: "https://example.com" } },
      ],
    };
    const expanded = expandPluginMacros(raw, [plugin]);
    expect(expanded.blocks.some((block) => block.type.startsWith("plugin_"))).toBe(false);
    expect(expanded.blocks.some((block) => block.id === "ping__plugin_fetch")).toBe(true);
    expect(expanded.blocks.find((block) => block.id === "send")?.inputs?.text).toBe(
      "macro-text__plugin_join",
    );
    const report = validateIr(expanded);
    expect(report.diagnostics, JSON.stringify(report.diagnostics)).toEqual([]);
    const result = runSimulation(expanded, { text: "/shout" });
    expect(result.finalState.messages.some((message) => message.text === "Hello SDK!")).toBe(true);
    expect(canonicalPluginPayload(plugin)).not.toContain("signature");
    expect(canonicalPluginPayload(plugin)).toContain('"format":"botforge.plugin.v2"');
  });

  it("stores v2 plugins with themes/tutorials through the registry", () => {
    const installed = installPluginText(sampleV2Raw, []);
    expect(installed.ok).toBe(true);
    if (!installed.ok) return;
    saveInstalledPlugins(installed.plugins);
    const loaded = loadInstalledPlugins();
    expect(loaded.rejected).toEqual([]);
    expect(loaded.plugins[0]?.themes).toHaveLength(1);
    expect(loaded.plugins[0]?.tutorials).toHaveLength(1);
    expect(loaded.plugins[0]?.signature?.keyId).toBe("botforge-sample");
  });
});
