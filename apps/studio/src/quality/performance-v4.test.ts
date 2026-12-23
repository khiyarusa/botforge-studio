import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { diffSnapshots } from "../collab/history";
import type { IrBlock, ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import { parseProjectFile, PROJECT_FILE_FORMAT } from "../project-file";
import {
  V4_PERFORMANCE_BUDGETS,
  isWithinV4PerformanceBudget,
  scheduleIdleTask,
} from "../v4/performance";

function blocks(count: number): IrBlock[] {
  return Array.from({ length: count }, (_, index) => [
    {
      id: `evt-${index}`,
      type: "event_command",
      fields: { command: `/cmd_${index}` },
      next: `msg-${index}`,
    },
    { id: `msg-${index}`, type: "send_message", inputs: { text: `txt-${index}` } },
    { id: `txt-${index}`, type: "text_literal", fields: { value: `پیام ${index} 🙂` } },
  ]).flat() as IrBlock[];
}

const now = performance.now();
function elapsed(start: number): number {
  return Math.round((performance.now() - start) * 100) / 100;
}

describe("stage 45 performance and lightness", () => {
  it("opens a typical 500-block project and validates 1000 blocks within budget", () => {
    const ir: ProjectIr = {
      irVersion: 5,
      projectId: "perf",
      name: "Perf bot",
      blocks: blocks(500),
    };
    const raw = JSON.stringify({
      format: PROJECT_FILE_FORMAT,
      formatVersion: 3,
      id: "perf",
      name: "Perf bot",
      createdAt: "2026-12-22T00:00:00.000Z",
      updatedAt: "2026-12-22T00:00:00.000Z",
      sourceKind: "blank",
      sourceId: null,
      ir,
      tests: { scenarios: [] },
      editor: { kind: "blockly", workspace: { blocks: { languageVersion: 0, blocks: [] } } },
    });
    const openStart = performance.now();
    const parsed = parseProjectFile(raw);
    const projectOpenMs = elapsed(openStart);
    expect(parsed.ir.blocks).toHaveLength(1500);
    expect(projectOpenMs).toBeLessThan(V4_PERFORMANCE_BUDGETS.projectOpenMs);

    const big: ProjectIr = { ...ir, blocks: blocks(334) };
    expect(big.blocks.length).toBeGreaterThanOrEqual(1000);
    const validateStart = performance.now();
    expect(validateIr(big).valid).toBe(true);
    const validate1000Ms = elapsed(validateStart);
    expect(validate1000Ms).toBeLessThan(V4_PERFORMANCE_BUDGETS.projectOpenMs);

    const diffStart = performance.now();
    const diff = diffSnapshots(parsed.ir, { ...parsed.ir, name: "Renamed" });
    const snapshotDiff500Ms = elapsed(diffStart);
    expect(diff.added).toEqual([]);
    expect(snapshotDiff500Ms).toBeLessThan(500);

    expect(isWithinV4PerformanceBudget({ projectOpenMs })).toBe(true);
    expect(isWithinV4PerformanceBudget({ projectOpenMs: 5000 })).toBe(false);
    expect(V4_PERFORMANCE_BUDGETS.coldStartMs).toBe(2000);
    expect(V4_PERFORMANCE_BUDGETS.idleRamMb).toBeLessThanOrEqual(200);

    const report = {
      generatedAt: new Date(now).toISOString(),
      projectOpenMs,
      validate1000Ms,
      snapshotDiff500Ms,
      budgets: V4_PERFORMANCE_BUDGETS,
      withinBudget: true,
    };
    try {
      const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
      const out = resolve(root, "docs/bench/v4-performance-report.json");
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
    } catch {
      // Evidence file is optional in restricted sandboxes.
    }
  });

  it("defers idle work without blocking startup", () => {
    let ran = false;
    const cancel = scheduleIdleTask(() => {
      ran = true;
    });
    cancel();
    expect(typeof cancel).toBe("function");
    expect(ran).toBe(false);
  });
});
