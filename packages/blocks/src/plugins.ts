import { getBlockDefinition } from "./catalog";
import {
  BLOCK_CATEGORY_IDS,
  SOCKET_TYPES,
  type BlockCategoryId,
  type BlockDefinition,
  type BlockPart,
  type SocketType,
} from "./types";

export const PLUGIN_FORMAT = "botforge.plugin.v1";
export const MAX_PLUGIN_BLOCKS = 20;
export const MAX_PLUGIN_BODY_STEPS = 20;

export interface LocalizedText {
  en: string;
  fa?: string;
}

export interface PluginMacroBlock {
  id: string;
  type: string;
  fields?: Record<string, string | number | boolean>;
  inputs?: Record<string, string>;
  next?: string;
}

export interface PluginHelperBlock {
  id: string;
  type: string;
  fields?: Record<string, string | number | boolean>;
}

export interface CommunityBlockManifest {
  type: string;
  category: BlockCategoryId;
  name: LocalizedText;
  description: LocalizedText;
  sentence: LocalizedText;
  parts: BlockPart[];
  previousStatement: boolean;
  nextStatement: boolean;
  dangerous?: boolean;
  defaults?: Record<string, string>;
  body: PluginMacroBlock[];
  helpers: PluginHelperBlock[];
}

export interface PluginManifest {
  format: typeof PLUGIN_FORMAT;
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  permissions: string[];
  blocks: CommunityBlockManifest[];
}

export type PluginValidationResult =
  { ok: true; plugin: PluginManifest } | { ok: false; errors: string[] };

export interface BuiltinPack {
  id: "discord" | "automation" | "game2d";
  name: LocalizedText;
  version: string;
  description: LocalizedText;
  permissions: string[];
  blocks: string[];
}

export const BUILTIN_PACKS: readonly BuiltinPack[] = [
  {
    id: "discord",
    name: { en: "Discord pack", fa: "پک دیسکورد" },
    version: "1.0.0",
    description: {
      en: "Send safe webhook messages and embeds to Discord using a URL stored only in .env.",
      fa: "ارسال پیام و امبد امن به دیسکورد با آدرسی که فقط در .env ذخیره می‌شود.",
    },
    permissions: ["network"],
    blocks: ["discord_webhook", "discord_embed"],
  },
  {
    id: "automation",
    name: { en: "Automation & API pack", fa: "پک اتوماسیون و API" },
    version: "1.0.0",
    description: {
      en: "Read JSON fields and build JSON objects with blocks, ready for APIs and webhooks.",
      fa: "خواندن فیلدهای JSON و ساخت شیء JSON با بلوک برای API و وب‌هوک.",
    },
    permissions: [],
    blocks: ["json_get", "json_make"],
  },
  {
    id: "game2d",
    name: { en: "2D game pack", fa: "پک بازی دوبعدی" },
    version: "1.0.0",
    description: {
      en: "Scene, sprites, movement, collisions and score with the same block language.",
      fa: "صحنه، شخصیت، حرکت، برخورد و امتیاز با همان زبان بلوکی.",
    },
    permissions: [],
    blocks: [
      "scene_set_background",
      "sprite_create",
      "sprite_move",
      "sprite_touching",
      "sprite_position",
      "scene_add_score",
      "scene_score",
    ],
  },
];

