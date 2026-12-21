import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

function repoFile(path: string): string {
  const candidates = [resolve(process.cwd(), "../..", path), resolve(process.cwd(), path)];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error(`Missing repository file: ${path}`);
  }
  return readFileSync(found, "utf8");
}

describe("community governance and contribution safety (stage 15)", () => {
  it("publishes a continuation guide, security review and contribution paths without secrets", () => {
    const community = repoFile("COMMUNITY.md");
    for (const phrase of [
      "MIT OR Apache-2.0",
      "Maintainer rotation",
      "without one owner",
      "Never paste a real bot token",
      "Translations",
      "Showcase and challenges",
    ]) {
      expect(community).toContain(phrase);
    }
    const governance = repoFile("docs/27-community-governance.md");
    expect(governance).toContain("بازبینی امنیتی");
    expect(governance).toContain("good first issue");
    expect(governance).toContain("localStorage");
    expect(governance).toContain("English summary");
  });
});
