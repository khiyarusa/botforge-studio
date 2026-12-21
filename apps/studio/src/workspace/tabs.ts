import type { ProjectSummary } from "../projects";

export const WORKSPACE_TABS_STORAGE_KEY = "botforge.workspace-tabs.v1";
export const MAX_WORKSPACE_TABS = 6;

export function normalizeWorkspaceTabs(raw: unknown, projectIds: readonly string[]): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const known = new Set(projectIds);
  const tabs: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && known.has(item) && !tabs.includes(item)) {
      tabs.push(item);
      if (tabs.length >= MAX_WORKSPACE_TABS) {
        break;
      }
    }
  }
  return tabs;
}

export function loadWorkspaceTabs(projects: readonly ProjectSummary[]): string[] {
  try {
    if (typeof window === "undefined") {
      return [];
    }
    const raw = window.localStorage.getItem(WORKSPACE_TABS_STORAGE_KEY);
    return raw
      ? normalizeWorkspaceTabs(
          JSON.parse(raw) as unknown,
          projects.map((project) => project.id),
        )
      : [];
  } catch {
    return [];
  }
}

export function saveWorkspaceTabs(tabs: readonly string[]): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(WORKSPACE_TABS_STORAGE_KEY, JSON.stringify(tabs));
    }
  } catch {
    // Tabs are a convenience; losing them never affects projects.
  }
}

export function addWorkspaceTab(tabs: readonly string[], projectId: string): string[] {
  if (tabs.includes(projectId)) {
    return [...tabs];
  }
  const next = [...tabs, projectId];
  return next.length > MAX_WORKSPACE_TABS ? next.slice(next.length - MAX_WORKSPACE_TABS) : next;
}

export function removeWorkspaceTab(tabs: readonly string[], projectId: string): string[] {
  return tabs.filter((id) => id !== projectId);
}

export function nextActiveTabAfterClose(
  tabs: readonly string[],
  closingId: string,
  activeId: string | null,
): string | null {
  if (activeId !== closingId) {
    return activeId;
  }
  const index = tabs.indexOf(closingId);
  const remaining = tabs.filter((id) => id !== closingId);
  if (remaining.length === 0) {
    return null;
  }
  return remaining[Math.min(Math.max(0, index), remaining.length - 1)] ?? remaining[0]!;
}
