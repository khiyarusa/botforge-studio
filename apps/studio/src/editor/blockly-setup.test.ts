import { describe, expect, it } from "vitest";

import {
  BLOCK_CATEGORIES,
  CORE_BLOCKS,
  getBlockDefinition,
  getBlocksByCategory,
  socketCheck,
} from "@botforge/blocks";

import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import { Blockly } from "./blockly-runtime";
import {
  buildAllBlocklyJson,
  buildBlocklyJson,
  buildBotForgeTheme,
  buildToolbox,
  registerBotForgeBlocks,
  resolveFontFamily,
  setBlocklyBlockMessages,
  socketDisplayName,
} from "./blockly-setup";

function placeholderNumbers(sentence: string): number[] {
  return [...sentence.matchAll(/%(\d+)/g)].map((match) => Number(match[1]));
}

describe("Blockly definitions and theme", () => {
  it("builds a valid localized Blockly JSON definition for every catalog block", () => {
    for (const messages of [en as Messages, fa as Messages]) {
      const jsonBlocks = buildAllBlocklyJson(messages);
      expect(jsonBlocks).toHaveLength(CORE_BLOCKS.length);

      for (const definition of CORE_BLOCKS) {
        const json = buildBlocklyJson(definition, messages);
        const parts = definition.parts ?? [];
        const sentence = String(json.message0);
        expect(placeholderNumbers(sentence)).toEqual(
          Array.from({ length: parts.length }, (_value, index) => index + 1),
        );
        expect(json.style).toBe(definition.category);
        expect(json.tooltip).toBeTruthy();
        if (definition.output) {
          expect(json.output).toBe(socketCheck(definition.output));
        }
        if (definition.previousStatement) {
          expect(json.previousStatement).toBeNull();
        }
        if (definition.nextStatement) {
          expect(json.nextStatement).toBeNull();
        }
        if (parts.length > 0) {
          expect(Array.isArray(json.args0)).toBe(true);
          expect((json.args0 as unknown[]).length).toBe(parts.length);
        }
        (definition.statementInputs ?? []).forEach((statementInput, index) => {
          const row = index + 1;
          expect(String(json[`message${row}`])).toContain("%1");
          expect(json[`args${row}`]).toEqual([
            { type: "input_statement", name: statementInput.name },
          ]);
        });
      }
    }
  });

  it("uses localized block text, defaults and socket names", () => {
    const definition = getBlockDefinition("text_literal");
    expect(definition).toBeDefined();
    const enJson = buildBlocklyJson(definition!, en as Messages);
    const faJson = buildBlocklyJson(definition!, fa as Messages);

    expect((enJson.args0 as Array<{ text: string }>)[0]?.text).toBe("Hello");
    expect((faJson.args0 as Array<{ text: string }>)[0]?.text).toBe("سلام");
    expect(socketDisplayName("table", en as Messages)).toBe("table");
    expect(socketDisplayName("table", fa as Messages)).toBe("جدول");
  });

  it("builds toolbox categories with all core blocks", () => {
    const toolbox = buildToolbox(fa as Messages);
    expect(toolbox.kind).toBe("categoryToolbox");
    expect(toolbox.contents).toHaveLength(BLOCK_CATEGORIES.length);
    for (const category of toolbox.contents) {
      expect(category.kind).toBe("category");
      expect(category.contents.map((item) => item.type)).toEqual(
        getBlocksByCategory(category.categorystyle ?? "events").map((block) => block.type),
      );
    }
  });

  it("builds readable themes for light, dark and high contrast", () => {
    const light = buildBotForgeTheme({ theme: "light", highContrast: false, font: "auto" }, "en");
    const dark = buildBotForgeTheme({ theme: "dark", highContrast: false, font: "auto" }, "fa");
    const highContrast = buildBotForgeTheme(
      { theme: "light", highContrast: true, font: "inter" },
      "en",
    );

    expect(light.blockStyles.events?.colourPrimary).toBe("#FFE08A");
    expect(dark.blockStyles.events?.colourPrimary).toBe("#5C4300");
    expect(light.getComponentStyle("workspaceBackgroundColour")).toBe("#FFF8F2");
    expect(dark.getComponentStyle("workspaceBackgroundColour")).toBe("#171224");
    expect(highContrast.getComponentStyle("workspaceBackgroundColour")).toBe("#FFFFFF");
    expect(resolveFontFamily({ font: "auto" }, "en")).toContain("Inter");
    expect(resolveFontFamily({ font: "auto" }, "fa")).toContain("Vazirmatn");
  });

  it("registers every block and uses current locale defaults in a headless workspace", () => {
    setBlocklyBlockMessages(en as Messages);
    registerBotForgeBlocks();
    const workspace = new Blockly.Workspace();

    try {
      for (const definition of CORE_BLOCKS) {
        const block = workspace.newBlock(definition.type);
        expect(block.type).toBe(definition.type);
        if (definition.output) {
          expect(block.outputConnection?.getCheck()).toEqual([socketCheck(definition.output)]);
        }
        for (const part of definition.parts ?? []) {
          if (part.kind === "input-value") {
            const input = block.getInput(part.name);
            expect(input?.connection?.getCheck()).toEqual([socketCheck(part.socket)]);
          }
        }
        block.dispose(false);
      }

      setBlocklyBlockMessages(fa as Messages);
      const faBlock = workspace.newBlock("text_literal");
      expect(faBlock.getFieldValue("value")).toBe("سلام");
      faBlock.dispose(false);
    } finally {
      setBlocklyBlockMessages(en as Messages);
      workspace.dispose();
    }
  });
});

describe("stage 27 color-safe block family alternative", () => {
  it("uses distinct colors and symbol prefixes when the colorblind palette is on", () => {
    const standard = buildBotForgeTheme(
      { theme: "light", highContrast: false, font: "auto", blockPalette: "default" },
      "en",
    );
    const colorblind = buildBotForgeTheme(
      { theme: "light", highContrast: false, font: "auto", blockPalette: "colorblind" },
      "en",
    );
    expect(colorblind.blockStyles.events?.colourPrimary).toBe("#0072B2");
    expect(colorblind.blockStyles.events?.colourPrimary).not.toBe(
      standard.blockStyles.events?.colourPrimary,
    );
    const toolbox = buildToolbox(en as Messages, [], true);
    expect(toolbox.contents[0]?.name).toContain("▶");
    expect(buildToolbox(en as Messages, [], false).contents[0]?.name).not.toContain("▶");
  });
});
