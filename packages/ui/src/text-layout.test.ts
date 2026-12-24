import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { hasSafeTextLayout, verticalTextReason, type TextMeasurement } from "./text-layout";

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const corpus = [
  "Explain this block and show one example",
  "راهنمای بلوک انتخاب‌شده و یک مثال کوتاه",
  "ربات خوش‌آمد 🌱 123 café",
  "پروژه ربات فروشگاه من با یک نام طولانی",
  "A very long project label with numbers 123456 and emoji 🚀",
];

describe("shared text layout contract", () => {
  it("accepts mixed locale strings at readable label/chip/sidebar widths", () => {
    const random = makeRandom(0x6000_0064);
    for (let index = 0; index < 500; index += 1) {
      const text = corpus[Math.floor(random() * corpus.length)]!;
      const fontSize = 10 + Math.floor(random() * 11);
      const measurement: TextMeasurement = {
        text,
        width: 48 + Math.floor(random() * 300),
        height: (1 + Math.floor(random() * 3)) * fontSize * 1.4,
        fontSize,
        lineHeight: fontSize * 1.4,
        writingMode: "horizontal-tb",
        wordBreak: "normal",
      };
      expect(verticalTextReason(measurement), JSON.stringify(measurement)).toBeNull();
      expect(hasSafeTextLayout(measurement)).toBe(true);
    }
  });

  it("catches narrow columns, vertical writing, break-all and stacked short labels", () => {
    const base = {
      text: "Explain block",
      width: 120,
      height: 20,
      fontSize: 14,
      lineHeight: 20,
    };
    expect(verticalTextReason({ ...base, width: 10 })).toBe("narrow-column");
    expect(verticalTextReason({ ...base, writingMode: "vertical-rl" })).toBe(
      "vertical-writing-mode",
    );
    expect(verticalTextReason({ ...base, height: 40, wordBreak: "break-all" })).toBe(
      "word-break-break-all",
    );
    expect(verticalTextReason({ ...base, height: 80 })).toBe("short-label-over-3-lines");
  });

  it("ships composable utilities without global prose break-all", () => {
    const css = readFileSync(resolve(import.meta.dirname, "text-layout.css"), "utf8");
    expect(css).toContain(".bf-text");
    expect(css).toContain(".bf-text-label");
    expect(css).toContain("min-inline-size: 4ch");
    expect(css).toContain("overflow-wrap: break-word");
    expect(css).not.toContain("word-break: break-all");
    expect(css).not.toContain("writing-mode: vertical-");
  });
});
