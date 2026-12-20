import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import type { Messages } from "../i18n";
import { Blockly, setBlocklyLocale } from "./blockly-runtime";
import {
  buildBotForgeTheme,
  buildToolbox,
  registerBotForgeBlocks,
  setBlocklyBlockMessages,
} from "./blockly-setup";
import {
  addBlockAtViewportCenter,
  addStarterBlock,
  createBlock,
  duplicateSelectedBlock,
  expandSelected,
  groupAndCollapseSelected,
  redo,
  tidyUp,
  undo,
  zoomIn,
  zoomOut,
  zoomToFit,
} from "./workspace-actions";

function createWorkspace() {
  setBlocklyBlockMessages(en as Messages);
  setBlocklyLocale("en");
  registerBotForgeBlocks();
  const host = document.createElement("div");
  document.body.appendChild(host);
  const workspace = Blockly.inject(host, {
    toolbox: buildToolbox(en as Messages),
    renderer: "zelos",
    theme: buildBotForgeTheme({ theme: "light", highContrast: false, font: "auto" }, "en"),
    sounds: false,
    zoom: { controls: false, wheel: true, startScale: 0.85, maxScale: 1.5, minScale: 0.35 },
  });
  return { host, workspace };
}

function waitForEvents(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 40));
}

describe("workspace actions", () => {
  it("adds starter and search blocks and serializes them", () => {
    const { host, workspace } = createWorkspace();
    try {
      const starter = addStarterBlock(workspace);
      expect(starter.type).toBe("event_command");
      expect(workspace.getAllBlocks(false)).toHaveLength(1);

      const math = addBlockAtViewportCenter(workspace, "math_add");
      expect(math.type).toBe("math_add");
      expect(workspace.getAllBlocks(false)).toHaveLength(2);

      const state = Blockly.serialization.workspaces.save(workspace) as {
        blocks?: { blocks?: unknown[] };
      };
      expect(state.blocks?.blocks).toHaveLength(2);
    } finally {
      workspace.dispose();
      host.remove();
    }
  });

  it("duplicates, groups, collapses, expands and tidies selected blocks", () => {
    const { host, workspace } = createWorkspace();
    try {
      const starter = addStarterBlock(workspace);

      const clone = duplicateSelectedBlock(workspace);
      expect(clone).not.toBeNull();
      expect(workspace.getAllBlocks(false)).toHaveLength(2);

      expect(groupAndCollapseSelected(workspace, "Group")).toBe(true);
      expect(clone?.isCollapsed()).toBe(true);
      expect(clone?.getCommentText()).toBe("Group");

      expect(expandSelected(workspace)).toBe(true);
      expect(clone?.isCollapsed()).toBe(false);

      expect(tidyUp(workspace)).toBe(true);
      expect(starter.type).toBe("event_command");
    } finally {
      workspace.dispose();
      host.remove();
    }
  });

  it("supports undo/redo, zoom controls and headless creation helpers", async () => {
    const { host, workspace } = createWorkspace();
    try {
      addStarterBlock(workspace);
      await waitForEvents();
      expect(workspace.getUndoStack().length).toBeGreaterThan(0);
      undo(workspace);
      expect(workspace.getAllBlocks(false)).toHaveLength(0);
      redo(workspace);
      expect(workspace.getAllBlocks(false)).toHaveLength(1);

      zoomIn(workspace);
      zoomOut(workspace);
      zoomToFit(workspace);
    } finally {
      workspace.dispose();
      host.remove();
    }

    const headless = new Blockly.Workspace();
    try {
      const block = createBlock(headless, "event_command", 12, 18);
      expect(block.type).toBe("event_command");
      expect(headless.getAllBlocks(false)).toHaveLength(1);
    } finally {
      headless.dispose();
    }
  });
});
