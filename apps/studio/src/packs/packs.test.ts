import {
  BLOCK_CATEGORIES,
  BUILTIN_PACKS,
  CORE_BLOCKS,
  getBlockDefinition,
  pluginBlockDefinitions,
  pluginLocaleEntries,
  validatePluginManifest,
} from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import examplePluginRaw from "../../../../fixtures/packs/example-plugin.json?raw";
import en from "../locales/en.json";
import type { Messages } from "../i18n";
import { validateIr } from "../ir/validate";
import type { IrBlock, ProjectIr } from "../ir/types";
import {
  PLUGINS_STORAGE_KEY,
  installPluginText,
  loadInstalledPlugins,
  pluginDefinitions,
  pluginSignature,
  removeInstalledPlugin,
  saveInstalledPlugins,
  withPluginMessages,
} from "./registry";
import { expandPluginMacros } from "./macro";

function examplePlugin() {
  const result = validatePluginManifest(JSON.parse(examplePluginRaw) as unknown);
  if (!result.ok) {
    throw new Error(result.errors.join("; "));
  }
  return result.plugin;
}

describe("extension packs and community plugins (stage 14)", () => {
  it("keeps built-in packs additive without changing old block ids or categories", () => {
    for (const pack of BUILTIN_PACKS) {
      expect(pack.version).toBe("1.0.0");
      for (const blockType of pack.blocks) {
        const definition = getBlockDefinition(blockType);
        expect(definition, `${pack.id}:${blockType}`).toBeDefined();
        expect(BLOCK_CATEGORIES).toContain(definition!.category);
      }
    }
    expect(CORE_BLOCKS.map((block) => block.type)).toEqual(
      expect.arrayContaining([
        "send_message",
        "db_set",
        "shop_buy",
        "http_get",
        "ai_chat",
        "discord_webhook",
        "json_get",
        "sprite_create",
        "scene_score",
        "send_mini_app",
        "event_mini_app",
        "mini_app_score",
      ]),
    );
    expect(CORE_BLOCKS).toHaveLength(127);
  });

  it("validates the complete example plugin with localized block text", () => {
    const plugin = examplePlugin();
    expect(plugin.id).toBe("com.example.warm-welcome");
    expect(plugin.blocks).toHaveLength(2);
    const definitions = pluginBlockDefinitions(plugin);
    expect(definitions.map((block) => block.type)).toEqual([
      "plugin_warm_welcome",
      "plugin_community_cheer",
    ]);
    expect(pluginLocaleEntries(plugin, "en")["plugin_warm_welcome"]?.name).toBe("Warm welcome");
    expect(pluginLocaleEntries(plugin, "fa")["plugin_warm_welcome"]?.name).toBe("خوش‌آمد گرم");
    const messages = withPluginMessages(en as Messages, [plugin], "en");
    expect(
      (messages.blocks as unknown as Record<string, { sentence: string }>)["plugin_warm_welcome"]
        ?.sentence,
    ).toBe("warm welcome %1");
  });

  it("rejects broken, hostile or oversized plugins without throwing", () => {
    const base = JSON.parse(examplePluginRaw) as {
      format: string;
      blocks: Array<Record<string, unknown>>;
      [key: string]: unknown;
    };
    const variants: unknown[] = [
      null,
      42,
      "not a plugin",
      [],
      { ...base, format: "something.else" },
      { ...base, id: "x" },
      { ...base, permissions: ["filesystem"] },
      { ...base, blocks: [] },
      {
        ...base,
        blocks: [{ ...base.blocks[0], type: "send_message" }],
      },
      {
        ...base,
        blocks: [{ ...base.blocks[0], type: "plugin_bad", category: "unknown" }],
      },
      {
        ...base,
        blocks: [
          {
            ...base.blocks[0],
            body: [{ id: "x", type: "ban_user", inputs: { user: "$name" } }],
          },
        ],
      },
      {
        ...base,
        blocks: [
          {
            ...base.blocks[0],
            body: [{ id: "x", type: "send_message", inputs: { text: "$missing" } }],
          },
        ],
      },
      {
        ...base,
        blocks: [
          {
            ...base.blocks[0],
            body: [{ id: "x", type: "send_message", inputs: { text: "#missing" } }],
          },
        ],
      },
      {
        ...base,
        blocks: Array.from({ length: 25 }, (_value, index) => ({
          ...base.blocks[0],
          type: `plugin_block_${index}`,
        })),
      },
      {
        ...base,
        blocks: [
          {
            ...base.blocks[0],
            parts: [{ kind: "input-value", name: "name", socket: "not-a-socket" }],
          },
        ],
      },
    ];
    for (const variant of variants) {
      const result = validatePluginManifest(variant);
      expect(result.ok, JSON.stringify(variant).slice(0, 80)).toBe(false);
      if (!result.ok) {
        expect(result.errors.length).toBeGreaterThan(0);
      }
    }
    const invalidInstall = installPluginText("{ nope", []);
    expect(invalidInstall.ok).toBe(false);
    expect(invalidInstall.errors[0]).toContain("JSON");
  });

  it("stores, replaces, removes and safely ignores corrupted plugins in localStorage", () => {
    const plugin = examplePlugin();
    const installed = installPluginText(examplePluginRaw, []);
    expect(installed.ok).toBe(true);
    expect(pluginSignature(installed.plugins)).toContain("com.example.warm-welcome@1.0.0");
    expect(pluginDefinitions(installed.plugins).map((block) => block.type)).toEqual([
      "plugin_warm_welcome",
      "plugin_community_cheer",
    ]);
    saveInstalledPlugins(installed.plugins);
    expect(loadInstalledPlugins().plugins).toHaveLength(1);

    const updated = installPluginText(
      JSON.stringify({ ...plugin, version: "1.1.0" }),
      installed.plugins,
    );
    expect(updated.ok).toBe(true);
    expect(updated.plugins).toHaveLength(1);
    expect(updated.plugins[0]?.version).toBe("1.1.0");

    const conflict = installPluginText(
      JSON.stringify({
        ...plugin,
        id: "com.example.other",
        blocks: [plugin.blocks[0]],
      }),
      installed.plugins,
    );
    expect(conflict.ok).toBe(false);
    expect(conflict.errors[0]).toContain("already provided");

    expect(removeInstalledPlugin(installed.plugins, plugin.id)).toEqual([]);

    window.localStorage.setItem(
      PLUGINS_STORAGE_KEY,
      JSON.stringify([plugin, { format: "broken" }, null, "nope"]),
    );
    const loaded = loadInstalledPlugins();
    expect(loaded.plugins).toHaveLength(1);
    expect(loaded.rejected.length).toBeGreaterThan(0);
    window.localStorage.setItem(PLUGINS_STORAGE_KEY, "{broken");
    expect(loadInstalledPlugins()).toMatchObject({ plugins: [] });
  });

  it("expands plugin macros into core blocks, rewires parents and keeps IR valid", () => {
    const plugin = examplePlugin();
    const blocks: IrBlock[] = [
      {
        id: "evt",
        type: "event_command",
        fields: { command: "/welcome" },
        next: "macro",
      },
      {
        id: "macro",
        type: "plugin_warm_welcome",
        inputs: { name: "name" },
        next: "after",
      },
      { id: "name", type: "text_literal", fields: { value: "Mina" } },
      {
        id: "after",
        type: "plugin_community_cheer",
        next: "final",
      },
      { id: "final", type: "send_message", inputs: { text: "done" } },
      { id: "done", type: "text_literal", fields: { value: "Done!" } },
    ];
    const raw: ProjectIr = {
      irVersion: 1,
      projectId: "plugin-project",
      name: "Plugin project",
      blocks,
    };
    expect(validateIr(raw).valid).toBe(false);
    const expanded = expandPluginMacros(raw, [plugin]);
    expect(expanded.blocks.some((block) => block.type.startsWith("plugin_"))).toBe(false);
    const event = expanded.blocks.find((block) => block.id === "evt")!;
    expect(event.next).toBe("macro__plugin_send");
    expect(expanded.blocks.some((block) => block.id === "macro__plugin_send")).toBe(true);
    expect(expanded.blocks.some((block) => block.id === "after__plugin_cheer")).toBe(true);
    expect(validateIr(expanded).valid).toBe(true);
    expect(expanded.blocks.find((block) => block.id === "macro__plugin_send")?.inputs?.text).toBe(
      "name",
    );
  });

  it("never crashes when a malformed plugin manifest reaches expansion", () => {
    const plugin = examplePlugin();
    const broken = {
      ...plugin,
      blocks: [
        {
          ...plugin.blocks[0]!,
          body: [{ id: "missing", type: "not_a_block", inputs: { text: "$name" } }],
        },
      ],
    };
    const raw: ProjectIr = {
      irVersion: 1,
      projectId: "broken-plugin",
      name: "Broken plugin",
      blocks: [
        {
          id: "evt",
          type: "event_command",
          fields: { command: "/x" },
          next: "macro",
        },
        { id: "macro", type: "plugin_warm_welcome", inputs: { name: "lit" } },
        { id: "lit", type: "text_literal", fields: { value: "x" } },
      ],
    };
    expect(() => expandPluginMacros(raw, [broken as typeof plugin])).not.toThrow();
    const expanded = expandPluginMacros(raw, [broken as typeof plugin]);
    expect(validateIr(expanded).valid).toBe(false);
  });
});
