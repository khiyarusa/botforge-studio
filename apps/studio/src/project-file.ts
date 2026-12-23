import { blocklyStateToIr } from "./ir/from-blockly";
import { IrError, migrateIrObject, readIrVersion } from "./ir/migrate";
import { IR_VERSION, type ProjectIr, type ProjectDatabase, type ProjectMiniApp } from "./ir/types";
import type { PluginManifest } from "@botforge/blocks";

import { expandPluginMacros } from "./packs/macro";
import type { ProjectSourceKind, ProjectSummary } from "./projects";
import type { ProjectScenario, ScenarioStep } from "./simulator/scenario";
import { normalizeStateMachine, type StateMachineDefinition } from "./statemachine/model";

export const PROJECT_FILE_FORMAT = "botforge-project";
export const PROJECT_FILE_VERSION = 3;
export const PROJECT_DOCUMENT_PREFIX = "botforge.project.v1.";
export const MIGRATION_BACKUP_PREFIX = "botforge.migration-backup.v1.";
export const PROJECT_JOURNAL_PREFIX = "botforge.project-journal.v1.";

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

export interface ProjectTests {
  scenarios: ProjectScenario[];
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
  ir: ProjectIr;
  tests: ProjectTests;
  stateMachine?: StateMachineDefinition;
  editor: {
    kind: "blockly";
    workspace: Record<string, unknown>;
  };
}

export interface ParsedProjectFile {
  file: BotForgeProjectFile;
  migratedFrom?: number;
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
  scenarios: readonly ProjectScenario[] = [],
  updatedAt = project.updatedAt,
  database?: ProjectDatabase,
  plugins: readonly PluginManifest[] = [],
  miniApp?: ProjectMiniApp,
  stateMachine?: StateMachineDefinition,
): BotForgeProjectFile {
  const rawIr = blocklyStateToIr(workspace, { id: project.id, name: project.name });
  const ir = plugins.length > 0 ? expandPluginMacros(rawIr, plugins) : rawIr;
  if (database) {
    ir.database = JSON.parse(JSON.stringify(database)) as ProjectDatabase;
  }
  if (miniApp) {
    ir.miniApp = JSON.parse(JSON.stringify(miniApp)) as ProjectMiniApp;
  }
  return {
    format: PROJECT_FILE_FORMAT,
    formatVersion: PROJECT_FILE_VERSION,
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt,
    sourceKind: project.sourceKind,
    sourceId: project.sourceId,
    ir,
    tests: {
      scenarios: scenarios.map((scenario) => ({
        ...scenario,
        steps: scenario.steps.map((step) => ({ ...step })),
      })),
    },
    ...(stateMachine
      ? { stateMachine: JSON.parse(JSON.stringify(stateMachine)) as StateMachineDefinition }
      : {}),
    editor: {
      kind: "blockly",
      workspace,
    },
  };
}

function normalizeScenarioStep(raw: unknown): ScenarioStep {
  if (
    !isRecord(raw) ||
    typeof raw.id !== "string" ||
    typeof raw.input !== "string" ||
    typeof raw.expect !== "string"
  ) {
    throw new ProjectFileError("invalid-fields", "Invalid scenario step");
  }
  return {
    id: raw.id,
    input: raw.input,
    expect: raw.expect,
    ...(typeof raw.expectError === "string" ? { expectError: raw.expectError } : {}),
    ...(typeof raw.button === "string" ? { button: raw.button } : {}),
  };
}

function normalizeScenarios(raw: unknown): ProjectScenario[] {
  if (!Array.isArray(raw)) {
    throw new ProjectFileError("invalid-fields", "tests.scenarios must be an array");
  }
  return raw.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      !Array.isArray(item.steps)
    ) {
      throw new ProjectFileError("invalid-fields", "Invalid scenario");
    }
    return {
      id: item.id,
      name: item.name,
      steps: item.steps.map(normalizeScenarioStep),
    };
  });
}

