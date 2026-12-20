import { CORE_BLOCKS } from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import { readFixture } from "./test-fixtures";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function readDocsFile(relativePath: string): string {
  void readFixture;
  const candidates = [
    resolve(process.cwd(), "../../docs", relativePath),
    resolve(process.cwd(), "docs", relativePath),
    resolve(process.cwd(), "../docs", relativePath),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error(`Docs file not found: ${relativePath}`);
  }
  return readFileSync(found, "utf8");
}

describe("block documentation", () => {
  it("documents every catalog block with an example", () => {
    const markdown = readDocsFile("03-block-catalog.md");
    for (const block of CORE_BLOCKS) {
      expect(markdown, `missing docs for ${block.type}`).toContain(`\`${block.type}\``);
    }
    expect(markdown).toContain("مثال");
    expect(markdown).toContain("dangerous");
  });
});
