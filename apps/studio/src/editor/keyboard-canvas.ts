import type * as BlocklyTypes from "blockly/core";

import { Blockly } from "./blockly-runtime";

export interface KeyboardField {
  name: string;
  kind: "text" | "number" | "dropdown" | "checkbox";
  value: string;
  options?: ReadonlyArray<{ label: string; value: string }>;
}

export interface KeyboardBlock {
  id: string;
  type: string;
  name: string;
  depth: number;
  fields: KeyboardField[];
  nextId: string | null;
  nextName: string | null;
  parentId: string | null;
  parentName: string | null;
}

export interface ConnectResult {
  ok: boolean;
  reason: "ok" | "self" | "no-block" | "cycle" | "incompatible" | "error";
}

function readFields(block: BlocklyTypes.Block): KeyboardField[] {
  const fields: KeyboardField[] = [];
  for (const input of block.inputList) {
    for (const field of input.fieldRow) {
      const name = field.name;
      if (!name) continue;
      const rawValue = field.getValue();
      const value = rawValue === undefined || rawValue === null ? "" : String(rawValue);
      if (field instanceof Blockly.FieldDropdown) {
        const rawOptions = field.getOptions(false) as unknown as Array<
          [string | { alt?: string }, string]
        >;
        const options = Array.isArray(rawOptions)
          ? rawOptions.map((option) => {
              const label = Array.isArray(option)
                ? typeof option[0] === "object" && option[0] !== null
                  ? (option[0].alt ?? option[1])
                  : String(option[0])
                : String(option);
              const optionValue = Array.isArray(option) ? String(option[1]) : String(option);
              return { label, value: optionValue };
            })
          : [];
        fields.push({ name, kind: "dropdown", value, options });
      } else if (field instanceof Blockly.FieldCheckbox) {
        fields.push({ name, kind: "checkbox", value });
      } else if (field instanceof Blockly.FieldNumber) {
        fields.push({ name, kind: "number", value });
      } else {
        fields.push({ name, kind: "text", value });
      }
    }
  }
  return fields;
}

export function readKeyboardBlocks(
  workspace: BlocklyTypes.Workspace,
  blockNames: Record<string, string> = {},
): KeyboardBlock[] {
  const result: KeyboardBlock[] = [];
  const visited = new Set<string>();
  const nameOf = (block: BlocklyTypes.Block) => blockNames[block.type] ?? block.type;

  const visit = (block: BlocklyTypes.Block, depth: number, parent: BlocklyTypes.Block | null) => {
    if (visited.has(block.id)) return;
    visited.add(block.id);
    const next = block.getNextBlock ? block.getNextBlock() : null;
    result.push({
      id: block.id,
      type: block.type,
      name: nameOf(block),
      depth,
      fields: readFields(block),
      nextId: next?.id ?? null,
      nextName: next ? nameOf(next) : null,
      parentId: parent?.id ?? null,
      parentName: parent ? nameOf(parent) : null,
    });
    for (const input of block.inputList) {
      const connection = input.connection;
      if (!connection || connection.type !== Blockly.ConnectionType.INPUT_VALUE) continue;
      const child = connection.targetBlock();
      if (child && !child.isShadow()) {
        visit(child, depth + 1, block);
      }
    }
    if (next) {
      visit(next, depth, parent);
    }
  };

  const tops = workspace.getTopBlocks(true);
  for (const top of tops) {
    visit(top, 0, null);
  }
  for (const block of workspace.getAllBlocks(false)) {
    if (!visited.has(block.id)) {
      visit(block, 0, null);
    }
  }
  return result;
}

export function addKeyboardBlock(
  workspace: BlocklyTypes.Workspace,
  type: string,
): BlocklyTypes.Block {
  const block = workspace.newBlock(type);
  if (block instanceof Blockly.BlockSvg) {
    block.initSvg();
    block.render();
  }
  const selected = (
    workspace as BlocklyTypes.Workspace & { getSelected?: () => BlocklyTypes.Block | null }
  ).getSelected?.();
  let x = 40;
  let y = 40;
  if (selected && selected instanceof Blockly.BlockSvg) {
    const position = selected.getRelativeToSurfaceXY();
    x = position.x + 24;
    y = position.y + 140;
  } else {
    const tops = workspace.getTopBlocks(false);
    if (tops.length > 0) {
      const lowest = tops
        .map((candidate) => candidate.getRelativeToSurfaceXY?.().y ?? 0)
        .reduce((max, value) => Math.max(max, value), 0);
      y = lowest + 160;
    }
  }
  block.moveBy(x, y);
  if (block instanceof Blockly.BlockSvg) {
    block.select();
  }
  return block;
}

