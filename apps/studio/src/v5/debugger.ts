import { getBlockDefinition } from "@botforge/blocks";
import {
  cloneSimulatorState,
  createSimulatorState,
  runSimulation,
  type ChatMessage,
  type SimulatorInput,
  type SimulatorState,
  type SimulationOptions,
  type SimulationResult,
  type SimulationStep,
} from "../simulator/engine";
import type { IrBlock, ProjectIr } from "../ir/types";

export interface DebugDiff {
  variables?: Record<string, { before?: number; after?: number }>;
  tables?: Record<string, { before?: string; after?: string }>;
  data?: Record<string, { before?: string; after?: string }>;
}

export interface DebugFrame {
  index: number;
  blockId: string;
  blockType: string;
  label: string;
  state: SimulatorState;
  diff: DebugDiff;
  error?: string;
  breakpoint: boolean;
}

export interface DebugTimeline {
  ir: ProjectIr;
  input: SimulatorInput;
  initial: SimulatorState;
  result: SimulationResult;
  frames: DebugFrame[];
  cursor: number;
  breakpoints: string[];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function applyStep(state: SimulatorState, step: SimulationStep): void {
  if (step.message) {
    const existing = state.messages.find((item) => item.id === step.message!.id);
    if (existing) {
      Object.assign(existing, step.message);
    } else {
      state.messages.push({ ...step.message });
    }
  }
  if (step.variable) state.variables[step.variable.name] = step.variable.value;
  if (step.table) state.tables[step.table.key] = step.table.value;
  if (step.tableRemoved) delete state.tables[step.tableRemoved];
  if (step.data) state.data[step.data.key] = { value: step.data.value, number: step.data.number };
  if (step.dataRemoved) delete state.data[step.dataRemoved];
  if (step.dataCleared) state.data = {};
  if (step.game) state.game = clone(step.game);
  if (step.scene) state.scene = clone(step.scene);
  if (step.service) state.service = clone(step.service);
  if (typeof step.virtualTime === "number") state.virtualNow = step.virtualTime;
  if (step.error) {
    state.lastError = step.error;
    state.errorsCount += 1;
  }
}

function diffStates(before: SimulatorState, after: SimulatorState): DebugDiff {
  const diff: DebugDiff = {};
  const variables: DebugDiff["variables"] = {};
  for (const key of new Set([...Object.keys(before.variables), ...Object.keys(after.variables)])) {
    if (before.variables[key] !== after.variables[key]) {
      variables[key] = { before: before.variables[key], after: after.variables[key] };
    }
  }
  if (Object.keys(variables).length > 0) diff.variables = variables;
  const tables: DebugDiff["tables"] = {};
  for (const key of new Set([...Object.keys(before.tables), ...Object.keys(after.tables)])) {
    if (before.tables[key] !== after.tables[key]) {
      tables[key] = { before: before.tables[key], after: after.tables[key] };
    }
  }
  if (Object.keys(tables).length > 0) diff.tables = tables;
  const data: DebugDiff["data"] = {};
  for (const key of new Set([...Object.keys(before.data), ...Object.keys(after.data)])) {
    if (JSON.stringify(before.data[key]) !== JSON.stringify(after.data[key])) {
      data[key] = { before: before.data[key]?.value, after: after.data[key]?.value };
    }
  }
  if (Object.keys(data).length > 0) diff.data = data;
  return diff;
}

function blockLabel(block: IrBlock | undefined, ir: ProjectIr): string {
  if (!block) return "unknown";
  return ir.blocks.find((item) => item.id === block.id)?.type ?? block.type;
}

export function buildDebugTimeline(
  ir: ProjectIr,
  input: SimulatorInput,
  options: SimulationOptions = {},
  breakpoints: readonly string[] = [],
): DebugTimeline {
  const initial = options.previousState
    ? cloneSimulatorState(options.previousState)
    : createSimulatorState();
  const result = runSimulation(clone(ir), input, {
    ...options,
    previousState: cloneSimulatorState(initial),
  });
  const byId = new Map(ir.blocks.map((block) => [block.id, block]));
  const state = cloneSimulatorState(initial);
  const userMessage: ChatMessage = result.userMessage;
  state.messages.push({ ...userMessage });
  const frames: DebugFrame[] = [];
  for (const [index, step] of result.steps.entries()) {
    const before = cloneSimulatorState(state);
    applyStep(state, step);
    const block = byId.get(step.blockId);
    frames.push({
      index,
      blockId: step.blockId,
      blockType: block?.type ?? "unknown",
      label: blockLabel(block, ir),
      state: cloneSimulatorState(state),
      diff: diffStates(before, state),
      ...(step.error ? { error: step.error } : {}),
      breakpoint: breakpoints.includes(step.blockId),
    });
  }
  return {
    ir: clone(ir),
    input: clone(input),
    initial: cloneSimulatorState(initial),
    result,
    frames,
    cursor: frames.length > 0 ? frames.length - 1 : 0,
    breakpoints: [...breakpoints],
  };
}

export function stateAt(timeline: DebugTimeline, cursor: number): SimulatorState {
  if (timeline.frames.length === 0) {
    const state = cloneSimulatorState(timeline.initial);
    state.messages.push({ ...timeline.result.userMessage });
    return state;
  }
  const clamped = Math.min(Math.max(0, cursor), timeline.frames.length - 1);
  return cloneSimulatorState(timeline.frames[clamped]!.state);
}

export function stepForward(timeline: DebugTimeline): DebugTimeline {
  return {
    ...timeline,
    cursor: Math.min(Math.max(0, timeline.frames.length - 1), timeline.cursor + 1),
  };
}

export function stepBackward(timeline: DebugTimeline): DebugTimeline {
  return { ...timeline, cursor: Math.max(0, timeline.cursor - 1) };
}

export function nextBreakpoint(timeline: DebugTimeline): DebugTimeline {
  const found = timeline.frames.findIndex(
    (frame) => frame.index > timeline.cursor && timeline.breakpoints.includes(frame.blockId),
  );
  return found >= 0 ? { ...timeline, cursor: found } : timeline;
}

export function toggleBreakpoint(timeline: DebugTimeline, blockId: string): DebugTimeline {
  const breakpoints = timeline.breakpoints.includes(blockId)
    ? timeline.breakpoints.filter((item) => item !== blockId)
    : [...timeline.breakpoints, blockId];
  return {
    ...timeline,
    breakpoints,
    frames: timeline.frames.map((frame) => ({
      ...frame,
      breakpoint: breakpoints.includes(frame.blockId),
    })),
  };
}

export function debugBlockName(blockId: string, ir: ProjectIr): string {
  const block = ir.blocks.find((item) => item.id === blockId);
  if (!block) return blockId;
  return getBlockDefinition(block.type)?.type ?? block.type;
}
