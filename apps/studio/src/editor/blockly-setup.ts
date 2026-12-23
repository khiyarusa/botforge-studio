import {
  BLOCK_CATEGORIES,
  CORE_BLOCKS,
  socketCheck,
  type BlockDefinition,
  type SocketType,
} from "@botforge/blocks";
import type * as BlocklyTypes from "blockly/core";
import {
  blockFamilies,
  blockFamilySymbols,
  colorblindFamilies,
  themePalettes,
  type BlockFamilyId,
} from "@botforge/ui";

import { en } from "../locales/messages";
import type { Locale, Messages } from "../i18n";
import type { AppSettings, FontChoice } from "../settings";
import { Blockly } from "./blockly-runtime";

interface BlockLocaleText {
  name: string;
  description: string;
  sentence: string;
  defaults?: Record<string, string>;
  options?: Record<string, string>;
  statements?: Record<string, string>;
}

type BlockTextMap = Record<string, BlockLocaleText>;
type CategoryTextMap = Record<string, string>;

let activeMessages: Messages = en;
const registeredBlockTypes = new Set<string>();

export function setBlocklyBlockMessages(messages: Messages): void {
  activeMessages = messages;
}

function blockText(type: string, messages: Messages = activeMessages): BlockLocaleText {
  const blocks = messages.blocks as unknown as BlockTextMap;
  const text = blocks[type];

  if (!text) {
    throw new Error(`Missing block locale entry for ${type}`);
  }

  return text;
}

function defaultValueFor(
  type: string,
  fieldName: string,
  messages: Messages,
  fallback: string,
): string {
  return blockText(type, messages).defaults?.[fieldName] ?? fallback;
}

export function buildBlocklyJson(
  definition: BlockDefinition,
  messages: Messages = activeMessages,
): Record<string, unknown> {
  const text = blockText(definition.type, messages);
  const json: Record<string, unknown> = {
    type: definition.type,
    style: definition.category,
    tooltip: text.description,
    message0: text.sentence,
  };

  if (definition.output) {
    json.output = socketCheck(definition.output);
  }

  if (definition.previousStatement) {
    json.previousStatement = null;
  }

  if (definition.nextStatement) {
    json.nextStatement = null;
  }

  const parts = definition.parts ?? [];

  if (parts.length > 0) {
    json.args0 = parts.map((part) => {
      switch (part.kind) {
        case "field-text":
          return {
            type: "field_input",
            name: part.name,
            text: defaultValueFor(definition.type, part.name, messages, ""),
          };
        case "field-number": {
          const rawDefault = defaultValueFor(definition.type, part.name, messages, "0");
          const parsed = Number(rawDefault);
          return {
            type: "field_number",
            name: part.name,
            value: Number.isFinite(parsed) ? parsed : 0,
            ...(part.min !== undefined ? { min: part.min } : {}),
            ...(part.max !== undefined ? { max: part.max } : {}),
          };
        }
        case "field-dropdown":
          return {
            type: "field_dropdown",
            name: part.name,
            options: part.options.map((option) => [
              text.options?.[option.labelKey] ?? option.value,
              option.value,
            ]),
          };
        case "input-value":
          return {
            type: "input_value",
            name: part.name,
            check: socketCheck(part.socket),
          };
      }
    });
  }

  (definition.statementInputs ?? []).forEach((statementInput, index) => {
    const row = index + 1;
    json[`message${row}`] = text.statements?.[statementInput.labelKey] ?? "%1";
    json[`args${row}`] = [
      {
        type: "input_statement",
        name: statementInput.name,
      },
    ];
  });

  return json;
}

export function buildAllBlocklyJson(
  messages: Messages = activeMessages,
): Array<Record<string, unknown>> {
  return CORE_BLOCKS.map((definition) => buildBlocklyJson(definition, messages));
}

function registerDefinitions(
  definitionsList: readonly BlockDefinition[],
  messages?: Messages,
): void {
  const fresh = definitionsList.filter((definition) => !registeredBlockTypes.has(definition.type));
  if (fresh.length === 0) {
    return;
  }
  const definitions: Record<string, { init(this: BlocklyTypes.Block): void }> = {};
  for (const definition of fresh) {
    registeredBlockTypes.add(definition.type);
    definitions[definition.type] = {
      init(this: BlocklyTypes.Block) {
        this.jsonInit(buildBlocklyJson(definition, messages ?? activeMessages));
      },
    };
  }
  Blockly.common.defineBlocks(definitions);
}

export function registerBotForgeBlocks(): void {
  registerDefinitions(CORE_BLOCKS);
}

export function registerPluginBlocks(
  definitionsList: readonly BlockDefinition[],
  messages: Messages = activeMessages,
): void {
  registerDefinitions(definitionsList, messages);
}

