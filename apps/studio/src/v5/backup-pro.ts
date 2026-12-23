import type { ProjectSummary } from "../projects";

export interface SnapshotProject extends ProjectSummary {
  document: string;
}

export interface VersionedSnapshot {
  format: "botforge.snapshot.v5";
  version: number;
  label: string;
  createdAt: string;
  checksum: string;
  projects: SnapshotProject[];
}

export function checksumText(text: string): string {
  let hashA = 0x811c9dc5;
  let hashB = 0x9e3779b9;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    hashA ^= code;
    hashA = Math.imul(hashA, 0x01000193) >>> 0;
    hashB = Math.imul(hashB ^ code, 0x85ebca6b) >>> 0;
  }
  return `${hashA.toString(16).padStart(8, "0")}${hashB.toString(16).padStart(8, "0")}`;
}

function snapshotBody(label: string, createdAt: string, projects: readonly SnapshotProject[]) {
  return {
    format: "botforge.snapshot.v5" as const,
    label,
    createdAt,
    projects: projects.map((project) => ({ ...project })),
  };
}

export function createVersionedSnapshot(
  version: number,
  label: string,
  projects: readonly SnapshotProject[],
  createdAt = new Date().toISOString(),
): VersionedSnapshot {
  const body = snapshotBody(label, createdAt, projects);
  return {
    ...body,
    version: Math.max(1, Math.trunc(version)),
    checksum: checksumText(JSON.stringify(body)),
  };
}

export function verifySnapshot(snapshot: unknown): snapshot is VersionedSnapshot {
  if (!snapshot || typeof snapshot !== "object") return false;
  const record = snapshot as Partial<VersionedSnapshot>;
  if (record.format !== "botforge.snapshot.v5") return false;
  if (typeof record.version !== "number" || !Number.isInteger(record.version) || record.version < 1)
    return false;
  if (typeof record.label !== "string" || record.label.trim().length === 0) return false;
  if (typeof record.createdAt !== "string" || !Array.isArray(record.projects)) return false;
  if (typeof record.checksum !== "string") return false;
  const body = snapshotBody(record.label, record.createdAt, record.projects);
  return checksumText(JSON.stringify(body)) === record.checksum;
}

export interface RestoreDiff {
  added: string[];
  removed: string[];
  changed: string[];
  unchanged: string[];
}

export function previewRestoreDiff(
  current: readonly SnapshotProject[],
  snapshot: readonly SnapshotProject[],
): RestoreDiff {
  const now = new Map(current.map((project) => [project.id, project]));
  const old = new Map(snapshot.map((project) => [project.id, project]));
  const diff: RestoreDiff = { added: [], removed: [], changed: [], unchanged: [] };
  for (const id of old.keys()) {
    if (!now.has(id)) diff.added.push(id);
    else if (JSON.stringify(now.get(id)) !== JSON.stringify(old.get(id))) diff.changed.push(id);
    else diff.unchanged.push(id);
  }
  for (const id of now.keys()) {
    if (!old.has(id)) diff.removed.push(id);
  }
  return {
    added: diff.added.sort(),
    removed: diff.removed.sort(),
    changed: diff.changed.sort(),
    unchanged: diff.unchanged.sort(),
  };
}

export interface ProjectBundle {
  format: "botforge.bundle.v5";
  exportedAt: string;
  projects: SnapshotProject[];
}

export function exportProjectBundle(
  projects: readonly SnapshotProject[],
  exportedAt = new Date().toISOString(),
): string {
  const bundle: ProjectBundle = {
    format: "botforge.bundle.v5",
    exportedAt,
    projects: projects.map((project) => ({ ...project })),
  };
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

export function importProjectBundle(
  raw: string,
): { ok: true; bundle: ProjectBundle } | { ok: false; error: { en: string; fa: string } } {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") throw new Error("shape");
    const record = parsed as Partial<ProjectBundle>;
    if (record.format !== "botforge.bundle.v5" || !Array.isArray(record.projects))
      throw new Error("format");
    const projects = record.projects.filter(
      (project): project is SnapshotProject =>
        Boolean(project) &&
        typeof project.id === "string" &&
        typeof project.name === "string" &&
        typeof project.document === "string",
    );
    if (projects.length === 0) throw new Error("empty");
    return {
      ok: true,
      bundle: {
        format: "botforge.bundle.v5",
        exportedAt: typeof record.exportedAt === "string" ? record.exportedAt : "",
        projects,
      },
    };
  } catch {
    return {
      ok: false,
      error: {
        en: "That file is not a BotForge project bundle. Pick the bundle file you exported.",
        fa: "این فایل بسته پروژه بات‌فورج نیست. فایل بسته‌ای که خروجی گرفتی را انتخاب کن.",
      },
    };
  }
}