function parseEditor(raw: unknown): { kind: "blockly"; workspace: Record<string, unknown> } {
  if (!isRecord(raw) || raw.kind !== "blockly" || !isRecord(raw.workspace)) {
    throw new ProjectFileError("invalid-fields", "Invalid editor workspace");
  }
  return { kind: "blockly", workspace: raw.workspace };
}

function validateEnvelope(record: Record<string, unknown>) {
  const { id, name, createdAt, updatedAt, sourceKind, sourceId } = record;
  if (
    typeof id !== "string" ||
    id.trim().length === 0 ||
    typeof name !== "string" ||
    name.trim().length === 0 ||
    typeof createdAt !== "string" ||
    typeof updatedAt !== "string" ||
    typeof sourceKind !== "string" ||
    !SOURCE_KINDS.includes(sourceKind as ProjectSourceKind) ||
    !(sourceId === null || typeof sourceId === "string")
  ) {
    throw new ProjectFileError("invalid-fields", "Project file is missing required fields");
  }
  return {
    id,
    name,
    createdAt,
    updatedAt,
    sourceKind: sourceKind as ProjectSourceKind,
    sourceId,
  };
}

function parseIrForFile(raw: unknown): ProjectIr {
  try {
    return migrateIrObject(raw);
  } catch (error) {
    if (error instanceof IrError) {
      if (error.code === "ir.unsupported_version") {
        throw new ProjectFileError("unsupported-version", "IR version is newer than this app");
      }
      throw new ProjectFileError("invalid-fields", error.message);
    }
    throw new ProjectFileError("invalid-fields", "Invalid IR");
  }
}

function parseProjectRecord(record: Record<string, unknown>): ParsedProjectFile {
  const version = record.formatVersion;
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new ProjectFileError("invalid-fields", "Missing project format version");
  }
  if (version > PROJECT_FILE_VERSION) {
    throw new ProjectFileError("unsupported-version", "Project was made with a newer app version");
  }
  if (version !== 1 && version !== 2 && version !== PROJECT_FILE_VERSION) {
    throw new ProjectFileError("invalid-fields", "Unknown project format version");
  }

  const envelope = validateEnvelope(record);
  const editor = parseEditor(record.editor);

  if (version === 1) {
    const ir = blocklyStateToIr(editor.workspace, { id: envelope.id, name: envelope.name });
    return {
      file: {
        format: PROJECT_FILE_FORMAT,
        formatVersion: PROJECT_FILE_VERSION,
        ...envelope,
        ir,
        tests: { scenarios: [] },
        editor,
      },
      migratedFrom: 1,
    };
  }

  const rawIrVersion = readIrVersion(record.ir);
  const ir = parseIrForFile(record.ir);
  const migratedIr = rawIrVersion !== undefined && rawIrVersion < IR_VERSION;
  if (!isRecord(record.tests)) {
    throw new ProjectFileError("invalid-fields", "Missing project tests");
  }
  const scenarios = normalizeScenarios(record.tests.scenarios);

  const stateMachine = normalizeStateMachine(record.stateMachine);
  return {
    file: {
      format: PROJECT_FILE_FORMAT,
      formatVersion: PROJECT_FILE_VERSION,
      ...envelope,
      ir,
      tests: { scenarios },
      ...(stateMachine ? { stateMachine } : {}),
      editor,
    },
    ...(version === 2 ? { migratedFrom: 2 } : migratedIr ? { migratedFrom: rawIrVersion } : {}),
  };
}

export function parseProjectFileDetailed(raw: string): ParsedProjectFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ProjectFileError("invalid-json", "File is not valid JSON");
  }

  if (!isRecord(parsed) || parsed.format !== PROJECT_FILE_FORMAT) {
    throw new ProjectFileError("wrong-format", "File is not a BotForge project");
  }

  return parseProjectRecord(parsed);
}

