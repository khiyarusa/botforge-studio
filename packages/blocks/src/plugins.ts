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
export const PLUGIN_FORMAT_V2 = "botforge.plugin.v2";
export const SUPPORTED_PLUGIN_FORMATS = [PLUGIN_FORMAT, PLUGIN_FORMAT_V2] as const;
export type PluginFormat = (typeof SUPPORTED_PLUGIN_FORMATS)[number];
export const PLUGIN_SDK_API_VERSION = "2.0";
export const PLUGIN_V1_DEPRECATION =
  "botforge.plugin.v1 is deprecated. New plugins should use botforge.plugin.v2; v1 remains supported and will not be removed before 3.0.";
export const MAX_PLUGIN_BLOCKS = 20;
export const MAX_PLUGIN_BODY_STEPS = 20;
export const MAX_PLUGIN_THEMES = 5;
export const MAX_PLUGIN_TUTORIAL_PACKS = 3;
export const MAX_PLUGIN_TUTORIAL_STEPS = 8;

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
  /** Value macros in SDK v2 return a socket instead of stacking statements. */
  output?: SocketType;
  previousStatement: boolean;
  nextStatement: boolean;
  dangerous?: boolean;
  defaults?: Record<string, string>;
  body: PluginMacroBlock[];
  helpers: PluginHelperBlock[];
}

export const PLUGIN_THEME_COLOR_KEYS = [
  "background",
  "surface",
  "surfaceSoft",
  "text",
  "muted",
  "primary",
  "primaryStrong",
  "onPrimary",
  "accent",
  "onAccent",
  "border",
  "focus",
] as const;

export type PluginThemeColorKey = (typeof PLUGIN_THEME_COLOR_KEYS)[number];
export type PluginThemePalette = Record<PluginThemeColorKey, string>;

export interface PluginTheme {
  id: string;
  name: LocalizedText;
  mode: "light" | "dark";
  palette: PluginThemePalette;
}

export interface PluginTutorialStep {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  tip?: LocalizedText;
}

export interface PluginTutorialPack {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  templateId?: string;
  steps: PluginTutorialStep[];
}

export interface PluginSignature {
  algorithm: "ECDSA-P256-SHA256";
  keyId: string;
  value: string;
}

export interface PluginManifest {
  format: PluginFormat;
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  permissions: string[];
  blocks: CommunityBlockManifest[];
  themes?: PluginTheme[];
  tutorials?: PluginTutorialPack[];
  signature?: PluginSignature;
}

