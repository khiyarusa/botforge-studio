import { IrError, migrateIrObject, readIrVersion } from "./migrate";
import { IR_VERSION, type ProjectIr } from "./types";

export interface IrDiffEntry {
  path: string;
  before?: unknown;
  after?: unknown;
}

export interface IrMigrationPreview {
  fromVersion: number;
  toVersion: number;
  needsMigration: boolean;
  diff: IrDiffEntry[];
  rawBackup: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function describe(value: unknown, path: string, out: IrDiffEntry[]): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => describe(item, `${path}[${index}]`, out));
  } else if (isRecord(value)) {
    for (const key of Object.keys(value).sort()) {
      describe(value[key], path ? `${path}.${key}` : key, out);
    }
  } else {
    out.push({ path, after: value });
  }
}

/**
 * Dry-run diff preview. Returns sorted, stable paths so the migration UI can
 * show exactly what will change before touching the stored project.
 */
export function diffIr(beforeValue: unknown, afterValue: unknown): IrDiffEntry[] {
  const before = new Map<string, unknown>();
  const after = new Map<string, unknown>();
  const b: IrDiffEntry[] = [];
  const a: IrDiffEntry[] = [];
  describe(beforeValue, "", b);
  describe(afterValue, "", a);
  for (const entry of b) before.set(entry.path, entry.after);
  for (const entry of a) after.set(entry.path, entry.after);
  const diff: IrDiffEntry[] = [];
  for (const path of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    if (JSON.stringify(before.get(path)) !== JSON.stringify(after.get(path))) {
      const item: IrDiffEntry = { path };
      if (before.has(path)) item.before = before.get(path);
      if (after.has(path)) item.after = after.get(path);
      diff.push(item);
    }
  }
  return diff;
}

export function previewIrMigration(raw: string): IrMigrationPreview {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new IrError("ir.invalid_json", { message: "File is not valid JSON" });
  }
  const fromVersion = readIrVersion(parsed);
  if (fromVersion === undefined) {
    throw new IrError("ir.invalid_version");
  }
  if (fromVersion > IR_VERSION) {
    throw new IrError("ir.unsupported_version", {
      expected: String(IR_VERSION),
      found: String(fromVersion),
    });
  }
  const migrated = migrateIrObject(parsed);
  return {
    fromVersion,
    toVersion: IR_VERSION,
    needsMigration: fromVersion !== IR_VERSION,
    diff: diffIr(parsed, migrated),
    rawBackup: raw,
  };
}

export const IR_V5_BACKUP_PREFIX = "botforge.ir-v5-backup.";

export interface IrMigrationResult {
  ir: ProjectIr;
  preview: IrMigrationPreview;
  backupKey?: string;
  rollbackRaw: string;
}

export function applyIrMigration(raw: string, projectId: string): IrMigrationResult {
  const preview = previewIrMigration(raw);
  const ir = migrateIrObject(JSON.parse(raw));
  let backupKey: string | undefined;
  if (preview.needsMigration && typeof window !== "undefined") {
    try {
      backupKey = `${IR_V5_BACKUP_PREFIX}${projectId}`;
      window.localStorage.setItem(backupKey, raw);
    } catch {
      backupKey = undefined;
    }
  }
  return { ir, preview, backupKey, rollbackRaw: raw };
}

export function rollbackIrMigration(projectId: string, fallbackRaw?: string): string | null {
  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(`${IR_V5_BACKUP_PREFIX}${projectId}`);
      if (stored !== null) return stored;
    } catch {
      // fall through to in-memory backup
    }
  }
  return fallbackRaw ?? null;
}
