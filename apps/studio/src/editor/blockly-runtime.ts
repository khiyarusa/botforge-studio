import * as BlocklyCore from "blockly/core";
import * as BlocklyEn from "blockly/msg/en";
import * as BlocklyFa from "blockly/msg/fa";

import { baseLocale, type Locale } from "../i18n";

type BlocklyNamespace = typeof BlocklyCore;

const maybeDefault = BlocklyCore as unknown as { default?: BlocklyNamespace };

/**
 * Vite's browser build exposes Blockly as named exports, while Node/Vitest's
 * CommonJS wrapper exposes the same namespace under `default`. This wrapper
 * keeps tests and production on one runtime.
 */
export const Blockly: BlocklyNamespace = maybeDefault.default ?? BlocklyCore;

const messages: Record<"en" | "fa", Record<string, string>> = {
  en: BlocklyEn as unknown as Record<string, string>,
  fa: BlocklyFa as unknown as Record<string, string>,
};

export function setBlocklyLocale(locale: Locale): void {
  Blockly.setLocale(messages[baseLocale(locale)]);
}
