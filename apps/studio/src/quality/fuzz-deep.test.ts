import { describe, expect, it } from "vitest";

import { validatePluginManifest } from "@botforge/blocks";

import { blocklyStateToIr } from "../ir/from-blockly";
import { validateIrJson } from "../ir/validate";
import { ProjectFileError, parseProjectFileDetailed } from "../project-file";
import { scanSharedText, validateTemplatePackage } from "../community/model";

const ITERATIONS = Math.max(
  10,
  Number.parseInt(process.env.BOTFORGE_FUZZ_ITERATIONS ?? "300", 10) || 300,
);

class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state;
  }
  int(max: number): number {
    return this.next() % Math.max(1, max);
  }
  pick<T>(items: readonly T[]): T {
    return items[this.int(items.length)]!;
  }
}

const CHARS = [
  "{",
  "}",
  "[",
  "]",
  '"',
  ":",
  ",",
  "\\",
  "\n",
  "\r",
  "\t",
  "\u0000",
  "a",
  "Z",
  "0",
  "9",
  " ",
  "/",
  "start",
  "blocks",
  "formatVersion",
  "irVersion",
  "plugin_",
  "script",
  "https://",
  "🤖",
  "سلام",
  "🙂",
];

function randomText(rng: Rng, maxLength: number): string {
  const length = rng.int(maxLength + 1);
  let value = "";
  for (let index = 0; index < length; index += 1) {
    value += rng.pick(CHARS);
  }
  return value;
}

function randomValue(rng: Rng, depth = 0): unknown {
  const choice = rng.int(depth > 2 ? 6 : 8);
  if (choice === 0) return null;
  if (choice === 1) return rng.int(2) === 0;
  if (choice === 2) return rng.next() - 1_000_000_000;
  if (choice === 3) return randomText(rng, 24);
  if (choice === 4) return [];
  if (choice === 5) return {};
  if (choice === 6) {
    return Array.from({ length: rng.int(4) }, () => randomValue(rng, depth + 1));
  }
  const result: Record<string, unknown> = {};
  for (let index = 0; index < rng.int(4); index += 1) {
    result[randomText(rng, 8)] = randomValue(rng, depth + 1);
  }
  return result;
}

describe(`deep fuzzing of every untrusted parser (${ITERATIONS} inputs)`, () => {
  it("IR loader, project parser, block JSON, template import and plugin manifests never crash", () => {
    const rng = new Rng(0x20f0020f);
    const perTarget = Math.max(1, Math.ceil(ITERATIONS / 5));
    for (let index = 0; index < perTarget; index += 1) {
      const text = randomText(rng, 120);
      const irReport = validateIrJson(text);
      expect(typeof irReport.valid).toBe("boolean");
      expect(Array.isArray(irReport.diagnostics)).toBe(true);
      expect(JSON.stringify(irReport)).not.toContain("undefined");
    }
    for (let index = 0; index < perTarget; index += 1) {
      const raw = index % 2 === 0 ? randomText(rng, 180) : JSON.stringify(randomValue(rng));
      try {
        const parsed = parseProjectFileDetailed(raw);
        expect(parsed.file.formatVersion).toBeGreaterThanOrEqual(1);
      } catch (error) {
        expect(error, `project parser crashed on ${raw.slice(0, 80)}`).toBeInstanceOf(
          ProjectFileError,
        );
      }
    }
    for (let index = 0; index < perTarget; index += 1) {
      const candidate =
        index % 3 === 0
          ? randomValue(rng)
          : { blocks: randomValue(rng), variables: randomValue(rng) };
      const ir = blocklyStateToIr(candidate as never, {
        id: "fuzz",
        name: "Fuzz",
      });
      expect(Array.isArray(ir.blocks)).toBe(true);
      expect(ir.irVersion).toBe(5);
    }
    for (let index = 0; index < perTarget; index += 1) {
      const value = index % 2 === 0 ? randomValue(rng) : randomText(rng, 160);
      const pkg = validateTemplatePackage(value);
      expect(typeof pkg.result.ok).toBe("boolean");
      expect(Array.isArray(pkg.result.errors)).toBe(true);
      const scan = scanSharedText(randomText(rng, 200));
      expect(typeof scan.result.ok).toBe("boolean");
      if (!scan.result.ok) {
        expect(scan.result.errors.length).toBeGreaterThan(0);
        expect(scan.result.errors[0]?.code).toBeTruthy();
      }
    }
    for (let index = 0; index < perTarget; index += 1) {
      const value = index % 2 === 0 ? randomValue(rng) : randomText(rng, 160);
      const plugin = validatePluginManifest(value);
      expect(typeof plugin.ok).toBe("boolean");
      if (!plugin.ok) {
        expect(Array.isArray(plugin.errors)).toBe(true);
      }
    }
  }, 300_000);
});