export function parseProjectFile(raw: string): BotForgeProjectFile {
  return parseProjectFileDetailed(raw).file;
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
      ir: file.ir,
      tests: {
        scenarios: file.tests.scenarios,
      },
      ...(file.stateMachine ? { stateMachine: file.stateMachine } : {}),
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

export function migrationBackupKey(projectId: string): string {
  return `${MIGRATION_BACKUP_PREFIX}${projectId}`;
}

export function projectJournalStorageKey(projectId: string): string {
  return `${PROJECT_JOURNAL_PREFIX}${projectId}`;
}

export function hasProjectJournal(projectId: string): boolean {
  try {
    const raw = window.localStorage.getItem(projectJournalStorageKey(projectId));
    if (!raw) {
      return false;
    }
    parseProjectFileDetailed(raw);
    return true;
  } catch {
    return false;
  }
}

export function saveProjectDocument(file: BotForgeProjectFile): boolean {
  const payload = serializeProjectFile(file);
  const mainKey = projectDocumentStorageKey(file.id);
  const journalKey = projectJournalStorageKey(file.id);
  try {
    window.localStorage.setItem(journalKey, payload);
  } catch {
    return false;
  }
  try {
    window.localStorage.setItem(mainKey, payload);
  } catch {
    // The journal still holds the newest complete save; the next load recovers it.
    return true;
  }
  try {
    window.localStorage.removeItem(journalKey);
  } catch {
    // A stale valid journal is identical to main and is cleaned on next load.
  }
  return true;
}

export type LoadProjectDocumentResult =
  | { status: "missing" }
  | {
      status: "ok";
      file: BotForgeProjectFile;
      migratedFrom?: number;
      backupKey?: string;
      recoveredFromJournal?: true;
    }
  | { status: "invalid"; code: ProjectFileErrorCode };

function okFromRaw(
  projectId: string,
  raw: string,
  recoveredFromJournal: boolean,
): LoadProjectDocumentResult {
  const parsed = parseProjectFileDetailed(raw);
  if (parsed.migratedFrom !== undefined) {
    const backupKey = migrationBackupKey(projectId);
    try {
      window.localStorage.setItem(backupKey, raw);
    } catch {
      // Keep migrating even if storage is full; the migrated file is in memory.
    }
    return {
      status: "ok",
      file: parsed.file,
      migratedFrom: parsed.migratedFrom,
      backupKey,
      ...(recoveredFromJournal ? { recoveredFromJournal: true as const } : {}),
    };
  }
  return {
    status: "ok",
    file: parsed.file,
    ...(recoveredFromJournal ? { recoveredFromJournal: true as const } : {}),
  };
}

export function loadProjectDocument(projectId: string): LoadProjectDocumentResult {
  const mainKey = projectDocumentStorageKey(projectId);
  const journalKey = projectJournalStorageKey(projectId);
  let raw: string | null = null;
  let journal: string | null = null;

  try {
    journal = window.localStorage.getItem(journalKey);
  } catch {
    journal = null;
  }
  if (journal !== null) {
    try {
      const result = okFromRaw(projectId, journal, true);
      try {
        window.localStorage.setItem(mainKey, journal);
        window.localStorage.removeItem(journalKey);
      } catch {
        // Keep the journal until storage works again.
      }
      return result;
    } catch {
      // Invalid journal: ignore it and fall back to the main document.
      try {
        window.localStorage.removeItem(journalKey);
      } catch {
        // ignore
      }
    }
  }

  try {
    raw = window.localStorage.getItem(mainKey);
  } catch {
    return { status: "missing" };
  }

  if (raw === null) {
    return { status: "missing" };
  }

  try {
    return okFromRaw(projectId, raw, false);
  } catch (error) {
    if (error instanceof ProjectFileError) {
      return { status: "invalid", code: error.code };
    }
    return { status: "invalid", code: "invalid-json" };
  }
}

export function loadMigrationBackup(projectId: string): string | null {
  try {
    return window.localStorage.getItem(migrationBackupKey(projectId));
  } catch {
    return null;
  }
}

export function restoreProjectBackup(projectId: string): boolean {
  const backup = loadMigrationBackup(projectId);
  if (backup === null) {
    return false;
  }
  try {
    window.localStorage.setItem(projectDocumentStorageKey(projectId), backup);
    return true;
  } catch {
    return false;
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
