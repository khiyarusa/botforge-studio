import { CORE_BLOCKS } from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import { EXPORT_LANGUAGES, blockSupportRow, isBlockSupported } from "./compatibility";

describe("block compatibility matrix", () => {
  it("lists every browser block and marks supported languages explicitly", () => {
    for (const block of CORE_BLOCKS) {
      const row = blockSupportRow(block.type);
      expect(row.python).toBe(true);
      expect(row.typescript).toBe(true);
      expect(row.rust).toBe(false);
      expect(isBlockSupported("python", block.type)).toBe(true);
      expect(isBlockSupported("typescript", block.type)).toBe(true);
      expect(isBlockSupported("rust", block.type)).toBe(false);
    }
    expect(EXPORT_LANGUAGES).toEqual(["python", "typescript", "rust"]);
    expect(isBlockSupported("python", "not_a_block")).toBe(false);
  });
});
