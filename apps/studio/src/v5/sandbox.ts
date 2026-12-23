import { createProjectFile, parseProjectFileDetailed, serializeProjectFile } from "../project-file";

export const SANDBOX_STORAGE_PREFIX = "botforge.v5.sandbox.v1.";
export interface SandboxSnapshot {
  label: string;
  workspace: Record<string, unknown>;
}

export interface SandboxState {
  projectId: string;
  sourceProjectId: string;
  workspace: Record<string, unknown>;
  snapshots: SandboxSnapshot[];
  cursor: number;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function sandboxKey(sandboxId: string): string {
  return `${SANDBOX_STORAGE_PREFIX}${sandboxId}`;
}

export function loadSandbox(sandboxId: string): SandboxState | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(sandboxKey(sandboxId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (
      typeof record.projectId !== "string" ||
      typeof record.sourceProjectId !== "string" ||
      !record.workspace ||
      typeof record.workspace !== "object" ||
      !Array.isArray(record.snapshots)
    ) {
      return null;
    }
    return parsed as SandboxState;
  } catch {
    return null;
  }
}

export function saveSandbox(state: SandboxState): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(sandboxKey(state.projectId), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function createSandboxCopy(
  sourceProjectId: string,
  sandboxId: string,
  label = "Practice",
): SandboxState | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(`botforge.project.v1.${sourceProjectId}`);
    if (!raw) return null;
    const parsed = parseProjectFileDetailed(raw);
    const copy = createProjectFile(
      {
        ...parsed.file,
        id: sandboxId,
        name: `${label}: ${parsed.file.name}`,
      },
      clone(parsed.file.editor.workspace),
      clone(parsed.file.tests.scenarios),
      parsed.file.updatedAt,
      parsed.file.ir.database ? clone(parsed.file.ir.database) : undefined,
      [],
      parsed.file.ir.miniApp ? clone(parsed.file.ir.miniApp) : undefined,
    );
    // Keep the real project untouched; the sandbox copy stays in its own key.
    const state: SandboxState = {
      projectId: sandboxId,
      sourceProjectId,
      workspace: clone(copy.editor.workspace),
      snapshots: [{ label: "Start", workspace: clone(copy.editor.workspace) }],
      cursor: 0,
    };
    saveSandbox(state);
    window.localStorage.setItem(sandboxKey(sandboxId) + ".document", serializeProjectFile(copy));
    return state;
  } catch {
    return null;
  }
}

export function applySandboxWorkspace(
  state: SandboxState,
  workspace: Record<string, unknown>,
  label: string,
): SandboxState {
  const nextSnapshots = state.snapshots.slice(0, state.cursor + 1);
  nextSnapshots.push({ label, workspace: clone(workspace) });
  const trimmed = nextSnapshots.slice(-20);
  const next: SandboxState = {
    ...state,
    workspace: clone(workspace),
    snapshots: trimmed,
    cursor: trimmed.length - 1,
  };
  saveSandbox(next);
  return next;
}

export function undoSandbox(state: SandboxState): SandboxState {
  if (state.cursor <= 0) return state;
  const cursor = state.cursor - 1;
  const next = { ...state, cursor, workspace: clone(state.snapshots[cursor]!.workspace) };
  saveSandbox(next);
  return next;
}

export function redoSandbox(state: SandboxState): SandboxState {
  if (state.cursor >= state.snapshots.length - 1) return state;
  const cursor = state.cursor + 1;
  const next = { ...state, cursor, workspace: clone(state.snapshots[cursor]!.workspace) };
  saveSandbox(next);
  return next;
}