const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const BLOCK_TYPE_PATTERN = /^plugin_[a-z0-9_]{2,48}$/;
const LOCAL_ID_PATTERN = /^[a-z][a-zA-Z0-9_]{0,30}$/;
const FIELD_NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,30}$/;
const ALLOWED_PERMISSIONS = new Set(["network"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLocalizedText(value: unknown): value is LocalizedText {
  return (
    isRecord(value) &&
    typeof value.en === "string" &&
    value.en.trim().length > 0 &&
    value.en.length <= 240 &&
    (value.fa === undefined ||
      (typeof value.fa === "string" && value.fa.trim().length > 0 && value.fa.length <= 240))
  );
}

function isSocket(value: unknown): value is SocketType {
  return typeof value === "string" && (SOCKET_TYPES as readonly string[]).includes(value);
}

function isPrimitive(value: unknown): value is string | number | boolean {
  return (
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

function validateFieldsMap(
  raw: unknown,
  allowedFields: readonly string[],
  label: string,
  errors: string[],
): void {
  if (raw === undefined) {
    return;
  }
  if (!isRecord(raw)) {
    errors.push(`${label}.fields must be an object`);
    return;
  }
  for (const [key, value] of Object.entries(raw)) {
    if (!allowedFields.includes(key)) {
      errors.push(`${label} uses an unknown field "${key}"`);
    }
    if (!isPrimitive(value)) {
      errors.push(`${label}.fields.${key} must be text, number or true/false`);
    }
  }
}

function validateParts(raw: unknown, label: string, errors: string[]): BlockPart[] {
  if (!Array.isArray(raw) || raw.length > 12) {
    errors.push(`${label}.parts must be a list of at most 12 parts`);
    return [];
  }
  const parts: BlockPart[] = [];
  const names = new Set<string>();
  for (const item of raw) {
    if (!isRecord(item)) {
      errors.push(`${label}.parts has a broken item`);
      continue;
    }
    const name = typeof item.name === "string" ? item.name : "";
    if (!FIELD_NAME_PATTERN.test(name) || names.has(name)) {
      errors.push(`${label}.parts has an invalid or duplicate name "${name}"`);
      continue;
    }
    names.add(name);
    if (item.kind === "input-value") {
      if (!isSocket(item.socket)) {
        errors.push(`${label}.parts.${name} has an unknown socket`);
        continue;
      }
      parts.push({ kind: "input-value", name, socket: item.socket });
    } else if (item.kind === "field-text") {
      parts.push({
        kind: "field-text",
        name,
        ...(typeof item.maxLength === "number" && Number.isFinite(item.maxLength)
          ? { maxLength: Math.min(200, Math.max(1, Math.trunc(item.maxLength))) }
          : {}),
      });
    } else if (item.kind === "field-number") {
      parts.push({
        kind: "field-number",
        name,
        ...(typeof item.min === "number" && Number.isFinite(item.min) ? { min: item.min } : {}),
        ...(typeof item.max === "number" && Number.isFinite(item.max) ? { max: item.max } : {}),
      });
    } else if (item.kind === "field-dropdown") {
      if (!Array.isArray(item.options) || item.options.length === 0 || item.options.length > 20) {
        errors.push(`${label}.parts.${name} needs dropdown options`);
        continue;
      }
      const options = item.options
        .filter(
          (option): option is { value: string; labelKey: string } =>
            isRecord(option) &&
            typeof option.value === "string" &&
            option.value.trim().length > 0 &&
            option.value.length <= 60,
        )
        .map((option) => ({ value: option.value, labelKey: option.value }));
      if (options.length === 0) {
        errors.push(`${label}.parts.${name} has no valid dropdown options`);
        continue;
      }
      parts.push({ kind: "field-dropdown", name, options });
    } else {
      errors.push(`${label}.parts.${name} has an unknown part kind`);
    }
  }
  return parts;
}

function validateLocalizedBlock(
  raw: unknown,
  index: number,
  errors: string[],
): CommunityBlockManifest | null {
  const label = `blocks[${index}]`;
  if (!isRecord(raw)) {
    errors.push(`${label} must be an object`);
    return null;
  }
  const type = typeof raw.type === "string" ? raw.type : "";
  if (!BLOCK_TYPE_PATTERN.test(type)) {
    errors.push(`${label}.type must start with plugin_ and use lowercase letters, digits or _`);
  }
  if (getBlockDefinition(type)) {
    errors.push(`${label}.type "${type}" is already a built-in block`);
  }
  const category = typeof raw.category === "string" ? raw.category : "";
  if (!(BLOCK_CATEGORY_IDS as readonly string[]).includes(category)) {
    errors.push(`${label}.category "${category}" is not a known category`);
  }
  if (!isLocalizedText(raw.name)) {
    errors.push(`${label}.name needs an English string (and optional Persian)`);
  }
  if (!isLocalizedText(raw.description)) {
    errors.push(`${label}.description needs an English string (and optional Persian)`);
  }
  if (!isLocalizedText(raw.sentence)) {
    errors.push(`${label}.sentence needs an English sentence with %1 placeholders`);
  }
  if (raw.output !== undefined) {
    errors.push(`${label} must be a statement macro; value blocks are not supported in plugins v1`);
  }
  if (raw.previousStatement !== true || raw.nextStatement !== true) {
    errors.push(
      `${label} must be a stacked statement block (previousStatement and nextStatement true)`,
    );
  }
  if (raw.statementInputs !== undefined) {
    errors.push(`${label} cannot declare statement inputs in plugins v1`);
  }
  if (raw.dangerous !== undefined && typeof raw.dangerous !== "boolean") {
    errors.push(`${label}.dangerous must be true or false`);
  }
  const parts = validateParts(raw.parts, label, errors);
  const fieldParts = parts.filter((part) => part.kind !== "input-value");
  const inputParts = parts.filter((part) => part.kind === "input-value");
  const fieldNames = fieldParts.map((part) => part.name);
  const inputNames = inputParts.map((part) => part.name);

  const defaults: Record<string, string> = {};
  if (raw.defaults !== undefined) {
    if (!isRecord(raw.defaults)) {
      errors.push(`${label}.defaults must be an object`);
    } else {
      for (const [key, value] of Object.entries(raw.defaults)) {
        if (!fieldNames.includes(key)) {
          errors.push(`${label}.defaults.${key} does not match a field part`);
        } else if (typeof value !== "string" && typeof value !== "number") {
          errors.push(`${label}.defaults.${key} must be text or a number`);
        } else {
          defaults[key] = String(value);
        }
      }
    }
  }

  const helpers: PluginHelperBlock[] = [];
  const localIds = new Set<string>();
  if (raw.helpers !== undefined) {
    if (!Array.isArray(raw.helpers) || raw.helpers.length > 10) {
      errors.push(`${label}.helpers must be a list of at most 10 literal helpers`);
    } else {
      for (const helper of raw.helpers) {
        if (!isRecord(helper)) {
          errors.push(`${label}.helpers has a broken item`);
          continue;
        }
        const id = typeof helper.id === "string" ? helper.id : "";
        const helperType = typeof helper.type === "string" ? helper.type : "";
        if (!LOCAL_ID_PATTERN.test(id) || localIds.has(id)) {
          errors.push(`${label}.helpers has an invalid or duplicate id "${id}"`);
          continue;
        }
        if (!["text_literal", "number_literal", "boolean_literal"].includes(helperType)) {
          errors.push(
            `${label}.helpers.${id} must be text_literal, number_literal or boolean_literal`,
          );
          continue;
        }
        const definition = getBlockDefinition(helperType)!;
        const allowedFields = (definition.parts ?? [])
          .filter((part) => part.kind !== "input-value")
          .map((part) => part.name);
        validateFieldsMap(helper.fields, allowedFields, `${label}.helpers.${id}`, errors);
        if (!isRecord(helper.fields)) {
          errors.push(`${label}.helpers.${id} needs fields`);
          continue;
        }
        localIds.add(id);
        helpers.push({
          id,
          type: helperType,
          fields: Object.fromEntries(
            Object.entries(helper.fields).filter(([, value]) => isPrimitive(value)),
          ) as Record<string, string | number | boolean>,
        });
      }
    }
  }

  const body: PluginMacroBlock[] = [];
  const bodyIds = new Set<string>();
  if (
    !Array.isArray(raw.body) ||
    raw.body.length === 0 ||
    raw.body.length > MAX_PLUGIN_BODY_STEPS
  ) {
    errors.push(`${label}.body needs 1 to ${MAX_PLUGIN_BODY_STEPS} statement blocks`);
  } else {
    for (const entry of raw.body) {
      if (!isRecord(entry)) {
        errors.push(`${label}.body has a broken item`);
        continue;
      }
      const id = typeof entry.id === "string" ? entry.id : "";
      const entryType = typeof entry.type === "string" ? entry.type : "";
      if (!LOCAL_ID_PATTERN.test(id) || bodyIds.has(id) || localIds.has(id)) {
        errors.push(`${label}.body has an invalid or duplicate id "${id}"`);
        continue;
      }
      const definition = getBlockDefinition(entryType);
      if (!definition) {
        errors.push(`${label}.body.${id} uses unknown block type "${entryType}"`);
        continue;
      }
      if (definition.category === "events" || !definition.previousStatement) {
        errors.push(`${label}.body.${id} must use a stacked action block, not "${entryType}"`);
        continue;
      }
      if (definition.dangerous) {
        errors.push(`${label}.body.${id} cannot use dangerous block "${entryType}"`);
        continue;
      }
      if ((definition.statementInputs ?? []).length > 0) {
        errors.push(`${label}.body.${id} cannot use a branching block in plugins v1`);
        continue;
      }
      const allowedFields = (definition.parts ?? [])
        .filter((part) => part.kind !== "input-value")
        .map((part) => part.name);
      validateFieldsMap(entry.fields, allowedFields, `${label}.body.${id}`, errors);
      bodyIds.add(id);
      body.push({
        id,
        type: entryType,
        ...(isRecord(entry.fields)
          ? {
              fields: Object.fromEntries(
                Object.entries(entry.fields).filter(([, value]) => isPrimitive(value)),
              ) as Record<string, string | number | boolean>,
            }
          : {}),
        ...(isRecord(entry.inputs)
          ? {
              inputs: Object.fromEntries(
                Object.entries(entry.inputs).filter(
                  (pair): pair is [string, string] => typeof pair[1] === "string",
                ),
              ),
            }
          : {}),
        ...(typeof entry.next === "string" ? { next: entry.next } : {}),
      });
    }
  }

  for (const [bodyIndex, entry] of body.entries()) {
    const definition = getBlockDefinition(entry.type)!;
    const allowedInputs = (definition.parts ?? [])
      .filter((part) => part.kind === "input-value")
      .map((part) => part.name);
    const inputs = entry.inputs ?? {};
    for (const key of Object.keys(inputs)) {
      if (!allowedInputs.includes(key)) {
        errors.push(`${label}.body.${entry.id} has unknown input "${key}"`);
      }
    }
    for (const requiredInput of allowedInputs) {
      if (!(requiredInput in inputs)) {
        errors.push(`${label}.body.${entry.id} is missing input "${requiredInput}"`);
      }
    }
    for (const [inputName, reference] of Object.entries(inputs)) {
      if (reference.startsWith("$")) {
        if (!inputNames.includes(reference.slice(1))) {
          errors.push(
            `${label}.body.${entry.id}.inputs.${inputName} points to unknown plugin input`,
          );
        }
      } else if (reference.startsWith("#")) {
        const localRef = reference.slice(1);
        if (!localIds.has(localRef)) {
          errors.push(
            `${label}.body.${entry.id}.inputs.${inputName} points to unknown helper "${localRef}"`,
          );
        }
      } else {
        errors.push(
          `${label}.body.${entry.id}.inputs.${inputName} must use $input or #helper references`,
        );
      }
    }
    if (entry.fields) {
      for (const [fieldName, value] of Object.entries(entry.fields)) {
        if (typeof value === "string" && value.startsWith("$")) {
          if (!fieldNames.includes(value.slice(1))) {
            errors.push(
              `${label}.body.${entry.id}.fields.${fieldName} points to unknown plugin field`,
            );
          }
        }
      }
    }
    if (entry.next !== undefined) {
      if (entry.next === "$next") {
        // Links to whatever sits below the macro instance.
      } else if (entry.next.startsWith("#")) {
        const nextId = entry.next.slice(1);
        if (!bodyIds.has(nextId) || nextId === entry.id) {
          errors.push(`${label}.body.${entry.id}.next points to a missing or self block`);
        }
      } else {
        errors.push(`${label}.body.${entry.id}.next must use #block or $next`);
      }
    }
    if (!allowedInputs.every((name) => name in inputs)) {
      continue;
    }
    void bodyIndex;
  }

  if (errors.length > 0) {
    return null;
  }
  return {
    type,
    category: category as BlockCategoryId,
    name: raw.name as LocalizedText,
    description: raw.description as LocalizedText,
    sentence: raw.sentence as LocalizedText,
    parts,
    previousStatement: true,
    nextStatement: true,
    ...(typeof raw.dangerous === "boolean" ? { dangerous: raw.dangerous } : {}),
    ...(Object.keys(defaults).length > 0 ? { defaults } : {}),
    body,
    helpers,
  };
}

export function validatePluginManifest(raw: unknown): PluginValidationResult {
  try {
    if (!isRecord(raw)) {
      return { ok: false, errors: ["Plugin must be a JSON object."] };
    }
    const errors: string[] = [];
    if (raw.format !== PLUGIN_FORMAT) {
      errors.push(`format must be "${PLUGIN_FORMAT}".`);
    }
    const id = typeof raw.id === "string" ? raw.id : "";
    if (!ID_PATTERN.test(id)) {
      errors.push("id must be 3–64 lowercase letters, digits, dots, dashes or underscores.");
    }
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    if (name.length < 2 || name.length > 120) {
      errors.push("name must be 2–120 characters.");
    }
    const version = typeof raw.version === "string" ? raw.version.trim() : "";
    if (version.length < 1 || version.length > 32) {
      errors.push("version must be a short string like 1.0.0.");
    }
    const author = typeof raw.author === "string" ? raw.author.trim() : "";
    if (author.length < 1 || author.length > 120) {
      errors.push("author must be 1–120 characters.");
    }
    const description = typeof raw.description === "string" ? raw.description.trim() : "";
    if (description.length < 3 || description.length > 600) {
      errors.push("description must be 3–600 characters.");
    }
    const permissions: string[] = [];
    if (raw.permissions !== undefined) {
      if (!Array.isArray(raw.permissions)) {
        errors.push('permissions must be a list such as [] or ["network"].');
      } else {
        for (const permission of raw.permissions) {
          if (typeof permission !== "string" || !ALLOWED_PERMISSIONS.has(permission)) {
            errors.push(`permission "${String(permission)}" is not allowed.`);
          } else if (!permissions.includes(permission)) {
            permissions.push(permission);
          }
        }
      }
    }
    const blocks: CommunityBlockManifest[] = [];
    if (
      !Array.isArray(raw.blocks) ||
      raw.blocks.length === 0 ||
      raw.blocks.length > MAX_PLUGIN_BLOCKS
    ) {
      errors.push(`blocks must contain 1 to ${MAX_PLUGIN_BLOCKS} custom blocks.`);
    } else {
      const seenTypes = new Set<string>();
      for (const [index, candidate] of raw.blocks.entries()) {
        const block = validateLocalizedBlock(candidate, index, errors);
        if (block) {
          if (seenTypes.has(block.type)) {
            errors.push(`blocks[${index}].type "${block.type}" is duplicated.`);
          }
          seenTypes.add(block.type);
          blocks.push(block);
        }
      }
    }
    if (errors.length > 0) {
      return { ok: false, errors: errors.slice(0, 20) };
    }
    return {
      ok: true,
      plugin: {
        format: PLUGIN_FORMAT,
        id,
        name,
        version,
        author,
        description,
        permissions,
        blocks,
      },
    };
  } catch (error) {
    return {
      ok: false,
      errors: [
        error instanceof Error
          ? `Plugin could not be read: ${error.message}`
          : "Plugin could not be read.",
      ],
    };
  }
}

export function pluginBlockDefinitions(plugin: PluginManifest): BlockDefinition[] {
  return plugin.blocks.map((block) => ({
    type: block.type,
    category: block.category,
    previousStatement: true,
    nextStatement: true,
    parts: block.parts,
    ...(block.dangerous ? { dangerous: true } : {}),
  }));
}

export interface PluginLocaleEntry {
  name: string;
  description: string;
  sentence: string;
  defaults?: Record<string, string>;
  options?: Record<string, string>;
}

export function localizedPluginText(text: LocalizedText, locale: "en" | "fa"): string {
  return locale === "fa" ? (text.fa ?? text.en) : text.en;
}

export function pluginLocaleEntries(
  plugin: PluginManifest,
  locale: "en" | "fa",
): Record<string, PluginLocaleEntry> {
  const entries: Record<string, PluginLocaleEntry> = {};
  for (const block of plugin.blocks) {
    const options: Record<string, string> = {};
    for (const part of block.parts) {
      if (part.kind === "field-dropdown") {
        for (const option of part.options) {
          options[option.labelKey] = option.value;
        }
      }
    }
    entries[block.type] = {
      name: localizedPluginText(block.name, locale),
      description: localizedPluginText(block.description, locale),
      sentence: localizedPluginText(block.sentence, locale),
      ...(block.defaults ? { defaults: block.defaults } : {}),
      ...(Object.keys(options).length > 0 ? { options } : {}),
    };
  }
  return entries;
}
