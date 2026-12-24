import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it, vi } from "vitest";

import { visibleTopLevelIds } from "../editor/canvas-feel";
import type { DatabaseTable, IrBlock, ProjectIr } from "../ir/types";
import { parseProjectFile, PROJECT_FILE_FORMAT } from "../project-file";
import { validateIr } from "../ir/validate";
import { checkForUpdates } from "../updates";
import {
  V5_PERFORMANCE_BUDGETS,
  adaptiveQuality,
  isWithinV5PerformanceBudget,
} from "../v5/performance";
import { degradeOffline, offlineCapability, offlineReport } from "../v5/offline";

function stressBlocks(commands: number): IrBlock[] {
  return Array.from({ length: commands }, (_, index) => [
    {
      id: `evt-${index}`,
      type: "event_command",
      fields: { command: `/stress_${index}` },
      next: `msg-${index}`,
    },
    { id: `msg-${index}`, type: "send_message", inputs: { text: `txt-${index}` } },
    { id: `txt-${index}`, type: "text_literal", fields: { value: `پیام ${index} 🙂` } },
  ]).flat() as IrBlock[];
}

function stressTables(count: number): DatabaseTable[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `table-${index}`,
    name: `table_${index}`,
    columns: [
      { id: `col-${index}-id`, name: "id", type: "text", primaryKey: true },
      { id: `col-${index}-name`, name: "name", type: "text" },
    ],
  }));
}

function stressProject(commands: number): ProjectIr {
  return {
    irVersion: 5,
    projectId: "v5-stress",
    name: "پروژه بزرگ 🚀 Stress",
    blocks: stressBlocks(commands),
    database: {
      engine: "sqlite",
      schemaVersion: 1,
      tables: stressTables(50),
      relations: [],
      migrations: [],
      sampleData: Object.fromEntries(
        Array.from({ length: 50 }, (_, i) => [`table_${i}`, [{ id: `${i}`, name: `نام ${i}` }]]),
      ),
    },
  };
}

