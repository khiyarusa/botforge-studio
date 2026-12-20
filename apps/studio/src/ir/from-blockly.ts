import { getBlockDefinition, type BlockDefinition } from "@botforge/blocks";

import { IR_VERSION, type IrBlock, type IrFieldValue, type ProjectIr } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFieldValue(value: unknown): value is IrFieldValue {
  return (
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

interface ConversionContext {
  blocks: IrBlock[];
  seen: WeakSet<object>;
  fallbackCounter: number;
}

function valueInputNames(definition: BlockDefinition | undefined): Set<string> {
  return new Set(
    (definition?.parts ?? [])
      .filter((part) => part.kind === "input-value")
      .map((part) => part.name),
  );
}

function statementInputNames(definition: BlockDefinition | undefined): Set<string> {
  return new Set((definition?.statementInputs ?? []).map((input) => input.name));
}

function visitBlockState(
  state: Record<string, unknown>,
  context: ConversionContext,
): string | null {
  if (context.seen.has(state)) {
    return null;
  }
  context.seen.add(state);

  const type = typeof state.type === "string" ? state.type : "";
  const id =
    typeof state.id === "string" && state.id.trim().length > 0
      ? state.id
      : `block-${++context.fallbackCounter}`;
  const definition = type ? getBlockDefinition(type) : undefined;

  const fields: Record<string, IrFieldValue> = {};
  if (isRecord(state.fields)) {
    for (const key of Object.keys(state.fields).sort()) {
      const value = state.fields[key];
      if (isFieldValue(value)) {
        fields[key] = value;
      }
    }
  }

  const block: IrBlock = { id, type };
  if (Object.keys(fields).length > 0) {
    block.fields = fields;
  }
  context.blocks.push(block);

  const statementNames = statementInputNames(definition);
  const valueNames = valueInputNames(definition);
  const inputMap: Record<string, string> = {};
  const statementMap: Record<string, string> = {};

  if (isRecord(state.inputs)) {
    for (const inputName of Object.keys(state.inputs).sort()) {
      const slot = state.inputs[inputName];
      if (!isRecord(slot) || !isRecord(slot.block)) {
        continue;
      }
      const childId = visitBlockState(slot.block, context);
      if (!childId) {
        continue;
      }
      if (statementNames.has(inputName)) {
        statementMap[inputName] = childId;
      } else if (valueNames.has(inputName) || !definition) {
        inputMap[inputName] = childId;
      } else {
        inputMap[inputName] = childId;
      }
    }
  }

  if (Object.keys(inputMap).length > 0) {
    block.inputs = inputMap;
  }
  if (Object.keys(statementMap).length > 0) {
    block.statements = statementMap;
  }

  if (isRecord(state.next) && isRecord(state.next.block)) {
    const nextId = visitBlockState(state.next.block, context);
    if (nextId) {
      block.next = nextId;
    }
  }

  return id;
}

/**
 * Converts a serialized Blockly workspace state into the versioned IR.
 * Stable Blockly block ids are preserved; only missing legacy ids receive a
 * deterministic fallback id.
 */
export function blocklyStateToIr(
  workspaceState: unknown,
  project: { id: string; name: string },
): ProjectIr {
  const context: ConversionContext = {
    blocks: [],
    seen: new WeakSet<object>(),
    fallbackCounter: 0,
  };

  if (isRecord(workspaceState)) {
    const blocksContainer = workspaceState.blocks;
    if (isRecord(blocksContainer) && Array.isArray(blocksContainer.blocks)) {
      for (const topLevel of blocksContainer.blocks) {
        if (isRecord(topLevel)) {
          visitBlockState(topLevel, context);
        }
      }
    }
  }

  return {
    irVersion: IR_VERSION,
    projectId: project.id,
    name: project.name,
    blocks: context.blocks,
  };
}