export function applyKeyboardField(
  workspace: BlocklyTypes.Workspace,
  blockId: string,
  fieldName: string,
  value: string,
): boolean {
  const block = workspace.getBlockById(blockId);
  if (!block) return false;
  const field = block.getField(fieldName);
  if (!field) return false;
  try {
    if (field instanceof Blockly.FieldNumber) {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) return false;
      field.setValue(parsed);
      return true;
    }
    field.setValue(value);
    return true;
  } catch {
    return false;
  }
}

function isAncestor(possibleAncestor: BlocklyTypes.Block, block: BlocklyTypes.Block): boolean {
  let current: BlocklyTypes.Block | null = block.getParent?.() ?? null;
  while (current) {
    if (current.id === possibleAncestor.id) return true;
    current = current.getParent?.() ?? null;
  }
  return false;
}

interface ConnectionPair {
  from: BlocklyTypes.Connection;
  to: BlocklyTypes.Connection;
  sourceKind: "next" | "output" | "input";
}

export function connectKeyboardBlocks(
  workspace: BlocklyTypes.Workspace,
  fromId: string,
  toId: string,
): ConnectResult {
  if (fromId === toId) return { ok: false, reason: "self" };
  const from = workspace.getBlockById(fromId);
  const to = workspace.getBlockById(toId);
  if (!from || !to) return { ok: false, reason: "no-block" };

  const candidates: ConnectionPair[] = [];
  if (from.nextConnection && to.previousConnection) {
    candidates.push({ from: from.nextConnection, to: to.previousConnection, sourceKind: "next" });
  }
  if (from.outputConnection) {
    for (const input of to.inputList) {
      const connection = input.connection;
      if (connection && connection.type === Blockly.ConnectionType.INPUT_VALUE) {
        candidates.push({ from: from.outputConnection, to: connection, sourceKind: "output" });
      }
    }
  }
  if (to.outputConnection) {
    for (const input of from.inputList) {
      const connection = input.connection;
      if (connection && connection.type === Blockly.ConnectionType.INPUT_VALUE) {
        candidates.push({ from: connection, to: to.outputConnection, sourceKind: "input" });
      }
    }
  }

  let sawCycle = false;
  for (const candidate of candidates) {
    const wouldCycle =
      candidate.sourceKind === "output" ? isAncestor(from, to) : isAncestor(to, from);
    if (wouldCycle) {
      sawCycle = true;
      continue;
    }
    let compatible = false;
    try {
      compatible = workspace.connectionChecker.canConnect(candidate.from, candidate.to, false);
    } catch {
      compatible = false;
    }
    if (!compatible) continue;
    try {
      candidate.from.connect(candidate.to);
      return { ok: true, reason: "ok" };
    } catch {
      return { ok: false, reason: "error" };
    }
  }
  return { ok: false, reason: sawCycle ? "cycle" : "incompatible" };
}

export function disconnectKeyboardBlock(
  workspace: BlocklyTypes.Workspace,
  blockId: string,
): boolean {
  const block = workspace.getBlockById(blockId);
  if (!block) return false;
  let changed = false;
  if (block.previousConnection?.isConnected()) {
    block.previousConnection.disconnect();
    changed = true;
  }
  if (block.outputConnection?.isConnected()) {
    block.outputConnection.disconnect();
    changed = true;
  }
  return changed;
}

export function deleteKeyboardBlock(workspace: BlocklyTypes.Workspace, blockId: string): boolean {
  const block = workspace.getBlockById(blockId);
  if (!block) return false;
  block.dispose(false);
  return true;
}

export function moveKeyboardBlockUp(workspace: BlocklyTypes.Workspace, blockId: string): boolean {
  const block = workspace.getBlockById(blockId);
  if (!block || block.getParent?.()) return false;
  block.moveBy(0, -140);
  return true;
}
