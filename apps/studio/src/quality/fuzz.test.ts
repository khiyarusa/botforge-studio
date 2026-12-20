import { describe, expect, it } from "vitest";

import { blocklyStateToIr } from "../ir/from-blockly";
import { migrateIrObject } from "../ir/migrate";
import type { ProjectIr } from "../ir/types";
import { validateIrJson } from "../ir/validate";
import {
  ProjectFileError,
  createProjectFile,
  loadProjectDocument,
  parseProjectFileDetailed,
  projectDocumentStorageKey,
  serializeProjectFile,
  type ProjectFileErrorCode,
} from "../project-file";
import { runSimulation } from "../simulator/engine";
import { templateIr } from "../templates";

const ERROR_CODES: readonly ProjectFileErrorCode[] = [
  "invalid-json",
  "wrong-format",
  "unsupported-version",
  "invalid-fields",
];

class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state;
  }

  pick<T>(items: readonly T[]): T {
    return items[this.next() % items.length]!;
  }

  int(max: number): number {
    return this.next() % Math.max(1, max);
  }
}

const ALPHABET = [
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
  "🤖",
  "سلام",
  "🙂",
];

function randomText(rng: Rng, maxLength: number): string {
  const length = rng.int(maxLength + 1);
  let result = "";
  for (let index = 0; index < length; index += 1) {
    result += rng.pick(ALPHABET);
  }
  return result;
}

function randomValue(rng: Rng, depth = 0): unknown {
  const choice = rng.int(depth > 2 ? 6 : 8);
  switch (choice) {
    case 0:
      return null;
    case 1:
      return rng.int(2) === 0;
    case 2:
      return rng.next() - 2_000_000_000;
    case 3:
      return randomText(rng, 30);
    case 4:
      return [];
    case 5:
      return {};
    case 6: {
      const array: unknown[] = [];
      const count = rng.int(4);
      for (let index = 0; index < count; index += 1) {
        array.push(randomValue(rng, depth + 1));
      }
      return array;
    }
    default: {
      const object: Record<string, unknown> = {};
      const count = rng.int(4);
      for (let index = 0; index < count; index += 1) {
        object[randomText(rng, 10)] = randomValue(rng, depth + 1);
      }
      return object;
    }
  }
}

function validProjectRaw(): string {
  const now = "2026-12-20T00:00:00.000Z";
  return serializeProjectFile(
    createProjectFile(
      {
        id: "fuzz-project",
        name: "Fuzz project",
        sourceKind: "blank",
        sourceId: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        blocks: {
          languageVersion: 0,
          blocks: [
            {
              type: "event_command",
              id: "evt",
              fields: { command: "/start" },
              next: {
                block: {
                  type: "send_message",
                  id: "send",
                  inputs: {
                    text: { block: { type: "text_literal", id: "txt", fields: { value: "Hi" } } },
                  },
                },
              },
            },
          ],
        },
      },
    ),
  );
}

function mutateText(rng: Rng, source: string): string {
  const operation = rng.int(5);
  if (operation === 0) {
    return source.slice(0, rng.int(source.length + 1));
  }
  if (operation === 1) {
    const index = rng.int(source.length + 1);
    return `${source.slice(0, index)}${rng.pick(ALPHABET)}${source.slice(index)}`;
  }
  if (operation === 2 && source.length > 0) {
    const index = rng.int(source.length);
    return `${source.slice(0, index)}${source.slice(index + 1)}`;
  }
  if (operation === 3 && source.length > 0) {
    const index = rng.int(source.length);
    return `${source.slice(0, index)}${rng.pick(ALPHABET)}${source.slice(index + 1)}`;
  }
  return `${source}${randomText(rng, 20)}`;
}