export function buildToolbox(
  messages: Messages = activeMessages,
  extraDefinitions: readonly BlockDefinition[] = [],
  colorblind = false,
) {
  const categories = messages.blockCategories as unknown as CategoryTextMap;
  const allDefinitions = [...CORE_BLOCKS, ...extraDefinitions];

  return {
    kind: "categoryToolbox",
    contents: BLOCK_CATEGORIES.map((category) => ({
      kind: "category",
      name: colorblind
        ? `${blockFamilySymbols[category]} ${categories[category] ?? category}`
        : (categories[category] ?? category),
      categorystyle: category,
      contents: allDefinitions
        .filter((block) => block.category === category)
        .map((block) => ({
          kind: "block",
          type: block.type,
        })),
    })),
  };
}

function mixHex(first: string, second: string, weight: number): string {
  const parse = (hex: string) => {
    const normalized = hex.replace("#", "");
    return [
      Number.parseInt(normalized.slice(0, 2), 16),
      Number.parseInt(normalized.slice(2, 4), 16),
      Number.parseInt(normalized.slice(4, 6), 16),
    ] as const;
  };
  const firstRgb = parse(first);
  const secondRgb = parse(second);
  const mixed = firstRgb.map((channel, index) =>
    Math.round(channel * (1 - weight) + (secondRgb[index] ?? channel) * weight),
  );
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

const fontFamilies: Record<FontChoice, string> = {
  auto: '"Inter Variable", "Vazirmatn Variable", sans-serif',
  inter: '"Inter Variable", sans-serif',
  vazirmatn: '"Vazirmatn Variable", "IBM Plex Sans Arabic", sans-serif',
  "ibm-plex": '"IBM Plex Sans Arabic", "Vazirmatn Variable", sans-serif',
  "noto-naskh": '"Noto Naskh Arabic", "Vazirmatn Variable", serif',
  "jetbrains-mono": '"JetBrains Mono Variable", ui-monospace, monospace',
};

export function resolveFontFamily(settings: Pick<AppSettings, "font">, locale: Locale): string {
  if (settings.font === "auto" && (locale === "fa" || locale === "ar")) {
    return '"Vazirmatn Variable", "IBM Plex Sans Arabic", "Noto Naskh Arabic", sans-serif';
  }
  return fontFamilies[settings.font];
}

export function buildBotForgeTheme(
  settings: Pick<AppSettings, "theme" | "highContrast" | "font"> & {
    blockPalette?: AppSettings["blockPalette"];
  },
  locale: Locale,
) {
  const palette = settings.highContrast
    ? settings.theme === "dark"
      ? themePalettes.highContrastDark
      : themePalettes.highContrastLight
    : themePalettes[settings.theme];
  const activeFamilies =
    settings.blockPalette === "colorblind" ? colorblindFamilies : blockFamilies;

  const blockStyles = Object.fromEntries(
    activeFamilies.map((family) => {
      const pair = settings.theme === "dark" ? family.dark : family.light;
      return [
        family.id,
        {
          colourPrimary: pair.background,
          colourSecondary: mixHex(pair.background, pair.ink, 0.24),
          colourTertiary: mixHex(pair.background, pair.ink, 0.36),
          hat: pair.background,
        },
      ];
    }),
  );

  const categoryStyles = Object.fromEntries(
    activeFamilies.map((family) => [
      family.id,
      {
        colour: settings.theme === "dark" ? family.dark.background : family.light.background,
      },
    ]),
  ) as Record<BlockFamilyId, { colour: string }>;

  const variant = settings.blockPalette === "colorblind" ? "colorblind" : "classic";
  return Blockly.Theme.defineTheme(
    `botforge-${settings.theme}-${settings.highContrast ? "high" : "standard"}-${variant}-${settings.font}`,
    {
      name: `botforge-${settings.theme}-${settings.highContrast ? "high" : "standard"}-${variant}-${settings.font}`,
      base: Blockly.Themes.Zelos,
      blockStyles,
      categoryStyles,
      componentStyles: {
        workspaceBackgroundColour: palette.background,
        toolboxBackgroundColour: palette.surface,
        toolboxForegroundColour: palette.text,
        flyoutBackgroundColour: palette.surfaceSoft,
        flyoutForegroundColour: palette.text,
        flyoutOpacity: 1,
        scrollbarColour: palette.muted,
        scrollbarOpacity: 0.45,
        insertionMarkerColour: palette.primary,
        insertionMarkerOpacity: 0.4,
        markerColour: palette.primary,
        cursorColour: palette.primary,
        selectedGlowColour: palette.primary,
        selectedGlowOpacity: 0.3,
      },
      fontStyle: {
        family: resolveFontFamily(settings, locale),
        weight: "600",
        size: 11,
      },
      startHats: true,
    },
  );
}

export function socketDisplayName(socket: SocketType, messages: Messages = activeMessages): string {
  const sockets = messages.sockets as unknown as Record<string, string>;
  return sockets[socket] ?? socket;
}

export const BLOCKLY_GRID_SPACING = 28;
