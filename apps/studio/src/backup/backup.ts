import { APP_VERSION } from "../app-info";
import {
  PROJECT_DOCUMENT_PREFIX,
  loadProjectDocument,
  parseProjectFile,
  parseProjectFileDetailed,
  projectDocumentStorageKey,
  projectJournalStorageKey,
  saveProjectDocument,
  serializeProjectFile,
} from "../project-file";
import { loadProjects, saveProjects, sortProjects, type ProjectSummary } from "../projects";

export const BACKUP_FORMAT = "botforge.backup.v1";
export const BACKUP_SCHEDULE_KEY = "botforge.backup-schedule.v1";
export const SCHEDULED_BACKUPS_KEY = "botforge.scheduled-backups.v1";
export const PBKDF2_ITERATIONS = 120_000;

export type BackupErrorCode =
  | "invalid-format"
  | "wrong-passphrase"
  | "passphrase-required"
  | "encryption-unavailable"
  | "invalid-payload"
  | "no-projects"
  | "storage-failed";

export class BackupError extends Error {
  readonly code: BackupErrorCode;
  constructor(code: BackupErrorCode, message?: string) {
    super(message ?? code);
    this.name = "BackupError";
    this.code = code;
  }
}

export interface PlainBackupEnvelope {
  format: typeof BACKUP_FORMAT;
  encrypted: false;
  exportedAt: string;
  appVersion: string;
  payload: unknown;
}

export interface EncryptedBackupEnvelope {
  format: typeof BACKUP_FORMAT;
  encrypted: true;
  exportedAt: string;
  appVersion: string;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

export type BackupEnvelope = PlainBackupEnvelope | EncryptedBackupEnvelope;

export interface ProjectBackupEntry {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  sourceKind: string;
  sourceId: string | null;
  document: string;
}

export interface ProjectBackupPayload {
  projects: ProjectBackupEntry[];
}

export interface BackupSchedule {
  enabled: boolean;
  intervalDays: number;
  lastRunAt: string | null;
}

export interface StoredScheduledBackup {
  createdAt: string;
  encrypted: boolean;
  envelope: BackupEnvelope;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function subtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new BackupError("encryption-unavailable");
  }
  return subtle;
}

async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const subtle = subtleCrypto();
  const material = await subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as unknown as BufferSource,
      iterations,
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptTextEnvelope(
  text: string,
  passphrase: string,
  exportedAt = new Date().toISOString(),
): Promise<EncryptedBackupEnvelope> {
  const trimmed = passphrase.trim();
  if (trimmed.length < 4) {
    throw new BackupError("invalid-payload", "passphrase too short");
  }
  const subtle = subtleCrypto();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(trimmed, salt, PBKDF2_ITERATIONS);
  const ciphertext = await subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    new TextEncoder().encode(text) as unknown as BufferSource,
  );
  return {
    format: BACKUP_FORMAT,
    encrypted: true,
    exportedAt,
    appVersion: APP_VERSION,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

export function isEncryptedBackup(value: unknown): value is EncryptedBackupEnvelope {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    record.format === BACKUP_FORMAT &&
    record.encrypted === true &&
    typeof record.salt === "string" &&
    typeof record.iv === "string" &&
    typeof record.ciphertext === "string" &&
    typeof record.iterations === "number"
  );
}

export async function decryptTextEnvelope(
  envelope: EncryptedBackupEnvelope,
  passphrase: string,
): Promise<string> {
  if (passphrase.trim().length === 0) {
    throw new BackupError("passphrase-required");
  }
  try {
    const key = await deriveKey(
      passphrase.trim(),
      base64ToBytes(envelope.salt),
      Math.min(1_000_000, Math.max(10_000, Math.trunc(envelope.iterations))),
    );
    const subtle = subtleCrypto();
    const plain = await subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(envelope.iv) as unknown as BufferSource },
      key,
      base64ToBytes(envelope.ciphertext) as unknown as BufferSource,
    );
    return new TextDecoder().decode(plain);
  } catch (error) {
    if (error instanceof BackupError) {
      throw error;
    }
    throw new BackupError("wrong-passphrase");
  }
}

export function collectProjectBackup(now = new Date()): ProjectBackupPayload {
  const projects: ProjectBackupEntry[] = [];
  for (const summary of loadProjects()) {
    let document: string | null = null;
    try {
      document = window.localStorage.getItem(projectDocumentStorageKey(summary.id));
    } catch {
      document = null;
    }
    if (!document) {
      const loaded = loadProjectDocument(summary.id);
      if (loaded.status === "ok") {
        document = serializeProjectFile(loaded.file);
      }
    }
    if (!document) {
      continue;
    }
    projects.push({
      id: summary.id,
      name: summary.name,
      createdAt: summary.createdAt,
      updatedAt: summary.updatedAt,
      sourceKind: summary.sourceKind,
      sourceId: summary.sourceId,
      document,
    });
  }
  void now;
  return { projects };
}

