import type { ExportFile, ExportLanguage } from "../export/api";
import type { DatabaseTable, ProjectIr } from "../ir/types";
import { applySchemaChange } from "../database/model";

export interface DeployBackup {
  id: string;
  projectId: string;
  language: ExportLanguage;
  createdAt: string;
  files: ExportFile[];
  ir: ProjectIr;
}

export interface DeployBackupStore {
  current: DeployBackup | null;
  previous: DeployBackup | null;
}

export function deployBackupKey(projectId: string): string {
  return `botforge.v5.deploy-backup.${projectId}`;
}

export function loadDeployBackups(projectId: string): DeployBackupStore {
  try {
    if (typeof window === "undefined") return { current: null, previous: null };
    const raw = window.localStorage.getItem(deployBackupKey(projectId));
    if (!raw) return { current: null, previous: null };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return { current: null, previous: null };
    const record = parsed as Partial<DeployBackupStore>;
    return {
      current: record.current && typeof record.current === "object" ? record.current : null,
      previous: record.previous && typeof record.previous === "object" ? record.previous : null,
    };
  } catch {
    return { current: null, previous: null };
  }
}

export function backupBeforeDeploy(
  projectId: string,
  language: ExportLanguage,
  files: readonly ExportFile[],
  ir: ProjectIr,
  now = new Date().toISOString(),
): { store: DeployBackupStore; backup: DeployBackup } {
  const previousStore = loadDeployBackups(projectId);
  const backup: DeployBackup = {
    id: `deploy-${Date.parse(now) || 0}`,
    projectId,
    language,
    createdAt: now,
    files: files.map((file) => ({ ...file })),
    ir: JSON.parse(JSON.stringify(ir)) as ProjectIr,
  };
  const store: DeployBackupStore = {
    current: backup,
    previous: previousStore.current ?? previousStore.previous,
  };
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(deployBackupKey(projectId), JSON.stringify(store));
    }
  } catch {
    // Backup stays in memory for this session if storage is full.
  }
  return { store, backup };
}

export function rollbackToPreviousDeploy(projectId: string): DeployBackup | null {
  const store = loadDeployBackups(projectId);
  if (!store.previous) return null;
  const next = { current: store.previous, previous: null };
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(deployBackupKey(projectId), JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
  return store.previous;
}

export function dryRunMigrationPreview(
  ir: ProjectIr,
  nextIr: ProjectIr,
): {
  safe: boolean;
  changed: boolean;
  sampleRowsKept: boolean;
  warnings: Array<{ en: string; fa: string }>;
} {
  const before = ir.database;
  const after = nextIr.database;
  if (!before || !after)
    return {
      safe: true,
      changed: JSON.stringify(before) !== JSON.stringify(after),
      sampleRowsKept: true,
      warnings: [],
    };
  const beforeTables = new Set(before.tables.map((table) => table.name));
  const dropped = [...beforeTables].filter(
    (name) => !after.tables.some((table) => table.name === name),
  );
  const sampleRowsKept = dropped.every((name) => !(before.sampleData[name] ?? []).length);
  const warnings = dropped.map((name) => ({
    en: `Table ${name} will be removed. Its sample rows are checked before deploy.`,
    fa: `جدول ${name} حذف می‌شود. ردیف‌های نمونه‌اش قبل از استقرار بررسی می‌شوند.`,
  }));
  return {
    safe: dropped.length === 0 || sampleRowsKept,
    changed:
      dropped.length > 0 ||
      JSON.stringify(before.tables) !== JSON.stringify(after.tables) ||
      JSON.stringify(before.relations) !== JSON.stringify(after.relations),
    sampleRowsKept,
    warnings,
  };
}

export function previewSchemaUpgrade(
  ir: ProjectIr,
  tables: DatabaseTable[],
  description: string,
): ProjectIr {
  if (!ir.database) return ir;
  const changed = applySchemaChange(ir.database, { tables }, description);
  return { ...ir, database: changed.database };
}
