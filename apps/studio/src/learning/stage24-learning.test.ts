import { CORE_BLOCKS, getBlockDefinition } from "@botforge/blocks";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import snippets from "../../../../fixtures/tutorials/stage24-snippets.json";
import { explainBlock } from "./block-explain";

const STAGE_24_BLOCKS = [
  "try_catch",
  "retry_backoff",
  "fallback_reply",
  "dead_letter",
  "delay_ms",
  "schedule_job",
  "rate_limit",
  "debounce",
  "per_user_lock",
  "assert_condition",
  "regex_matches",
  "text_sanitize",
  "text_mask",
] as const;

function actionDoc(): string {
  const candidates = [
    resolve(process.cwd(), "../../docs/03-block-catalog.md"),
    resolve(process.cwd(), "docs/03-block-catalog.md"),
  ];
  const file = candidates.find((candidate) => existsSync(candidate));
  if (!file) {
    throw new Error("missing block catalog doc");
  }
  return readFileSync(file, "utf8");
}

describe("stage 24 block learning coverage", () => {
  it("ships EN and FA text, examples and tutorial snippets for every new block", () => {
    const docs = actionDoc();
    const snippetBlocks = snippets.blocks as Record<
      string,
      { en: { title: string; snippet: string }; fa: { title: string; snippet: string } }
    >;
    for (const blockType of STAGE_24_BLOCKS) {
      expect(getBlockDefinition(blockType), blockType).toBeDefined();
      expect(docs, `docs:${blockType}`).toContain(`\`${blockType}\``);
      expect(docs, `docs example:${blockType}`).toContain("مثال");
      for (const [locale, messages] of [
        ["en", en as Messages],
        ["fa", fa as Messages],
      ] as const) {
        const text = (
          messages.blocks as unknown as Record<
            string,
            { name: string; description: string; sentence: string }
          >
        )[blockType];
        expect(text?.name, `${locale}:${blockType}:name`).toBeTruthy();
        expect(text?.description, `${locale}:${blockType}:description`).toBeTruthy();
        expect(text?.sentence, `${locale}:${blockType}:sentence`).toBeTruthy();
        const explanation = explainBlock(blockType, messages);
        expect(explanation, `${locale}:${blockType}:explain`).not.toBeNull();
        expect(explanation!.example.length, `${locale}:${blockType}:example`).toBeGreaterThan(2);
        expect(explanation!.example, `${locale}:${blockType}:placeholder`).not.toContain("%");
        expect(explanation!.lesson.length, `${locale}:${blockType}:lesson`).toBeGreaterThan(5);
      }
      const snippet = snippetBlocks[blockType];
      expect(snippet, `snippet:${blockType}`).toBeDefined();
      expect(snippet!.en.snippet.length).toBeGreaterThan(10);
      expect(snippet!.fa.snippet.length).toBeGreaterThan(10);
      expect(snippet!.fa.snippet).toMatch(/[\u0600-\u06FF]/);
    }
    expect(STAGE_24_BLOCKS.every((type) => CORE_BLOCKS.some((block) => block.type === type))).toBe(
      true,
    );
  });
});