export async function createBackupEnvelope(
  payload: unknown = collectProjectBackup(),
  options: { passphrase?: string; now?: Date } = {},
): Promise<BackupEnvelope> {
  const exportedAt = (options.now ?? new Date()).toISOString();
  if (options.passphrase && options.passphrase.trim().length > 0) {
    return await encryptTextEnvelope(JSON.stringify(payload), options.passphrase, exportedAt);
  }
  return {
    format: BACKUP_FORMAT,
    encrypted: false,
    exportedAt,
    appVersion: APP_VERSION,
    payload,
  };
}

function validateProjectPayload(raw: unknown): ProjectBackupPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new BackupError("invalid-payload");
  }
  const projects = (raw as Record<string, unknown>).projects;
  if (!Array.isArray(projects)) {
    throw new BackupError("invalid-payload");
  }
  const entries: ProjectBackupEntry[] = [];
  for (const item of projects) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof (item as Record<string, unknown>).id !== "string" ||
      typeof (item as Record<string, unknown>).document !== "string"
    ) {
      throw new BackupError("invalid-payload");
    }
    const record = item as Record<string, unknown>;
    entries.push({
      id: record.id as string,
      name: typeof record.name === "string" ? record.name : String(record.id),
      createdAt:
        typeof record.createdAt === "string" ? record.createdAt : new Date(0).toISOString(),
      updatedAt:
        typeof record.updatedAt === "string" ? record.updatedAt : new Date(0).toISOString(),
      sourceKind: typeof record.sourceKind === "string" ? record.sourceKind : "blank",
      sourceId: typeof record.sourceId === "string" ? record.sourceId : null,
      document: record.document as string,
    });
  }
  return { projects: entries };
}

export async function parseBackupText(
  raw: string,
  passphrase = "",
): Promise<{ envelope: BackupEnvelope; payload: unknown }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BackupError("invalid-format");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new BackupError("invalid-format");
  }
  const record = parsed as Record<string, unknown>;
  if (record.format !== BACKUP_FORMAT) {
    throw new BackupError("invalid-format");
  }
  if (record.encrypted === true) {
    if (!isEncryptedBackup(record)) {
      throw new BackupError("invalid-format");
    }
    if (passphrase.trim().length === 0) {
      throw new BackupError("passphrase-required");
    }
    const plain = await decryptTextEnvelope(record, passphrase);
    let payload: unknown;
    try {
      payload = JSON.parse(plain);
    } catch {
      throw new BackupError("invalid-payload");
    }
    return { envelope: record, payload };
  }
  if (!("payload" in record)) {
    throw new BackupError("invalid-format");
  }
  return { envelope: record as unknown as PlainBackupEnvelope, payload: record.payload };
}

export interface RestoreResult {
  restored: number;
  names: string[];
}

function removeDocumentKeys(projectId: string) {
  try {
    window.localStorage.removeItem(projectDocumentStorageKey(projectId));
    window.localStorage.removeItem(projectJournalStorageKey(projectId));
  } catch {
    // best effort cleanup during replace restore
  }
}

export function restoreProjectBackupPayload(
  rawPayload: unknown,
  mode: "merge" | "replace" = "merge",
): RestoreResult {
  const payload = validateProjectPayload(rawPayload);
  const parsed = payload.projects.map((entry) => {
    try {
      return { entry, file: parseProjectFileDetailed(entry.document).file };
    } catch {
      throw new BackupError("invalid-payload");
    }
  });
  const existing = loadProjects();
  if (mode === "replace") {
    for (const project of existing) {
      if (!parsed.some((item) => item.file.id === project.id)) {
        removeDocumentKeys(project.id);
      }
    }
  }
  const summaries: ProjectSummary[] = [];
  for (const item of parsed) {
    if (!saveProjectDocument(item.file)) {
      throw new BackupError("storage-failed");
    }
    summaries.push({
      id: item.file.id,
      name: item.file.name,
      sourceKind: item.file.sourceKind,
      sourceId: item.file.sourceId,
      createdAt: item.file.createdAt,
      updatedAt: item.file.updatedAt,
    });
  }
  const next =
    mode === "replace"
      ? sortProjects(summaries)
      : sortProjects([
          ...summaries,
          ...existing.filter((project) => !summaries.some((item) => item.id === project.id)),
        ]);
  saveProjects(next);
  return { restored: summaries.length, names: summaries.map((item) => item.name) };
}