describe("fuzzing IR and project files (stage 12)", () => {
  it("never crashes on mutated, truncated or random .botforge files", () => {
    const rng = new Rng(0x5f3759df);
    const base = validProjectRaw();
    let accepted = 0;
    for (let iteration = 0; iteration < 300; iteration += 1) {
      const raw =
        iteration % 3 === 0
          ? randomText(rng, 120)
          : iteration % 3 === 1
            ? mutateText(rng, base)
            : JSON.stringify(randomValue(rng));
      try {
        const parsed = parseProjectFileDetailed(raw);
        accepted += 1;
        expect(parsed.file.format).toBe("botforge-project");
        expect(Array.isArray(parsed.file.ir.blocks)).toBe(true);
      } catch (error) {
        expect(error).toBeInstanceOf(ProjectFileError);
        expect(ERROR_CODES).toContain((error as ProjectFileError).code);
      }
    }
    expect(accepted).toBeGreaterThanOrEqual(0);
  });

  it("keeps localStorage recovery and huge corrupt text safe", () => {
    const huge = `{"format":"botforge-project","formatVersion":3,"name":"${"x".repeat(200_000)}`;
    expect(() => parseProjectFileDetailed(huge)).toThrow(ProjectFileError);
    window.localStorage.setItem(projectDocumentStorageKey("fuzz-broken"), huge);
    const loaded = loadProjectDocument("fuzz-broken");
    expect(loaded.status).toBe("invalid");
    if (loaded.status === "invalid") {
      expect(ERROR_CODES).toContain(loaded.code);
    }
  });

  it("never throws when validating or migrating random IR values", () => {
    const rng = new Rng(0x1234abcd);
    const base = validProjectRaw();
    for (let iteration = 0; iteration < 300; iteration += 1) {
      const raw = iteration % 2 === 0 ? JSON.stringify(randomValue(rng)) : mutateText(rng, base);
      const report = validateIrJson(raw);
      expect(typeof report.valid).toBe("boolean");
      expect(Array.isArray(report.diagnostics)).toBe(true);
      try {
        const migrated = migrateIrObject(JSON.parse(raw) as unknown);
        expect(migrated.irVersion).toBe(1);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }
    }
  });

  it("converts random Blockly workspace shapes and simulates random user input safely", () => {
    const rng = new Rng(0x0badf00d);
    for (let iteration = 0; iteration < 120; iteration += 1) {
      const ir = blocklyStateToIr(randomValue(rng), { id: "fuzz", name: "Fuzz" });
      expect(ir.irVersion).toBe(1);
      expect(Array.isArray(ir.blocks)).toBe(true);
    }

    const welcome = templateIr("welcome")!;
    const hub = templateIr("api-hub")!;
    for (let iteration = 0; iteration < 120; iteration += 1) {
      const text = randomText(rng, 80);
      const result = runSimulation(welcome, { text });
      expect(Array.isArray(result.steps)).toBe(true);
      expect(result.steps.length).toBeLessThan(50);
      const serviceResult = runSimulation(hub, { text: `/weather ${text}` });
      expect(Array.isArray(serviceResult.newMessages)).toBe(true);
    }
  });

  it("rejects malicious export-like fields in project files without throwing", () => {
    const ir: ProjectIr = blocklyStateToIr(
      {
        blocks: {
          blocks: [
            {
              type: "event_command",
              id: "e",
              fields: { command: "/x" },
              next: {
                block: {
                  type: "http_request_advanced",
                  id: "h",
                  fields: {
                    method: "GET",
                    headers: "Authorization: Bearer secret",
                    auth_env: "not a var",
                  },
                  inputs: {
                    url: {
                      block: { type: "text_literal", id: "u", fields: { value: "https://x" } },
                    },
                    body: { block: { type: "text_literal", id: "b", fields: { value: "{}" } } },
                  },
                },
              },
            },
          ],
        },
      },
      { id: "evil", name: "Evil" },
    );
    const report = validateIrJson(JSON.stringify(ir));
    expect(report.valid).toBe(false);
    expect(report.diagnostics.map((item) => item.code)).toEqual(
      expect.arrayContaining(["ir.secret_in_block", "ir.invalid_env_name"]),
    );
  });
});
