import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  blockFamilies,
  blockFamilySymbols,
  colorblindFamilies,
  contrastRatio,
  isReadable,
  themePalettes,
  type ThemeColorPair,
} from "./tokens";

const tokensCss = readFileSync(fileURLToPath(new URL("./tokens.css", import.meta.url)), "utf8");

function expectReadablePair(pair: ThemeColorPair) {
  expect(contrastRatio(pair.ink, pair.background)).toBeGreaterThanOrEqual(4.5);
  expect(isReadable(pair)).toBe(true);
}

describe("@botforge/ui design tokens", () => {
  it("keeps every block family readable in light and dark themes", () => {
    expect(blockFamilies).toHaveLength(17);
    for (const family of blockFamilies) {
      expect(family.light.background).not.toBe(family.light.ink);
      expectReadablePair(family.light);
      expectReadablePair(family.dark);
    }
  });

  it("keeps core UI palette pairs readable in all themes", () => {
    for (const palette of Object.values(themePalettes)) {
      expectReadablePair({ background: palette.background, ink: palette.text });
      expectReadablePair({ background: palette.surface, ink: palette.text });
      expectReadablePair({ background: palette.background, ink: palette.muted });
      expectReadablePair({ background: palette.primary, ink: palette.onPrimary });
      expectReadablePair({ background: palette.accent, ink: palette.onAccent });
    }
  });

  it("defines every block family color in tokens.css for both themes", () => {
    const normalizedCss = tokensCss.toLowerCase();
    for (const family of blockFamilies) {
      expect(normalizedCss).toContain(
        `--block-${family.id}-bg: ${family.light.background.toLowerCase()}`,
      );
      expect(normalizedCss).toContain(
        `--block-${family.id}-ink: ${family.light.ink.toLowerCase()}`,
      );
      expect(normalizedCss).toContain(
        `--block-${family.id}-bg: ${family.dark.background.toLowerCase()}`,
      );
      expect(normalizedCss).toContain(`--block-${family.id}-ink: ${family.dark.ink.toLowerCase()}`);
    }
  });

  it("keeps high-contrast palette values in tokens.css", () => {
    const normalizedCss = tokensCss.toLowerCase();
    for (const palette of [themePalettes.highContrastLight, themePalettes.highContrastDark]) {
      expect(normalizedCss).toContain(`--color-bg: ${palette.background.toLowerCase()}`);
      expect(normalizedCss).toContain(`--color-text: ${palette.text.toLowerCase()}`);
    }
  });

  it("keeps rounded claymorphism tokens for the v2 visual system", () => {
    expect(tokensCss).toContain("--radius-sm: 1rem");
    expect(tokensCss).toContain("--radius-md: 1.25rem");
    expect(tokensCss).toContain("--radius-lg: 1.5rem");
    expect(tokensCss).toContain("--radius-xl: 1.75rem");
    expect(tokensCss).toContain("--shadow-clay:");
  });

  it("respects reduced motion in CSS", () => {
    expect(tokensCss).toContain("prefers-reduced-motion: reduce");
    expect(tokensCss).toContain('[data-reduced-motion="true"]');
  });
});

describe("stage 27 color-safe block palette", () => {
  it("provides a readable colorblind-safe pair for every family and a unique symbol", () => {
    expect(colorblindFamilies).toHaveLength(blockFamilies.length);
    const familyIds = blockFamilies.map((family) => family.id);
    expect(colorblindFamilies.map((family) => family.id)).toEqual(familyIds);
    for (const family of colorblindFamilies) {
      expect(isReadable(family.light, 4.5), `${family.id}:light`).toBe(true);
      expect(isReadable(family.dark, 4.5), `${family.id}:dark`).toBe(true);
      expect(family.light.background).not.toBe(
        blockFamilies.find((candidate) => candidate.id === family.id)?.light.background,
      );
    }
    const symbols = familyIds.map((id) => blockFamilySymbols[id]);
    expect(new Set(symbols).size).toBe(familyIds.length);
    for (const symbol of symbols) {
      expect(symbol.length).toBeGreaterThan(0);
    }
  });
});
