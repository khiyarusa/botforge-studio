import { beforeEach, describe, expect, it } from "vitest";

import {
  IR_V5_BACKUP_PREFIX,
  applyIrMigration,
  previewIrMigration,
  rollbackIrMigration,
} from "../ir/v5-migration";
import { IrError, migrateIrJson, migrateIrObject } from "../ir/migrate";
import { IR_VERSION, type ProjectIr } from "../ir/types";
import { validateIrJson } from "../ir/validate";
import { runSimulation } from "../simulator/engine";
import { readFixture } from "../test-fixtures";

const welcome = JSON.parse(readFixture("ir/valid-welcome.json")) as ProjectIr;

function withVersion(version: number, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ ...welcome, irVersion: version, ...extra });
}

beforeEach(() => window.localStorage.clear());

describe("stage 50 IR v5 migration contract", () => {
  it("migrates every historical fixture v1-v4 to v5 with identical simulation", () => {
    const baseline = runSimulation(welcome, { text: "/start" });
    const baselineReplies = baseline.finalState.messages.map((message) => message.text);
    for (const version of [1, 2, 3, 4]) {
      const fixtureRaw = readFixture(`ir/v${version}-historical.json`);
      expect(JSON.parse(fixtureRaw).irVersion).toBe(version);
      const preview = previewIrMigration(fixtureRaw);
      expect(preview.fromVersion).toBe(version);
      expect(preview.toVersion).toBe(IR_VERSION);
      expect(preview.needsMigration).toBe(true);
      expect(preview.diff).toEqual([{ path: "irVersion", before: version, after: 5 }]);
      const migrated = migrateIrJson(withVersion(version));
      expect(migrated.irVersion).toBe(5);
      expect(migrated.blocks).toEqual(welcome.blocks);
      expect(validateIrJson(JSON.stringify(migrated)).valid).toBe(true);
      const simulated = runSimulation(migrated, { text: "/start" });
      expect(simulated.finalState.messages.map((message) => message.text)).toEqual(baselineReplies);
    }
  });

  it("preserves unknown fields at every level instead of silently dropping them", () => {
    const raw = withVersion(1, {
      pluginMeta: { owner: "سلام 🙂", flags: [1, 2] },
      blocks: [{ ...welcome.blocks[0], customSocketHint: "keep-me", x: 12 }],
    });
    const migrated = migrateIrObject(JSON.parse(raw)) as ProjectIr & Record<string, unknown>;
    expect(migrated.pluginMeta).toEqual({ owner: "سلام 🙂", flags: [1, 2] });
    expect((migrated.blocks[0] as unknown as Record<string, unknown>).customSocketHint).toBe(
      "keep-me",
    );
    expect(migrated.irVersion).toBe(5);
    expect(JSON.stringify(migrateIrJson(raw))).toBe(JSON.stringify(migrated));
  });

  it("stores a raw backup and supports dry-run preview plus rollback", () => {
    const raw = withVersion(3, { pluginMeta: { keep: true } });
    const result = applyIrMigration(raw, "شاپ-🛍️");
    expect(result.preview.needsMigration).toBe(true);
    expect(result.backupKey).toBe(`${IR_V5_BACKUP_PREFIX}شاپ-🛍️`);
    expect(window.localStorage.getItem(result.backupKey!)).toBe(raw);
    expect(result.rollbackRaw).toBe(raw);
    expect(rollbackIrMigration("شاپ-🛍️")).toBe(raw);
    expect(rollbackIrMigration("missing", raw)).toBe(raw);
    expect(rollbackIrMigration("missing")).toBeNull();
  });

  it("turns malformed, truncated and future inputs into friendly errors", () => {
    const corpus = JSON.parse(readFixture("fuzz/v5-corpus.json")) as {
      cases: Array<{ name: string; input: string }>;
    };
    for (const entry of corpus.cases) {
      let thrown: unknown;
      try {
        migrateIrJson(entry.input);
      } catch (error) {
        thrown = error;
      }
      if (thrown !== undefined) {
        expect(thrown, entry.name).toBeInstanceOf(IrError);
      }
      const report = validateIrJson(entry.input);
      expect(report.valid, entry.name).toBe(false);
      expect(report.diagnostics[0]?.code, entry.name).toMatch(/^ir\./);
    }
    for (const input of ["", "{", "null", '{"irVersion":1}', '{"irVersion":-2}']) {
      expect(() => migrateIrJson(input)).toThrow(IrError);
    }
  });

  it("handles huge projects (2500 blocks) with RTL names without crashing", () => {
    const blocks = Array.from({ length: 2500 }, (_, i) => ({
      id: `block-${i}-سلام`,
      type: "text_literal",
      fields: { value: `پیام ${i} 🙂` },
    }));
    const raw = JSON.stringify({ irVersion: 1, projectId: "big", name: "ربات بزرگ", blocks });
    const preview = previewIrMigration(raw);
    expect(preview.needsMigration).toBe(true);
    const migrated = migrateIrJson(raw);
    expect(migrated.blocks.length).toBe(2500);
    expect(migrated.irVersion).toBe(5);
  });
});