export type PluginSignatureStatus =
  "unsigned" | "valid" | "invalid" | "unknown-key" | "unsupported";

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
  format: PluginFormat,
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
  const isValueMacro = raw.output !== undefined;
  if (isValueMacro) {
    if (format !== PLUGIN_FORMAT_V2) {
      errors.push(`${label}.output requires ${PLUGIN_FORMAT_V2}`);
    }
    if (!isSocket(raw.output)) {
      errors.push(`${label}.output has an unknown socket`);
    }
    if (raw.previousStatement === true || raw.nextStatement === true) {
      errors.push(`${label} is a value block and cannot be stacked with statements`);
    }
    if (raw.dangerous === true) {
      errors.push(`${label} value blocks cannot be dangerous`);
    }
  } else if (raw.previousStatement !== true || raw.nextStatement !== true) {
    errors.push(
      `${label} must be a stacked statement block (previousStatement and nextStatement true)`,
    );
  }
  if (raw.statementInputs !== undefined) {
    errors.push(`${label} cannot declare statement inputs in plugin SDK`);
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
    if (isValueMacro && raw.body.length !== 1) {
      errors.push(`${label}.body for a value block must contain exactly one expression block`);
    }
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
      if (isValueMacro) {
        if (
          !definition.output ||
          definition.category === "events" ||
          definition.previousStatement
        ) {
          errors.push(`${label}.body.${id} must use a value expression block, not "${entryType}"`);
          continue;
        }
      } else if (definition.category === "events" || !definition.previousStatement) {
        errors.push(`${label}.body.${id} must use a stacked action block, not "${entryType}"`);
        continue;
      }
      if (definition.dangerous) {
        errors.push(`${label}.body.${id} cannot use dangerous block "${entryType}"`);
        continue;
      }
      if ((definition.statementInputs ?? []).length > 0) {
        errors.push(`${label}.body.${id} cannot use a branching block in plugin SDK`);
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
  if (isValueMacro && body.length > 0) {
    const definition = getBlockDefinition(body[0]!.type);
    if (definition?.output !== raw.output) {
      errors.push(`${label}.output must match the body expression socket`);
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
      if (isValueMacro) {
        errors.push(`${label}.body.${entry.id}.next is not allowed in a value macro`);
      } else if (entry.next === "$next") {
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
    ...(isValueMacro ? { output: raw.output as SocketType } : {}),
    previousStatement: !isValueMacro,
    nextStatement: !isValueMacro,
    ...(typeof raw.dangerous === "boolean" ? { dangerous: raw.dangerous } : {}),
    ...(Object.keys(defaults).length > 0 ? { defaults } : {}),
    body,
    helpers,
  };
}

function hexLuminance(hex: string): number {
  const normalized = hex.replace("#", "");
  const channels = [0, 2, 4].map((offset) => {
    const value = Number.parseInt(normalized.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function themeContrast(first: string, second: string): number {
  const firstLum = hexLuminance(first);
  const secondLum = hexLuminance(second);
  return (Math.max(firstLum, secondLum) + 0.05) / (Math.min(firstLum, secondLum) + 0.05);
}

function validatePluginThemes(raw: unknown, format: PluginFormat, errors: string[]): PluginTheme[] {
  if (raw === undefined) {
    return [];
  }
  if (format !== PLUGIN_FORMAT_V2) {
    errors.push(`themes require ${PLUGIN_FORMAT_V2}.`);
  }
  if (!Array.isArray(raw) || raw.length > MAX_PLUGIN_THEMES) {
    errors.push(`themes must be a list of at most ${MAX_PLUGIN_THEMES} themes.`);
    return [];
  }
  const themes: PluginTheme[] = [];
  const ids = new Set<string>();
  for (const [index, item] of raw.entries()) {
    const label = `themes[${index}]`;
    if (!isRecord(item)) {
      errors.push(`${label} must be an object.`);
      continue;
    }
    const id = typeof item.id === "string" ? item.id : "";
    if (!ID_PATTERN.test(id) || ids.has(id)) {
      errors.push(`${label}.id must be a unique id like com.example.sunset.`);
      continue;
    }
    ids.add(id);
    if (!isLocalizedText(item.name)) {
      errors.push(`${label}.name needs English text and optional Persian.`);
      continue;
    }
    if (item.mode !== "light" && item.mode !== "dark") {
      errors.push(`${label}.mode must be "light" or "dark".`);
      continue;
    }
    if (!isRecord(item.palette)) {
      errors.push(`${label}.palette must be an object with hex colors.`);
      continue;
    }
    const palette = {} as PluginThemePalette;
    let validPalette = true;
    for (const key of PLUGIN_THEME_COLOR_KEYS) {
      const value = item.palette[key];
      if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value)) {
        errors.push(`${label}.palette.${key} must be a #RRGGBB color.`);
        validPalette = false;
      } else {
        palette[key] = value;
      }
    }
    if (!validPalette) {
      continue;
    }
    const checks: Array<[keyof PluginThemePalette, keyof PluginThemePalette]> = [
      ["text", "background"],
      ["text", "surface"],
      ["muted", "background"],
      ["onPrimary", "primary"],
      ["onAccent", "accent"],
    ];
    for (const [ink, background] of checks) {
      if (themeContrast(palette[ink], palette[background]) < 4.5) {
        errors.push(`${label}.palette.${ink} on ${background} must meet WCAG AA contrast.`);
      }
    }
    themes.push({
      id,
      name: item.name,
      mode: item.mode,
      palette,
    });
  }
  return themes;
}

function validatePluginTutorials(
  raw: unknown,
  format: PluginFormat,
  errors: string[],
): PluginTutorialPack[] {
  if (raw === undefined) {
    return [];
  }
  if (format !== PLUGIN_FORMAT_V2) {
    errors.push(`tutorials require ${PLUGIN_FORMAT_V2}.`);
  }
  if (!Array.isArray(raw) || raw.length > MAX_PLUGIN_TUTORIAL_PACKS) {
    errors.push(`tutorials must be a list of at most ${MAX_PLUGIN_TUTORIAL_PACKS} packs.`);
    return [];
  }
  const packs: PluginTutorialPack[] = [];
  const packIds = new Set<string>();
  for (const [packIndex, item] of raw.entries()) {
    const label = `tutorials[${packIndex}]`;
    if (!isRecord(item)) {
      errors.push(`${label} must be an object.`);
      continue;
    }
    const id = typeof item.id === "string" ? item.id : "";
    if (!ID_PATTERN.test(id) || packIds.has(id)) {
      errors.push(`${label}.id must be a unique tutorial pack id.`);
      continue;
    }
    packIds.add(id);
    if (!isLocalizedText(item.title) || !isLocalizedText(item.summary)) {
      errors.push(`${label} needs localized title and summary.`);
      continue;
    }
    if (
      item.templateId !== undefined &&
      (typeof item.templateId !== "string" || !/^[a-z0-9][a-z0-9-]{1,40}$/.test(item.templateId))
    ) {
      errors.push(`${label}.templateId must be a lowercase template id.`);
      continue;
    }
    if (
      !Array.isArray(item.steps) ||
      item.steps.length === 0 ||
      item.steps.length > MAX_PLUGIN_TUTORIAL_STEPS
    ) {
      errors.push(`${label}.steps needs 1 to ${MAX_PLUGIN_TUTORIAL_STEPS} steps.`);
      continue;
    }
    const steps: PluginTutorialStep[] = [];
    const stepIds = new Set<string>();
    for (const [stepIndex, step] of item.steps.entries()) {
      if (!isRecord(step)) {
        errors.push(`${label}.steps[${stepIndex}] must be an object.`);
        continue;
      }
      const stepId = typeof step.id === "string" ? step.id : "";
      if (!LOCAL_ID_PATTERN.test(stepId) || stepIds.has(stepId)) {
        errors.push(`${label}.steps[${stepIndex}].id is invalid or duplicated.`);
        continue;
      }
      stepIds.add(stepId);
      if (!isLocalizedText(step.title) || !isLocalizedText(step.body)) {
        errors.push(`${label}.steps[${stepIndex}] needs localized title and body.`);
        continue;
      }
      if (step.tip !== undefined && !isLocalizedText(step.tip)) {
        errors.push(`${label}.steps[${stepIndex}].tip must be localized text.`);
        continue;
      }
      steps.push({
        id: stepId,
        title: step.title,
        body: step.body,
        ...(step.tip ? { tip: step.tip as LocalizedText } : {}),
      });
    }
    if (steps.length === 0) {
      errors.push(`${label} has no valid steps.`);
      continue;
    }
    packs.push({
      id,
      title: item.title,
      summary: item.summary,
      ...(typeof item.templateId === "string" ? { templateId: item.templateId } : {}),
      steps,
    });
  }
  return packs;
}

function validatePluginSignatureField(
  raw: unknown,
  format: PluginFormat,
  errors: string[],
): PluginSignature | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (format !== PLUGIN_FORMAT_V2) {
    errors.push(`signature requires ${PLUGIN_FORMAT_V2}.`);
    return undefined;
  }
  if (!isRecord(raw)) {
    errors.push("signature must be an object with algorithm, keyId and value.");
    return undefined;
  }
  if (raw.algorithm !== "ECDSA-P256-SHA256") {
    errors.push('signature.algorithm must be "ECDSA-P256-SHA256".');
    return undefined;
  }
  const keyId = typeof raw.keyId === "string" ? raw.keyId : "";
  if (!ID_PATTERN.test(keyId)) {
    errors.push("signature.keyId is invalid.");
    return undefined;
  }
  const value = typeof raw.value === "string" ? raw.value : "";
  if (!/^[A-Za-z0-9+/=]{40,400}$/.test(value)) {
    errors.push("signature.value must be a base64 ECDSA signature.");
    return undefined;
  }
  return { algorithm: "ECDSA-P256-SHA256", keyId, value };
}

export function validatePluginManifest(raw: unknown): PluginValidationResult {
  try {
    if (!isRecord(raw)) {
      return { ok: false, errors: ["Plugin must be a JSON object."] };
    }
    const errors: string[] = [];
    const format = raw.format;
    if (format !== PLUGIN_FORMAT && format !== PLUGIN_FORMAT_V2) {
      errors.push(`format must be "${PLUGIN_FORMAT}" or "${PLUGIN_FORMAT_V2}".`);
    }
    const pluginFormat: PluginFormat =
      format === PLUGIN_FORMAT_V2 ? PLUGIN_FORMAT_V2 : PLUGIN_FORMAT;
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
        const block = validateLocalizedBlock(candidate, index, pluginFormat, errors);
        if (block) {
          if (seenTypes.has(block.type)) {
            errors.push(`blocks[${index}].type "${block.type}" is duplicated.`);
          }
          seenTypes.add(block.type);
          blocks.push(block);
        }
      }
    }
    if (
      pluginFormat === PLUGIN_FORMAT_V2 &&
      blocks.some((block) =>
        block.body.some((entry) => {
          const category = getBlockDefinition(entry.type)?.category;
          return category === "internet-api" || category === "ai" || category === "discord";
        }),
      ) &&
      !permissions.includes("network")
    ) {
      errors.push('permission "network" is required when a block body uses network blocks.');
    }
    const themes = validatePluginThemes(raw.themes, pluginFormat, errors);
    const tutorials = validatePluginTutorials(raw.tutorials, pluginFormat, errors);
    const signature = validatePluginSignatureField(raw.signature, pluginFormat, errors);
    if (errors.length > 0) {
      return { ok: false, errors: errors.slice(0, 20) };
    }
    return {
      ok: true,
      plugin: {
        format: pluginFormat,
        id,
        name,
        version,
        author,
        description,
        permissions,
        blocks,
        ...(themes.length > 0 ? { themes } : {}),
        ...(tutorials.length > 0 ? { tutorials } : {}),
        ...(signature ? { signature } : {}),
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
    ...(block.output ? { output: block.output } : { previousStatement: true, nextStatement: true }),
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

export function localizedPluginText(text: LocalizedText, locale: string): string {
  return locale === "fa" ? (text.fa ?? text.en) : text.en;
}

export function pluginLocaleEntries(
  plugin: PluginManifest,
  locale: string,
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

function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item === undefined ? null : item)).join(",")}]`;
  }
  const object = value as Record<string, unknown>;
  const keys = Object.keys(object)
    .filter((key) => object[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableJson(object[key])}`).join(",")}}`;
}

/** Canonical payload that publishers sign (same manifest without `signature`). */
export function canonicalPluginPayload(plugin: unknown): string {
  if (!isRecord(plugin)) {
    return stableJson(plugin);
  }
  const unsigned: Record<string, unknown> = { ...plugin };
  delete unsigned.signature;
  return stableJson(unsigned);
}

export const DEFAULT_TRUSTED_PLUGIN_KEYS: Record<string, JsonWebKey> = {
  "botforge-sample": {
    kty: "EC",
    crv: "P-256",
    x: "HzamuqJltyqLKdn1IIJZAGimX3oFOHPuA4l6F4Dnnao",
    y: "KHAKwI14Wp_9PUm48yqcwBFNagLf-ULzyAop418bQHM",
    key_ops: ["verify"],
    ext: true,
  },
  "botforge-community": {
    kty: "EC",
    crv: "P-256",
    x: "J_qHfwiUDBW3ExoDSWWNvnu9Vg1S8Pzkzg1EQ0w-1_o",
    y: "ODOpb4V62cpNGUXYd3mwQjbCNYRJN6o_BTnIYlGhPy4",
    key_ops: ["verify"],
    ext: true,
  },
};

function decodeBase64(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

/** Verifies an SDK v2 ECDSA package signature against trusted publisher keys. */
export async function verifyPluginSignature(
  plugin: PluginManifest,
  trustedKeys: Record<string, JsonWebKey> = DEFAULT_TRUSTED_PLUGIN_KEYS,
): Promise<PluginSignatureStatus> {
  if (!plugin.signature) {
    return "unsigned";
  }
  const subtle = typeof globalThis !== "undefined" ? globalThis.crypto?.subtle : undefined;
  if (!subtle) {
    return "unsupported";
  }
  const jwk = trustedKeys[plugin.signature.keyId];
  if (!jwk) {
    return "unknown-key";
  }
  const signatureBytes = decodeBase64(plugin.signature.value);
  if (!signatureBytes) {
    return "invalid";
  }
  try {
    const key = await subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, [
      "verify",
    ]);
    const payload = new TextEncoder().encode(canonicalPluginPayload(plugin));
    const valid = await subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      signatureBytes,
      payload,
    );
    return valid ? "valid" : "invalid";
  } catch {
    return "invalid";
  }
}

export function pluginDeprecationNotice(plugin: PluginManifest): string | null {
  return plugin.format === PLUGIN_FORMAT ? PLUGIN_V1_DEPRECATION : null;
}