export function normalizeBackupSchedule(raw: unknown): BackupSchedule {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { enabled: false, intervalDays: 1, lastRunAt: null };
  }
  const record = raw as Record<string, unknown>;
  const interval = Number(record.intervalDays);
  return {
    enabled: record.enabled === true,
    intervalDays:
      Number.isFinite(interval) && interval >= 1 ? Math.min(30, Math.trunc(interval)) : 1,
    lastRunAt: typeof record.lastRunAt === "string" ? record.lastRunAt : null,
  };
}

export function loadBackupSchedule(): BackupSchedule {
  try {
    const raw = window.localStorage.getItem(BACKUP_SCHEDULE_KEY);
    return raw ? normalizeBackupSchedule(JSON.parse(raw)) : normalizeBackupSchedule(null);
  } catch {
    return normalizeBackupSchedule(null);
  }
}

export function saveBackupSchedule(schedule: BackupSchedule): void {
  try {
    window.localStorage.setItem(BACKUP_SCHEDULE_KEY, JSON.stringify(schedule));
  } catch {
    // schedule persistence is best effort
  }
}

export function isBackupDue(schedule: BackupSchedule, now = Date.now()): boolean {
  if (!schedule.enabled) {
    return false;
  }
  if (!schedule.lastRunAt) {
    return true;
  }
  const last = Date.parse(schedule.lastRunAt);
  if (!Number.isFinite(last)) {
    return true;
  }
  return now - last >= schedule.intervalDays * 86_400_000;
}

export function loadScheduledBackups(): StoredScheduledBackup[] {
  try {
    const raw = window.localStorage.getItem(SCHEDULED_BACKUPS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as StoredScheduledBackup[]) : [];
  } catch {
    return [];
  }
}

export async function runScheduledBackup(
  options: {
    passphrase?: string;
    now?: Date;
  } = {},
): Promise<{ stored: boolean; encrypted: boolean; projects: number; createdAt: string }> {
  const now = options.now ?? new Date();
  const payload = collectProjectBackup(now);
  const envelope = await createBackupEnvelope(payload, {
    ...(options.passphrase ? { passphrase: options.passphrase } : {}),
    now,
  });
  const existing = loadScheduledBackups();
  const entry: StoredScheduledBackup = {
    createdAt: now.toISOString(),
    encrypted: envelope.encrypted,
    envelope,
  };
  const next = [entry, ...existing].slice(0, 3);
  try {
    window.localStorage.setItem(SCHEDULED_BACKUPS_KEY, JSON.stringify(next));
  } catch {
    return {
      stored: false,
      encrypted: envelope.encrypted,
      projects: payload.projects.length,
      createdAt: entry.createdAt,
    };
  }
  const schedule = loadBackupSchedule();
  saveBackupSchedule({ ...schedule, lastRunAt: entry.createdAt });
  return {
    stored: true,
    encrypted: envelope.encrypted,
    projects: payload.projects.length,
    createdAt: entry.createdAt,
  };
}

export async function restoreScheduledBackup(
  entry: StoredScheduledBackup,
  passphrase = "",
  mode: "merge" | "replace" = "merge",
): Promise<RestoreResult> {
  let payload: unknown;
  if (entry.envelope.encrypted) {
    if (!isEncryptedBackup(entry.envelope)) {
      throw new BackupError("invalid-format");
    }
    const plain = await decryptTextEnvelope(entry.envelope, passphrase);
    try {
      payload = JSON.parse(plain);
    } catch {
      throw new BackupError("invalid-payload");
    }
  } else {
    payload = (entry.envelope as PlainBackupEnvelope).payload;
  }
  return restoreProjectBackupPayload(payload, mode);
}

export async function runRestoreDrill(passphrase: string): Promise<{
  ok: boolean;
  projects: number;
  encrypted: boolean;
}> {
  const payload = collectProjectBackup();
  if (payload.projects.length === 0) {
    throw new BackupError("no-projects");
  }
  const envelope = await createBackupEnvelope(payload, { passphrase });
  const parsed = await parseBackupText(JSON.stringify(envelope), passphrase);
  const validated = validateProjectPayload(parsed.payload);
  let migratedCorrectly = 0;
  for (const item of validated.projects) {
    const file = parseProjectFile(item.document);
    if (file.id === item.id) {
      migratedCorrectly += 1;
    }
  }
  return {
    ok: migratedCorrectly === validated.projects.length,
    projects: validated.projects.length,
    encrypted: envelope.encrypted,
  };
}

export function listStoredProjectDocumentKeys(): string[] {
  const keys: string[] = [];
  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(PROJECT_DOCUMENT_PREFIX)) {
        keys.push(key);
      }
    }
  } catch {
    return keys;
  }
  return keys;
}
