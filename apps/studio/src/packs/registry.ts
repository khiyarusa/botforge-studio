import {
  PLUGIN_FORMAT,
  PLUGIN_FORMAT_V2,
  pluginBlockDefinitions,
  pluginLocaleEntries,
  validatePluginManifest,
  type BlockDefinition,
  type PluginManifest,
} from "@botforge/blocks";

import type { Messages } from "../i18n";

export const PLUGINS_STORAGE_KEY = "botforge.plugins.v1";

export interface PluginInstallResult {
  ok: boolean;
  plugins: PluginManifest[];
  plugin?: PluginManifest;
  errors: string[];
}

export function loadInstalledPlugins(): { plugins: PluginManifest[]; rejected: string[] } {
  const plugins: PluginManifest[] = [];
  const rejected: string[] = [];
  try {
    if (typeof window === "undefined") {
      return { plugins, rejected };
    }
    const raw = window.localStorage.getItem(PLUGINS_STORAGE_KEY);
    if (!raw) {
      return { plugins, rejected };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { plugins, rejected: ["Stored plugins were not a list."] };
    }
    for (const item of parsed) {
      const result = validatePluginManifest(item);
      if (result.ok) {
        const duplicate = plugins.some((plugin) =>
          plugin.blocks.some((block) =>
            result.plugin.blocks.some((other) => other.type === block.type),
          ),
        );
        if (duplicate) {
          rejected.push(
            `Plugin ${result.plugin.id} was skipped because a block type is duplicated.`,
          );
        } else {
          plugins.push(result.plugin);
        }
      } else {
        rejected.push(result.errors[0] ?? "A stored plugin was invalid.");
      }
    }
  } catch {
    return { plugins: [], rejected: ["Stored plugins could not be read."] };
  }
  return { plugins, rejected };
}

export function saveInstalledPlugins(plugins: readonly PluginManifest[]): boolean {
  try {
    if (typeof window === "undefined") {
      return false;
    }
    window.localStorage.setItem(PLUGINS_STORAGE_KEY, JSON.stringify(plugins));
    return true;
  } catch {
    return false;
  }
}

export function installPluginText(
  rawText: string,
  existing: readonly PluginManifest[],
): PluginInstallResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, plugins: [...existing], errors: ["Plugin file is not valid JSON."] };
  }
  const validation = validatePluginManifest(parsed);
  if (!validation.ok) {
    return { ok: false, plugins: [...existing], errors: validation.errors };
  }
  const plugin = validation.plugin;
  if (plugin.format !== PLUGIN_FORMAT && plugin.format !== PLUGIN_FORMAT_V2) {
    return { ok: false, plugins: [...existing], errors: ["Unsupported plugin format."] };
  }
  for (const other of existing) {
    if (other.id === plugin.id) {
      continue;
    }
    const conflict = plugin.blocks.find((block) =>
      other.blocks.some((existingBlock) => existingBlock.type === block.type),
    );
    if (conflict) {
      return {
        ok: false,
        plugins: [...existing],
        errors: [`Block "${conflict.type}" is already provided by another plugin.`],
      };
    }
  }
  const plugins = [...existing.filter((other) => other.id !== plugin.id), plugin];
  return { ok: true, plugins, plugin, errors: [] };
}

export function removeInstalledPlugin(
  plugins: readonly PluginManifest[],
  pluginId: string,
): PluginManifest[] {
  return plugins.filter((plugin) => plugin.id !== pluginId);
}

export function pluginDefinitions(plugins: readonly PluginManifest[]): BlockDefinition[] {
  return plugins.flatMap((plugin) => pluginBlockDefinitions(plugin));
}

export function pluginSignature(plugins: readonly PluginManifest[]): string {
  return plugins
    .map(
      (plugin) =>
        `${plugin.id}@${plugin.version}:${plugin.blocks.map((block) => block.type).join(",")}`,
    )
    .sort()
    .join("|");
}

export function withPluginMessages(
  messages: Messages,
  plugins: readonly PluginManifest[],
  locale: "en" | "fa",
): Messages {
  if (plugins.length === 0) {
    return messages;
  }
  const merged = { ...(messages.blocks as unknown as Record<string, unknown>) };
  for (const plugin of plugins) {
    Object.assign(merged, pluginLocaleEntries(plugin, locale));
  }
  return { ...messages, blocks: merged } as unknown as Messages;
}
