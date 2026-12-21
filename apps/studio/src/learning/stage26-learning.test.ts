import { getBlockDefinition } from "@botforge/blocks";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import snippets from "../../../../fixtures/tutorials/stage26-snippets.json";
import { explainBlock } from "./block-explain";

const STAGE_26_BLOCKS = [
  "analytics_track",
  "analytics_funnel",
  "analytics_count",
  "analytics_dau",
  "analytics_error_rate",
] as const;

function docs(): string {
  const candidates = [
    resolve(process.cwd(), "../../docs/03-block-catalog.md"),
    resolve(process.cwd(), "docs/03-block-catalog.md"),
  ];
  const file = candidates.find((candidate) => existsSync(candidate));
  if (!file) throw new Error("missing block catalog doc");
  return readFileSync(file, "utf8");
}

describe("stage 26 analytics block learning coverage", () => {
  it("ships EN/FA text, docs examples and tutorial snippets", () => {
    const markdown = docs();
    const snippetMap = snippets.blocks as Record<
      string,
      { en: { snippet: string }; fa: { snippet: string } }
    >;
    for (const blockType of STAGE_26_BLOCKS) {
      expect(getBlockDefinition(blockType)).toBeDefined();
      expect(markdown).toContain(`\`${blockType}\``);
      for (const [locale, messages] of [
        ["en", en as Messages],
        ["fa", fa as Messages],
      ] as const) {
        const explanation = explainBlock(blockType, messages);
        expect(explanation, `${locale}:${blockType}`).not.toBeNull();
        expect(explanation!.example).not.toContain("%");
        expect(explanation!.description.length).toBeGreaterThan(5);
      }
      expect(snippetMap[blockType]!.en.snippet.length).toBeGreaterThan(5);
      expect(snippetMap[blockType]!.fa.snippet).toMatch(/[\u0600-\u06FF]/);
    }
  });
});
