export type ProjectSourceKind = "blank" | "template" | "example";

export interface ProjectSummary {
  id: string;
  name: string;
  sourceKind: ProjectSourceKind;
  sourceId: string | null;
  createdAt: string;
  updatedAt: string;
}

export const RECENT_PROJECTS_STORAGE_KEY = "botforge.recent-projects.v1";
const MAX_RECENT_PROJECTS = 8;
const SOURCE_KINDS: readonly ProjectSourceKind[] = ["blank", "template", "example"];

export function createProjectId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `project-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isProjectSummary(value: unknown): value is ProjectSummary {
  if (!value || typeof value !== "object") {
    return false;
  }

  const item = value as Record<string, unknown>;

  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    item.name.trim().length > 0 &&
    typeof item.sourceKind === "string" &&
    SOURCE_KINDS.includes(item.sourceKind as ProjectSourceKind) &&
    (item.sourceId === null || typeof item.sourceId === "string") &&
    typeof item.createdAt === "string" &&
    typeof item.updatedAt === "string"
  );
}

export function sortProjects(projects: readonly ProjectSummary[]): ProjectSummary[] {
  return [...projects].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));
}

export function upsertProject(
  projects: readonly ProjectSummary[],
  project: ProjectSummary,
): ProjectSummary[] {
  return sortProjects([project, ...projects.filter((item) => item.id !== project.id)]).slice(
    0,
    MAX_RECENT_PROJECTS,
  );
}

export function loadProjects(): ProjectSummary[] {
  try {
    const raw = window.localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY);

    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return sortProjects(parsed.filter(isProjectSummary)).slice(0, MAX_RECENT_PROJECTS);
  } catch {
    return [];
  }
}

export function saveProjects(projects: readonly ProjectSummary[]): void {
  try {
    window.localStorage.setItem(RECENT_PROJECTS_STORAGE_KEY, JSON.stringify(projects));
  } catch {
    return;
  }
}
