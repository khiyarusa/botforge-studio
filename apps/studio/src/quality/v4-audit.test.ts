import { beforeEach, describe, expect, it } from "vitest";

import { addSnapshot, loadHistory, saveHistory, snapshotSignature } from "../collab/history";
import { importAiogramSkeleton } from "../importers/aiogram";
import { importBotFatherCommands } from "../importers/botfather";
import { importTemplateZip } from "../importers/template-zip";
import { validateIr } from "../ir/validate";
import { createProjectFile, parseProjectFile, serializeProjectFile } from "../project-file";
import { normalizeSettings, SETTINGS_STORAGE_KEY } from "../settings";

function sampleIr(names: readonly string[]) {
  return {
    irVersion: 1,
    projectId: "audit",
    name: "Audit bot",
    blocks: names.flatMap((command, index) => [
      {
        id: `evt-${index}`,
        type: "event_command",
        fields: { command },
        next: `msg-${index}`,
      },
      { id: `msg-${index}`, type: "send_message", inputs: { text: `txt-${index}` } },
      { id: `txt-${index}`, type: "text_literal", fields: { value: `سلام ${command} 🙂` } },
    ]),
  };
}

function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
}

beforeEach(() => window.localStorage.clear());

describe("stage 40 v4 bug hunt", () => {
  it("preserves huge projects with RTL/emoji names through save/load round trips", () => {
    const commands = Array.from({ length: 340 }, (_, i) => `/start_${i}_سلام`);
    const ir = sampleIr(commands);
    expect(ir.blocks.length).toBeGreaterThanOrEqual(1000);
    expect(validateIr(ir as never).valid).toBe(true);
    const file = createProjectFile(
      {
        id: "audit",
        name: "ربات فروشگاه 🛍️ mixed EN",
        sourceKind: "blank",
        sourceId: null,
        createdAt: "2026-12-22T00:00:00.000Z",
        updatedAt: "2026-12-22T00:00:00.000Z",
      },
      { blocks: { blocks: { languageVersion: 0 } } },
      [],
      "2026-12-22T00:00:00.000Z",
    );
    file.ir = ir as never;
    const parsed = parseProjectFile(serializeProjectFile(file));
    expect(parsed.name).toBe("ربات فروشگاه 🛍️ mixed EN");
    expect(parsed.ir.blocks.length).toBe(ir.blocks.length);
  });

  it("survives malformed importers and fuzzed settings/localStorage without throwing", () => {
    const rand = rng(40);
    for (let i = 0; i < 80; i += 1) {
      const junk = Array.from({ length: rand() % 60 }, () =>
        String.fromCharCode(rand() % 256),
      ).join("");
      expect(() => importBotFatherCommands(junk, { name: "Audit" })).not.toThrow();
      expect(() => importAiogramSkeleton(junk, { name: "Audit" })).not.toThrow();
      expect(() => importTemplateZip(new Uint8Array([rand() % 256, rand() % 256]))).not.toThrow();
      expect(() => parseProjectFile(junk)).toThrow();
      expect(normalizeSettings({ locale: junk, theme: junk, textSize: junk })).toMatchObject({
        locale: "en",
        theme: "light",
        textSize: "normal",
      });
    }
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, "{broken json");
    expect(normalizeSettings(null).locale).toBe("en");
  });

  it("keeps undo/redo history bounded and deterministic under stress", () => {
    let snapshots: ReturnType<typeof loadHistory> = [];
    window.localStorage.clear();
    for (let i = 0; i < 150; i += 1) {
      const ir = sampleIr([`/cmd${i}`]);
      snapshots = addSnapshot("audit", {
        label: `step ${i}`,
        ir: ir as never,
        workspace: {},
      }).snapshots;
      expect(snapshots.length).toBeLessThanOrEqual(20);
      expect(snapshotSignature(ir as never, {})).toBe(snapshots[snapshots.length - 1]?.signature);
    }
    saveHistory("audit", snapshots);
    expect(loadHistory("audit").length).toBe(20);
    expect(loadHistory("audit").at(-1)?.label).toBe("step 149");
  });
});
