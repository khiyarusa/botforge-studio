import { CORE_BLOCKS, getBlockDefinition } from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import { blocklyStateToIr } from "./ir/from-blockly";
import { validateIr } from "./ir/validate";
import type { IrBlock, ProjectIr } from "./ir/types";
import { createProjectFile } from "./project-file";
import type { ProjectSummary } from "./projects";
import { TEMPLATE_IDS, irToWorkspaceState, templateIr, templateWorkspaceState } from "./templates";

function normalizeBlocks(blocks: readonly IrBlock[]): Record<string, IrBlock> {
  return Object.fromEntries(
    blocks.map((block) => [
      block.id,
      {
        id: block.id,
        type: block.type,
        ...(block.fields ? { fields: block.fields } : {}),
        ...(block.inputs ? { inputs: block.inputs } : {}),
        ...(block.statements ? { statements: block.statements } : {}),
        ...(block.next ? { next: block.next } : {}),
      },
    ]),
  );
}

describe("ready-made block templates (stage 07)", () => {
  it("ships all required starter templates as valid IR built only from known blocks", () => {
    const catalogTypes = new Set(CORE_BLOCKS.map((block) => block.type));
    for (const id of TEMPLATE_IDS) {
      const ir = templateIr(id);
      expect(ir, id).not.toBeNull();
      expect(ir!.blocks.length).toBeGreaterThan(0);
      for (const block of ir!.blocks) {
        expect(catalogTypes.has(block.type), `${id}:${block.type}`).toBe(true);
      }
      const report = validateIr(ir!);
      expect(report.diagnostics, id).toEqual([]);
      expect(report.valid, id).toBe(true);
    }
    expect(templateIr("not-a-template")).toBeNull();
  });

  it("converts every template into a Blockly workspace and back without losing blocks", () => {
    for (const id of TEMPLATE_IDS) {
      const ir = templateIr(id) as ProjectIr;
      const workspace = templateWorkspaceState(id);
      const summary: ProjectSummary = {
        id: `project-${id}`,
        name: ir.name,
        sourceKind: "template",
        sourceId: id,
        createdAt: "2026-12-20T00:00:00.000Z",
        updatedAt: "2026-12-20T00:00:00.000Z",
      };
      const file = createProjectFile(summary, workspace);
      expect(validateIr(file.ir).valid, id).toBe(true);
      expect(normalizeBlocks(file.ir.blocks), id).toEqual(normalizeBlocks(ir.blocks));
      const roundtrip = blocklyStateToIr(irToWorkspaceState(ir), {
        id: summary.id,
        name: summary.name,
      });
      expect(normalizeBlocks(roundtrip.blocks), id).toEqual(normalizeBlocks(ir.blocks));
    }
  });

  it("marks dangerous blocks explicitly so templates and UI can warn", () => {
    const dangerousTypes = CORE_BLOCKS.filter((block) => block.dangerous).map(
      (block) => block.type,
    );
    expect(dangerousTypes).toEqual(
      expect.arrayContaining(["ban_user", "broadcast_message", "set_role"]),
    );
    const group = templateIr("group");
    const contest = templateIr("contest");
    expect(group!.blocks.some((block) => getBlockDefinition(block.type)?.dangerous === true)).toBe(
      true,
    );
    expect(
      contest!.blocks.some((block) => getBlockDefinition(block.type)?.dangerous === true),
    ).toBe(true);
    const shop = templateIr("shop");
    expect(shop!.blocks.some((block) => getBlockDefinition(block.type)?.dangerous === true)).toBe(
      false,
    );
  });

  it("teaches group moderation and channel scheduling with real blocks", () => {
    const group = templateIr("group")!;
    expect(group.blocks.map((block) => block.type)).toEqual(
      expect.arrayContaining([
        "event_join",
        "event_message",
        "text_contains",
        "delete_message",
        "user_is_admin",
        "ban_user",
      ]),
    );
    const channel = templateIr("channel")!;
    expect(channel.blocks.map((block) => block.type)).toEqual(
      expect.arrayContaining([
        "queue_post",
        "approve_post",
        "schedule_post",
        "event_schedule",
        "content_stats",
      ]),
    );
  });
});
