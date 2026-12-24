import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { observeTextRelayout } from "../editor/text-relayout";
import { hasSafeTextLayout, verticalTextReason } from "@botforge/ui";

const root = resolve(process.cwd(), "../..");
const studioCss = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
const sharedCss = readFileSync(resolve(root, "packages/ui/src/text-layout.css"), "utf8");

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function collectCssFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === "node_modules" || entry === "dist" || entry === "target") continue;
    if (statSync(full).isDirectory()) out.push(...collectCssFiles(full));
    else if (entry.endsWith(".css")) out.push(full);
  }
  return out;
}

describe("stage 64 vertical-letter regression contracts", () => {
  it("fuzzes random fa/en/mixed strings at random label, chip and sidebar widths", () => {
    const random = makeRandom(0x6000_0064);
    const alphabet = ["a", "Z", "ی", "ف", " ", "-", "1", "é", "🚀", "\u200c", "ب", "x"];
    for (let index = 0; index < 500; index += 1) {
      const length = 5 + Math.floor(random() * 35);
      let text = "label ";
      for (let char = 0; char < length; char += 1) {
        text += alphabet[Math.floor(random() * alphabet.length)];
      }
      const width = 48 + Math.floor(random() * 296);
      const fontSize = 10 + Math.floor(random() * 10);
      const lines = 1 + Math.floor(random() * 3);
      const measurement = {
        text,
        width,
        height: lines * fontSize * 1.35,
        fontSize,
        lineHeight: fontSize * 1.35,
        writingMode: "horizontal-tb",
        wordBreak: "normal",
      };
      expect(verticalTextReason(measurement), JSON.stringify(measurement)).toBeNull();
      expect(hasSafeTextLayout(measurement)).toBe(true);
      expect(verticalTextReason({ ...measurement, width: fontSize * 0.7 })).toBe("narrow-column");
    }
  });

  it("keeps prose and locale CSS free of vertical writing, break-all and fixed label widths", () => {
    const css = `${studioCss}\n${sharedCss}`;
    expect(css).not.toMatch(/writing-mode:\s*vertical-/);
    expect(css).not.toMatch(/word-break:\s*break-all/);
    expect(studioCss).not.toMatch(/overflow-wrap:\s*anywhere/);
    expect(sharedCss.match(/overflow-wrap:\s*anywhere/g)).toEqual(["overflow-wrap: anywhere"]);
    expect(sharedCss).toContain("allowlist:");
    expect(css).toContain(".bf-text");
    expect(css).toContain(".bf-text-label");
    expect(css).toContain("min-inline-size: 4ch");
    expect(studioCss).not.toMatch(/\.toolbar-button\s*\{[^}]*(?<!-)width:\s*2\.65rem/);
  });

  it("sweeps every CSS file for forbidden vertical-letter declarations", () => {
    const files = [
      ...collectCssFiles(resolve(root, "apps")),
      ...collectCssFiles(resolve(root, "packages")),
    ];
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (/writing-mode:\s*vertical-/.test(text)) offenders.push(`${file}: writing-mode`);
      if (/word-break:\s*break-all/.test(text)) offenders.push(`${file}: break-all`);
      if (/overflow-wrap:\s*anywhere/.test(text)) {
        // Code-heavy panels may allow anywhere only with an explicit allowlist comment.
        const lines = text.split("\n");
        lines.forEach((line, index) => {
          if (line.includes("overflow-wrap: anywhere")) {
            const nearby = lines.slice(Math.max(0, index - 3), index).join("\n");
            if (!nearby.includes("allowlist")) offenders.push(`${file}:${index + 1}: anywhere`);
          }
        });
      }
    }
    expect(offenders).toEqual([]);
  });

  it("relayouts block labels and chrome after fonts load and coalesces frames", () => {
    const frames: Array<() => void> = [];
    const blocks = [{ render: vi.fn() }, { render: vi.fn() }];
    const workspace = {
      render: vi.fn(),
      resize: vi.fn(),
      getAllBlocks: vi.fn(() => blocks),
    };
    const listener: { current: (() => void) | null } = { current: null };
    const addEventListener = vi.fn((_name: string, fn: () => void) => {
      listener.current = fn;
    });
    const removeEventListener = vi.fn();
    const fontListeners = new Map<string, () => void>();
    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;
    vi.stubGlobal("window", {
      addEventListener,
      removeEventListener,
      requestAnimationFrame: (callback: () => void) => {
        frames.push(callback);
        return frames.length;
      },
      cancelAnimationFrame: vi.fn(),
      matchMedia: () => null,
    });
    vi.stubGlobal("document", {
      fonts: {
        ready: Promise.resolve(),
        addEventListener: (name: string, fn: () => void) => fontListeners.set(name, fn),
        removeEventListener: vi.fn(),
      },
    });
    try {
      const stop = observeTextRelayout(() => workspace);
      listener.current?.();
      fontListeners.get("loadingdone")?.();
      expect(frames).toHaveLength(1);
      frames.shift()!();
      expect(blocks[0]!.render).toHaveBeenCalledTimes(1);
      expect(workspace.render).toHaveBeenCalledTimes(1);
      expect(workspace.resize).toHaveBeenCalledTimes(1);
      stop();
      stop();
      expect(removeEventListener).toHaveBeenCalled();
    } finally {
      vi.stubGlobal("window", originalWindow);
      vi.stubGlobal("document", originalDocument);
    }
  });
});
