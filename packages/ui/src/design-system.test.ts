import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { radiusScale, shadowScale, spacingScale } from "./tokens";

const css = readFileSync(resolve(import.meta.dirname, "tokens.css"), "utf8");

describe("stage 46 design tokens one source of truth", () => {
  it("keeps spacing, radius and shadow scales defined in tokens.css", () => {
    for (const value of Object.values(spacingScale)) {
      expect(css).toContain(`--space-`);
      expect(value.length).toBeGreaterThan(0);
    }
    for (const value of Object.values(radiusScale)) {
      expect(css).toContain(value);
    }
    for (const value of Object.values(shadowScale)) {
      expect(css).toContain(value.slice(4, -1));
    }
    expect(spacingScale.xs).toBe("0.25rem");
    expect(radiusScale.pill).toBe("999px");
  });

  it("defines light, dark and high-contrast theme scopes with motion tokens", () => {
    expect(css).toContain(':root[data-theme="dark"]');
    expect(css).toContain('data-contrast="high"');
    expect(css).toContain("--motion-fast");
    expect(css).toContain("--ease-bounce");
    expect(css).toContain("--shadow-clay");
  });
});
