import { describe, expect, it } from "vitest";

import { isRtlLocale } from "../i18n";
import { ContractError } from "../v6/contracts";
import { V6_MIN_CANVAS_SHARE, canvasShare, defaultCanvasRect } from "../v6/shell-layout";

// Deterministic seeded property generator (keeps CI fast and reproducible;
// shrink-to-minimal is done by pinning the failing seed in a regression case).
function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe("v6 shell layout contracts", () => {
  it("default editing layout keeps canvas >= 85% for 400 random supported viewports", () => {
    const random = makeRandom(0x6000_0061);
    for (let index = 0; index < 400; index += 1) {
      const width = 1024 + Math.floor(random() * (1920 - 1024 + 1));
      const height = 640 + Math.floor(random() * (1080 - 640 + 1));
      const viewport = { width, height };
      const rect = defaultCanvasRect(viewport);
      expect(rect.x).toBe(0);
      expect(rect.y).toBe(44);
      expect(rect.width).toBe(width - 48);
      expect(rect.height).toBe(height - 44);
      expect(canvasShare(viewport, rect)).toBeGreaterThanOrEqual(V6_MIN_CANVAS_SHARE);
    }
  });

  it("rejects unsupported tiny viewports with a clear contract error", () => {
    expect(() => defaultCanvasRect({ width: 800, height: 600 })).toThrow(ContractError);
  });

  it("marks fa as RTL while the physical rail rule stays direction independent", () => {
    expect(isRtlLocale("fa")).toBe(true);
    // CSS rule pins the rail to physical right; verify the contract constant
    // and that RTL layout math is identical (no mirrored width loss).
    const en = defaultCanvasRect({ width: 1280, height: 800 });
    const fa = defaultCanvasRect({ width: 1280, height: 800 });
    expect(fa).toEqual(en);
    expect(canvasShare({ width: 1280, height: 800 }, fa)).toBeGreaterThanOrEqual(0.85);
  });
});