function serializeForOpen(ir: ProjectIr): string {
  return JSON.stringify({
    format: PROJECT_FILE_FORMAT,
    formatVersion: 3,
    id: ir.projectId,
    name: ir.name,
    createdAt: "2026-12-23T00:00:00.000Z",
    updatedAt: "2026-12-23T00:00:00.000Z",
    sourceKind: "blank",
    sourceId: null,
    ir,
    tests: { scenarios: [] },
    editor: { kind: "blockly", workspace: { blocks: { languageVersion: 0, blocks: [] } } },
  });
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

describe("stage 56 performance and lightness", () => {
  it("keeps 500 and 2000 block projects plus 50 tables inside tightened v5 budgets", () => {
    const smallIr = stressProject(167); // ~501 blocks
    expect(smallIr.blocks.length).toBeGreaterThanOrEqual(500);
    const smallRaw = serializeForOpen(smallIr);
    const smallStart = performance.now();
    const smallParsed = parseProjectFile(smallRaw);
    const projectOpen500Ms = round(performance.now() - smallStart);
    expect(smallParsed.ir.blocks.length).toBe(smallIr.blocks.length);

    const largeIr = stressProject(667); // ~2001 blocks + 50 tables
    expect(largeIr.blocks.length).toBeGreaterThanOrEqual(2000);
    expect(largeIr.database?.tables).toHaveLength(50);
    const largeRaw = serializeForOpen(largeIr);
    const largeStart = performance.now();
    const largeParsed = parseProjectFile(largeRaw);
    const projectOpen2000Ms = round(performance.now() - largeStart);
    expect(largeParsed.ir.blocks.length).toBe(largeIr.blocks.length);

    const validateStart = performance.now();
    const report = validateIr(largeIr);
    const validate2000Ms = round(performance.now() - validateStart);
    expect(report.valid).toBe(true);

    const candidates = Array.from({ length: 2000 }, (_, index) => ({
      id: `block-${index}`,
      x: (index % 50) * 180,
      y: Math.floor(index / 50) * 90,
      width: 140,
      height: 60,
    }));
    const virtStart = performance.now();
    const visible = visibleTopLevelIds(candidates, { left: 0, top: 0, width: 1440, height: 960 }, [
      "block-1999",
    ]);
    const virtualizationMs = round(performance.now() - virtStart);
    expect(visible.has("block-1999")).toBe(true);
    expect(visible.size).toBeLessThan(500);

    expect(projectOpen500Ms).toBeLessThan(V5_PERFORMANCE_BUDGETS.projectOpen500Ms);
    expect(projectOpen2000Ms).toBeLessThan(V5_PERFORMANCE_BUDGETS.projectOpen2000Ms);
    expect(validate2000Ms).toBeLessThan(V5_PERFORMANCE_BUDGETS.validate2000Ms);
    expect(
      isWithinV5PerformanceBudget({ projectOpen500Ms, projectOpen2000Ms, validate2000Ms }),
    ).toBe(true);
    expect(
      isWithinV5PerformanceBudget({ projectOpen500Ms: 9999, projectOpen2000Ms, validate2000Ms }),
    ).toBe(false);
    expect(V5_PERFORMANCE_BUDGETS.coldStartMs).toBeLessThan(2000);
    expect(V5_PERFORMANCE_BUDGETS.projectOpen2000Ms).toBeLessThan(1000);
    expect(V5_PERFORMANCE_BUDGETS.idleRamMb).toBeLessThan(180);
    expect(V5_PERFORMANCE_BUDGETS.installerMb).toBeLessThan(15);
    // Explicit v6 stage 62 gate: 519000 B (still far under the v5 +10% ceiling; stage 67 tightened).
    expect(V5_PERFORMANCE_BUDGETS.totalJsGzipBytes).toBeLessThanOrEqual(519000);
    expect(V5_PERFORMANCE_BUDGETS.entryJsGzipBytes).toBeLessThan(200 * 1024);

    const reportPayload = {
      generatedAt: new Date().toISOString(),
      projectOpen500Ms,
      projectOpen2000Ms,
      validate2000Ms,
      virtualizationMs,
      stressBlocks: largeIr.blocks.length,
      stressTables: 50,
      visibleTopLevels: visible.size,
      budgets: V5_PERFORMANCE_BUDGETS,
      withinBudget: true,
    };
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
    const out = resolve(root, "docs/bench/v5-performance-report.json");
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(reportPayload, null, 2)}\n`);
  });

  it("keeps core flows offline and degrades updates/community calmly", async () => {
    expect(offlineReport().offlineIds).toEqual([
      "editing",
      "simulating",
      "exporting",
      "learning",
      "templates",
    ]);
    expect(offlineReport().waitingIds).toEqual(["updates", "community"]);
    expect(offlineCapability("editing").message.fa.length).toBeGreaterThan(0);
    expect(offlineCapability("updates").offline).toBe(false);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    const update = await checkForUpdates("5.0.0", globalThis.fetch, "stable");
    expect(update.status).toBe("error");
    const fallback = await degradeOffline(async () => {
      await fetch("https://example.test/community");
      return "loaded";
    }, "offline-kept-local");
    expect(fallback).toEqual({ value: "offline-kept-local", degraded: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    fetchSpy.mockRestore();
  });

  it("adapts quality for reduced motion and weak systems without blank screens", () => {
    const normal = adaptiveQuality({
      throttled: false,
      lowRam: false,
      reducedMotion: false,
      lowEndGpu: false,
    });
    expect(normal.motion).toBe("full");
    expect(normal.minimap).toBe(true);
    const weak = adaptiveQuality({
      throttled: true,
      lowRam: true,
      reducedMotion: false,
      lowEndGpu: true,
    });
    expect(weak.motion).toBe("full");
    expect(weak.minimap).toBe(false);
    expect(weak.particles).toBe(false);
    expect(weak.iconSet).toBe("compact");
    const calm = adaptiveQuality({
      throttled: false,
      lowRam: false,
      reducedMotion: true,
      lowEndGpu: false,
    });
    expect(calm.motion).toBe("none");
    expect(calm.particles).toBe(false);
    expect(calm.loadingMessage.fa.length).toBeGreaterThan(0);
  });
});
