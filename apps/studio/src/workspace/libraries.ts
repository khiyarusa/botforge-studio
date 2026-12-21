import type * as BlocklyTypes from "blockly/core";

import { Blockly } from "../editor/blockly-runtime";

export const BLOCK_LIBRARIES_STORAGE_KEY = "botforge.block-libraries.v1";
export const MAX_BLOCK_LIBRARIES = 20;

export interface BlockLibrary {
  id: string;
  name: string;
  state: Record<string, unknown>;
  blockCount: number;
  createdAt: string;
  updatedAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function countBlocksInState(state: unknown): number {
  if (!isRecord(state)) {
    return 0;
  }
  if (state.type && typeof state.type === "string") {
    let count = 1;
    if (isRecord(state.inputs)) {
      for (const slot of Object.values(state.inputs)) {
        if (isRecord(slot) && isRecord(slot.block)) {
          count += countBlocksInState(slot.block);
        }
      }
    }
    if (isRecord(state.next) && isRecord(state.next.block)) {
      count += countBlocksInState(state.next.block);
    }
    return count;
  }
  if (isRecord(state.blocks) && Array.isArray(state.blocks.blocks)) {
    return state.blocks.blocks.reduce((sum, block) => sum + countBlocksInState(block), 0);
  }
  return 0;
}

export function normalizeBlockLibraries(raw: unknown): BlockLibrary[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const libraries: BlockLibrary[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!id || !name || name.length > 60 || ids.has(id) || names.has(name)) continue;
    if (!isRecord(item.state) || !item.state.type) continue;
    const blockCount = countBlocksInState(item.state);
    if (blockCount < 1) continue;
    ids.add(id);
    names.add(name);
    libraries.push({
      id,
      name,
      state: item.state,
      blockCount,
      createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
      updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : new Date().toISOString(),
    });
    if (libraries.length >= MAX_BLOCK_LIBRARIES) break;
  }
  return libraries;
}

export function loadBlockLibraries(): BlockLibrary[] {
  try {
    if (typeof window === "undefined") return [];
    const raw = window.localStorage.getItem(BLOCK_LIBRARIES_STORAGE_KEY);
    return raw ? normalizeBlockLibraries(JSON.parse(raw) as unknown) : [];
  } catch {
    return [];
  }
}

export function saveBlockLibraries(libraries: readonly BlockLibrary[]): boolean {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(BLOCK_LIBRARIES_STORAGE_KEY, JSON.stringify(libraries));
    }
    return true;
  } catch {
    return false;
  }
}

export function createLibraryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `lib-${crypto.randomUUID()}`;
  }
  return `lib-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function addBlockLibrary(
  libraries: readonly BlockLibrary[],
  name: string,
  state: Record<string, unknown>,
  now = new Date().toISOString(),
):
  | { ok: true; libraries: BlockLibrary[]; library: BlockLibrary }
  | { ok: false; libraries: BlockLibrary[]; error: "empty-name" | "full" | "empty-state" } {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return { ok: false, libraries: [...libraries], error: "empty-name" };
  }
  if (libraries.length >= MAX_BLOCK_LIBRARIES) {
    return { ok: false, libraries: [...libraries], error: "full" };
  }
  const blockCount = countBlocksInState(state);
  if (blockCount < 1) {
    return { ok: false, libraries: [...libraries], error: "empty-state" };
  }
  const library: BlockLibrary = {
    id: createLibraryId(),
    name: trimmed.slice(0, 60),
    state,
    blockCount,
    createdAt: now,
    updatedAt: now,
  };
  return { ok: true, libraries: [...libraries, library], library };
}

export function removeBlockLibrary(
  libraries: readonly BlockLibrary[],
  libraryId: string,
): BlockLibrary[] {
  return libraries.filter((library) => library.id !== libraryId);
}

export function captureBlockState(block: BlocklyTypes.Block): Record<string, unknown> | null {
  try {
    return Blockly.serialization.blocks.save(block, {
      addCoordinates: false,
      saveIds: false,
    }) as Record<string, unknown> | null;
  } catch {
    return null;
  }
}

export function insertLibraryIntoWorkspace(
  workspace: BlocklyTypes.Workspace,
  state: Record<string, unknown>,
  position?: { x: number; y: number },
): BlocklyTypes.Block | null {
  try {
    const clone = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
    delete clone.id;
    if (position) {
      clone.x = position.x;
      clone.y = position.y;
    }
    return Blockly.serialization.blocks.append(clone as never, workspace, { recordUndo: true });
  } catch {
    return null;
  }
}
