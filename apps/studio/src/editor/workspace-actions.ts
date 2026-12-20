import type * as BlocklyTypes from "blockly/core";

import { Blockly } from "./blockly-runtime";

export function selectedBlock(): BlocklyTypes.BlockSvg | null {
  const selected = Blockly.getSelected();
  if (selected && typeof (selected as unknown as BlocklyTypes.Block).getRootBlock === "function") {
    return selected as BlocklyTypes.BlockSvg;
  }
  return null;
}

export function createBlock(
  workspace: BlocklyTypes.Workspace,
  type: string,
  x: number,
  y: number,
): BlocklyTypes.Block {
  return Blockly.serialization.blocks.append({ type, x, y }, workspace, {
    recordUndo: true,
  });
}

function viewportCenter(workspace: BlocklyTypes.Workspace): { x: number; y: number } {
  if ("getMetrics" in workspace && typeof workspace.getMetrics === "function") {
    const metrics = workspace.getMetrics();
    const viewLeft = Number.isFinite(metrics.viewLeft) ? metrics.viewLeft : 0;
    const viewTop = Number.isFinite(metrics.viewTop) ? metrics.viewTop : 0;
    const viewWidth = Number.isFinite(metrics.viewWidth) ? metrics.viewWidth : 800;
    const viewHeight = Number.isFinite(metrics.viewHeight) ? metrics.viewHeight : 600;
    return {
      x: Math.max(20, viewLeft + viewWidth / 2 - 120),
      y: Math.max(20, viewTop + viewHeight / 2 - 40),
    };
  }

  return { x: 40, y: 40 };
}

export function addBlockAtViewportCenter(
  workspace: BlocklyTypes.Workspace,
  type: string,
): BlocklyTypes.Block {
  const center = viewportCenter(workspace);
  const count = workspace.getAllBlocks(false).length;
  const offset = (count % 8) * 18;
  const block = createBlock(workspace, type, center.x + offset, center.y + offset);

  if (block instanceof Blockly.BlockSvg) {
    Blockly.common.setSelected(block);
  }

  return block;
}

export function addStarterBlock(workspace: BlocklyTypes.Workspace): BlocklyTypes.Block {
  return addBlockAtViewportCenter(workspace, "event_command");
}

export function duplicateSelectedBlock(
  workspace: BlocklyTypes.Workspace,
): BlocklyTypes.Block | null {
  const block = selectedBlock();
  if (!block) {
    return null;
  }

  const state = Blockly.serialization.blocks.save(block, {
    addCoordinates: true,
    saveIds: false,
  });
  if (!state) {
    return null;
  }

  const origin = block.getRelativeToSurfaceXY();
  const cloneState = {
    ...state,
    x: (typeof state.x === "number" ? state.x : origin.x) + 36,
    y: (typeof state.y === "number" ? state.y : origin.y) + 36,
  };
  const clone = Blockly.serialization.blocks.append(cloneState, workspace, {
    recordUndo: true,
  });

  if (clone instanceof Blockly.BlockSvg) {
    Blockly.common.setSelected(clone);
  }

  return clone;
}

export function groupAndCollapseSelected(
  workspace: BlocklyTypes.Workspace,
  groupLabel: string,
): boolean {
  void workspace;
  const block = selectedBlock();
  if (!block) {
    return false;
  }

  const root = block.getRootBlock();
  root.setCommentText(groupLabel);
  root.setCollapsed(true);
  return true;
}

export function expandSelected(workspace: BlocklyTypes.Workspace): boolean {
  void workspace;
  const block = selectedBlock();
  if (!block) {
    return false;
  }

  const root = block.getRootBlock();
  root.setCollapsed(false);
  for (const descendant of root.getDescendants(false)) {
    if (descendant !== root) {
      descendant.setCollapsed(false);
    }
  }
  return true;
}

export function tidyUp(workspace: BlocklyTypes.Workspace): boolean {
  if ("cleanUp" in workspace && typeof workspace.cleanUp === "function") {
    workspace.cleanUp();
    return true;
  }
  return false;
}

export function undo(workspace: BlocklyTypes.Workspace): void {
  workspace.undo(false);
}

export function redo(workspace: BlocklyTypes.Workspace): void {
  workspace.undo(true);
}

export function zoomIn(workspace: BlocklyTypes.Workspace): void {
  if (workspace instanceof Blockly.WorkspaceSvg) {
    workspace.zoomCenter(1);
  }
}

export function zoomOut(workspace: BlocklyTypes.Workspace): void {
  if (workspace instanceof Blockly.WorkspaceSvg) {
    workspace.zoomCenter(-1);
  }
}

export function zoomToFit(workspace: BlocklyTypes.Workspace): void {
  if (workspace instanceof Blockly.WorkspaceSvg) {
    workspace.zoomToFit();
  }
}
