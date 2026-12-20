import type { ProjectSourceKind, ProjectSummary } from "./projects";

export const PROJECT_FILE_FORMAT = "botforge-project";
export const PROJECT_FILE_VERSION = 1;
export const PROJECT_DOCUMENT_PREFIX = "botforge.project.v1.";

export type ProjectFileErrorCode =
  "invalid-json" | "wrong-format" | "unsupported-version" | "invalid-fields";

export class ProjectFileError extends Error {
  readonly code: ProjectFileErrorCode;

  constructor(code: ProjectFileErrorCode, message?: string) {
    super(message ?? code);
    this.name = "ProjectFileError";
    this.code = code;
  }
}

export interface BotForgeProjectFile {
  format: typeof PROJECT_FILE_FORMAT;
  formatVersion: typeof PROJECT_FILE_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  sourceKind: ProjectSourceKind;
  sourceId: string | null;
  editor: {
    kind: "blockly";
    workspace: Record<string, unknown>;
  };
}

const SOURCE_KINDS: readonly ProjectSourceKind[] = ["blank", "template", "example"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function emptyWorkspaceState(): Record<string, unknown> {
  return {
    blocks: {
      languageVersion: 0,
      blocks: [],
    },
  };
}

export function createProjectFile(
  project: ProjectSummary,
  workspace: Record<string, unknown>,
  updatedAt = project.updatedAt,
): BotForgeProjectFile {
  return {
    format: PROJECT_FILE_FORMAT,
    formatVersion: PROJECT_FILE_VERSION,
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt,
    sourceKind: project.sourceKind,
    sourceId: project.sourceId,
    editor: {
      kind: "blockly",
      workspace,
    },
  };
}

function migrateProjectFile(record: Record<string, unknown>): Record<string, unknown> {
  const version = record.formatVersion;

  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new ProjectFileError("invalid-fields", "Missing project format version");
  }

  if (version > PROJECT_FILE_VERSION) {
    throw new ProjectFileError("unsupported-version", "Project was made with a newer app version");
  }

  if (version !== PROJECT_FILE_VERSION) {
    throw new ProjectFileError("invalid-fields", "Unknown project format version");
  }

  return record;
}

export function parseProjectFile(raw: string): BotForgeProjectFile {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ProjectFileError("invalid-json", "File is not valid JSON");
  }

  if (!isRecord(parsed) || parsed.format !== PROJECT_FILE_FORMAT) {
    throw new ProjectFileError("wrong-format", "File is not a BotForge project");
  }

  const record = migrateProjectFile(parsed);
  const { id, name, createdAt, updatedAt, sourceKind, sourceId, editor } = record;

  const validEditor = isRecord(editor) && editor.kind === "blockly" && isRecord(editor.workspace);

  if (
    typeof id !== "string" ||
    id.trim().length === 0 ||
    typeof name !== "string" ||
    name.trim().length === 0 ||
    typeof createdAt !== "string" ||
    typeof updatedAt !== "string" ||
    typeof sourceKind !== "string" ||
    !SOURCE_KINDS.includes(sourceKind as ProjectSourceKind) ||
    !(sourceId === null || typeof sourceId === "string") ||
    !validEditor
  ) {
    throw new ProjectFileError("invalid-fields", "Project file is missing required fields");
  }

  return {
    format: PROJECT_FILE_FORMAT,
    formatVersion: PROJECT_FILE_VERSION,
    id,
    name,
    createdAt,
    updatedAt,
    sourceKind: sourceKind as ProjectSourceKind,
    sourceId,
    editor: {
      kind: "blockly",
      workspace: (editor as { workspace: Record<string, unknown> }).workspace,
    },
  };
}

export function serializeProjectFile(file: BotForgeProjectFile): string {
  return `${JSON.stringify(
    {
      format: PROJECT_FILE_FORMAT,
      formatVersion: PROJECT_FILE_VERSION,
      id: file.id,
      name: file.name,
      createdAt: file.createdAt,
      updatedAt: file.updatedAt,
      sourceKind: file.sourceKind,
      sourceId: file.sourceId,
      editor: {
        kind: "blockly",
        workspace: file.editor.workspace,
      },
    },
    null,
    2,
  )}\n`;
}

export function fileToProjectSummary(file: BotForgeProjectFile): ProjectSummary {
  return {
    id: file.id,
    name: file.name,
    sourceKind: file.sourceKind,
    sourceId: file.sourceId,
    createdAt: file.createdAt,
    updatedAt: file.updatedAt,
  };
}

export function projectDocumentStorageKey(projectId: string): string {
  return `${PROJECT_DOCUMENT_PREFIX}${projectId}`;
}

export function saveProjectDocument(file: BotForgeProjectFile): boolean {
  try {
    window.localStorage.setItem(projectDocumentStorageKey(file.id), serializeProjectFile(file));
    return true;
  } catch {
    return false;
  }
}

export type LoadProjectDocumentResult =
  | { status: "missing" }
  | { status: "ok"; file: BotForgeProjectFile }
  | { status: "invalid"; code: ProjectFileErrorCode };

export function loadProjectDocument(projectId: string): LoadProjectDocumentResult {
  let raw: string | null;

  try {
    raw = window.localStorage.getItem(projectDocumentStorageKey(projectId));
  } catch {
    return { status: "missing" };
  }

  if (raw === null) {
    return { status: "missing" };
  }

  try {
    return { status: "ok", file: parseProjectFile(raw) };
  } catch (error) {
    if (error instanceof ProjectFileError) {
      return { status: "invalid", code: error.code };
    }
    return { status: "invalid", code: "invalid-json" };
  }
}

export function sanitizeFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 60)
    .trim();

  return cleaned.length > 0 ? cleaned : "botforge-project";
}

export function downloadProjectFile(file: BotForgeProjectFile): boolean {
  if (
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return false;
  }

  const blob = new Blob([serializeProjectFile(file)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${sanitizeFileName(file.name)}.botforge`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => {
    if (typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(url);
    }
  }, 0);
  return true;
}

export function readFileText(file: File): Promise<string> {
  if (typeof file.text === "function") {
    return file.text();
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("read"));
    reader.readAsText(file);
  });
}
