import type { IrBlock, ProjectIr } from "../ir/types";

export const HISTORY_STORAGE_PREFIX = "botforge.project-history.v1.";
export const MAX_SNAPSHOTS = 20;

export interface ProjectSnapshot {
  id: string;
  createdAt: string;
  label: string;
  ir: ProjectIr;
  workspace: Record<string, unknown>;
  signature: string;
}

export interface SnapshotInput {
  label: string;
  ir: ProjectIr;
  workspace: Record<string, unknown>;
}

export interface SnapshotDiff {
  added: IrBlock[];
  removed: IrBlock[];
  changed: Array<{ id: string; type: string; changes: string[] }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hashText(text: string): string {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${(hash >>> 0).toString(16)}-${text.length.toString(16)}`;
}

export function snapshotSignature(ir: ProjectIr, workspace: Record<string, unknown>): string {
  return hashText(JSON.stringify({ ir, workspace }));
}

function storageKey(projectId: string): string {
  return `${HISTORY_STORAGE_PREFIX}${projectId}`;
}

function cloneIr(ir: ProjectIr): ProjectIr {
  return JSON.parse(JSON.stringify(ir)) as ProjectIr;
}

function cloneWorkspace(workspace: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(workspace)) as Record<string, unknown>;
}

function normalizeSnapshot(raw: unknown): ProjectSnapshot | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    typeof raw.id !== "string" ||
    typeof raw.createdAt !== "string" ||
    typeof raw.label !== "string" ||
    typeof raw.signature !== "string" ||
    !isRecord(raw.workspace) ||
    !isRecord(raw.ir) ||
    !Array.isArray((raw.ir as Record<string, unknown>).blocks)
  ) {
    return null;
  }
  return {
    id: raw.id,
    createdAt: raw.createdAt,
    label: raw.label,
    ir: raw.ir as unknown as ProjectIr,
    workspace: raw.workspace,
    signature: raw.signature,
  };
}

export function loadHistory(projectId: string): ProjectSnapshot[] {
  try {
    if (typeof window === "undefined") {
      return [];
    }
    const raw = window.localStorage.getItem(storageKey(projectId));
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map(normalizeSnapshot)
      .filter((item): item is ProjectSnapshot => item !== null)
      .slice(-MAX_SNAPSHOTS);
  } catch {
    return [];
  }
}

export function saveHistory(projectId: string, snapshots: readonly ProjectSnapshot[]): boolean {
  try {
    if (typeof window === "undefined") {
      return false;
    }
    window.localStorage.setItem(
      storageKey(projectId),
      JSON.stringify(snapshots.slice(-MAX_SNAPSHOTS)),
    );
    return true;
  } catch {
    return false;
  }
}

export function addSnapshot(
  projectId: string,
  input: SnapshotInput,
  now: Date = new Date(),
): { snapshots: ProjectSnapshot[]; snapshot: ProjectSnapshot; duplicate: boolean } {
  const existing = loadHistory(projectId);
  const ir = cloneIr(input.ir);
  const workspace = cloneWorkspace(input.workspace);
  const signature = snapshotSignature(ir, workspace);
  const last = existing[existing.length - 1];
  const label = input.label.trim().slice(0, 60) || "Version";
  if (last && last.signature === signature && last.label === label) {
    return { snapshots: existing, snapshot: last, duplicate: true };
  }
  const snapshot: ProjectSnapshot = {
    id: `snap-${now.getTime()}-${existing.length + 1}`,
    createdAt: now.toISOString(),
    label,
    ir,
    workspace,
    signature,
  };
  const snapshots = [...existing, snapshot].slice(-MAX_SNAPSHOTS);
  saveHistory(projectId, snapshots);
  return { snapshots, snapshot, duplicate: false };
}

function blockChanges(older: IrBlock, newer: IrBlock): string[] {
  const changes: string[] = [];
  if (older.type !== newer.type) {
    changes.push("type");
  }
  if (JSON.stringify(older.fields ?? {}) !== JSON.stringify(newer.fields ?? {})) {
    changes.push("fields");
  }
  if (JSON.stringify(older.inputs ?? {}) !== JSON.stringify(newer.inputs ?? {})) {
    changes.push("inputs");
  }
  if (JSON.stringify(older.statements ?? {}) !== JSON.stringify(newer.statements ?? {})) {
    changes.push("statements");
  }
  if ((older.next ?? null) !== (newer.next ?? null)) {
    changes.push("next");
  }
  return changes;
}

export function diffSnapshots(older: ProjectIr, newer: ProjectIr): SnapshotDiff {
  const olderById = new Map(older.blocks.map((block) => [block.id, block]));
  const newerById = new Map(newer.blocks.map((block) => [block.id, block]));
  const added = newer.blocks.filter((block) => !olderById.has(block.id));
  const removed = older.blocks.filter((block) => !newerById.has(block.id));
  const changed: SnapshotDiff["changed"] = [];
  for (const block of newer.blocks) {
    const before = olderById.get(block.id);
    if (!before) {
      continue;
    }
    const changes = blockChanges(before, block);
    if (changes.length > 0) {
      changed.push({ id: block.id, type: block.type, changes });
    }
  }
  return { added, removed, changed };
}
