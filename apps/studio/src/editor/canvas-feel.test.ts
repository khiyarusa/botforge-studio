import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import type { Messages } from "../i18n";
import type { IrBlock } from "../ir/types";
import { setBlocklyLocale } from "./blockly-runtime";
import { registerBotForgeBlocks, setBlocklyBlockMessages } from "./blockly-setup";
import {
  applyMagneticAlignment,
  magneticAdjustment,
  tuneBlocklyMagnets,
  updateBlockCulling,
  visibleTopLevelIds,
} from "./canvas-feel";
import { searchExistingBlocks } from "./existing-search";
import { Blockly as BlocklyEngine } from "./blockly-runtime";

describe("scratch-true canvas feel", () => {
  it("snaps x and y to the nearest neighbour inside the magnet radius", () => {
    expect(magneticAdjustment({ x: 122, y: 240 }, [{ x: 100, y: 200 }], 40)).toEqual({
      dx: -22,
      dy: -40,
      snappedX: true,
      snappedY: true,
    });
    expect(magneticAdjustment({ x: 300, y: 400 }, [{ x: 100, y: 200 }], 40)).toEqual({
      dx: 0,
      dy: 0,
      snappedX: false,
      snappedY: false,
    });
    // Picks the closest candidate when several are in range.
    expect(
      magneticAdjustment(
        { x: 10, y: 0 },
        [
          { x: 40, y: 200 },
          { x: 18, y: 200 },
        ],
        40,
      ),
    ).toEqual({ dx: 8, dy: 0, snappedX: true, snappedY: false });
  });

  it("aligns a free top-level block in a real workspace without moving children", () => {
    setBlocklyBlockMessages(en as Messages);
    setBlocklyLocale("en");
    registerBotForgeBlocks();
    const workspace = new BlocklyEngine.Workspace();
    try {
      const first = BlocklyEngine.serialization.blocks.append(
        { type: "event_command", id: "first", x: 100, y: 100 },
        workspace,
      );
      const second = BlocklyEngine.serialization.blocks.append(
        { type: "event_command", id: "second", x: 126, y: 320 },
        workspace,
      );
      const adjustment = applyMagneticAlignment(workspace, second.id);
      expect(adjustment).toEqual({ dx: -26, dy: 0, snappedX: true, snappedY: false });
      expect(second.getRelativeToSurfaceXY().x).toBeCloseTo(first.getRelativeToSurfaceXY().x, 5);
    } finally {
      workspace.dispose();
    }
  });

  it("searches existing blocks by label, type or field value for jump-to", () => {
    const blocks: IrBlock[] = [
      { id: "b1", type: "event_command", fields: { command: "/start" } },
      { id: "b2", type: "send_message", inputs: { text: "t1" } },
      { id: "b3", type: "text_literal", fields: { value: "Welcome! Pick an option." } },
    ];
    const names = (en as Messages).blocks as unknown as Record<
      string,
      { name: string; description: string }
    >;
    expect(searchExistingBlocks(blocks, "/start", names)[0]?.block.id).toBe("b1");
    expect(searchExistingBlocks(blocks, "option", names)[0]?.block.id).toBe("b3");
    expect(searchExistingBlocks(blocks, "send message", names)[0]?.block.id).toBe("b2");
    expect(searchExistingBlocks(blocks, "nothing-like-this", names)).toEqual([]);
    expect(searchExistingBlocks(blocks, "   ", names)).toEqual([]);
  });

  it("culls offscreen top-level stacks while keeping nearby and pinned blocks visible", () => {
    const candidates = Array.from({ length: 12 }, (_value, index) => ({
      id: `b-${index}`,
      x: index * 400,
      y: 0,
      width: 180,
      height: 80,
    }));
    const visible = visibleTopLevelIds(
      candidates,
      { left: 0, top: 0, width: 800, height: 600 },
      ["b-10"],
      100,
    );
    expect([...visible].sort()).toEqual(["b-0", "b-1", "b-2", "b-10"].sort());
    expect(visible.has("b-11")).toBe(false);
    // Headless workspaces are not SVG and remain untouched by culling.
    const workspace = new BlocklyEngine.Workspace();
    try {
      const block = BlocklyEngine.serialization.blocks.append(
        { type: "event_command", id: "headless", x: 0, y: 0 },
        workspace,
      );
      expect(updateBlockCulling(workspace)).toEqual({ visible: 1, hidden: 0 });
      expect(block.id).toBe("headless");
    } finally {
      workspace.dispose();
    }
  });

  it("sets stronger magnet radii for the play-dough feel", () => {
    tuneBlocklyMagnets();
    expect(BlocklyEngine.config.snapRadius).toBe(44);
    expect(BlocklyEngine.config.connectingSnapRadius).toBe(44);
  });
});
