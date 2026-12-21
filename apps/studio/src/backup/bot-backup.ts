import { BackupError, decryptTextEnvelope, encryptTextEnvelope, isEncryptedBackup } from "./backup";

export interface BotBackupSummary {
  project: string;
  variables: Record<string, number>;
  tables: Record<string, string>;
  database: unknown;
  users: unknown[];
}

export function parseBotBackupText(raw: string): BotBackupSummary {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2_000_000) {
    throw new BackupError("invalid-payload");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BackupError("invalid-payload");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new BackupError("invalid-payload");
  }
  const record = parsed as Record<string, unknown>;
  const variables: Record<string, number> = {};
  if (
    record.variables &&
    typeof record.variables === "object" &&
    !Array.isArray(record.variables)
  ) {
    for (const [key, value] of Object.entries(record.variables as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        variables[key] = value;
      }
    }
  }
  const tables: Record<string, string> = {};
  if (record.tables && typeof record.tables === "object" && !Array.isArray(record.tables)) {
    for (const [key, value] of Object.entries(record.tables as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        tables[key] = String(value);
      }
    }
  }
  if (Object.keys(variables).length === 0 && Object.keys(tables).length === 0 && !record.project) {
    throw new BackupError("invalid-payload");
  }
  return {
    project: typeof record.project === "string" ? record.project : "",
    variables,
    tables,
    database: record.database ?? null,
    users: Array.isArray(record.users) ? record.users : [],
  };
}

function endpoint(baseUrl: string, path: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new BackupError("invalid-payload", "invalid-admin-url");
  }
  return `${trimmed}${path}`;
}

export async function downloadBotBackup(
  baseUrl: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  if (token.trim().length === 0) {
    throw new BackupError("passphrase-required", "missing-admin-token");
  }
  let response: Response;
  try {
    response = await fetchImpl(endpoint(baseUrl, "/admin/api/backup"), {
      headers: { Authorization: `Bearer ${token.trim()}` },
    });
  } catch {
    throw new BackupError("storage-failed", "network");
  }
  if (!response.ok) {
    throw new BackupError("storage-failed", `http-${response.status}`);
  }
  const text = await response.text();
  parseBotBackupText(text);
  return text;
}

export async function restoreBotBackup(
  baseUrl: string,
  token: string,
  raw: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (token.trim().length === 0) {
    throw new BackupError("passphrase-required", "missing-admin-token");
  }
  parseBotBackupText(raw);
  let response: Response;
  try {
    response = await fetchImpl(endpoint(baseUrl, "/admin/api/restore"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        "Content-Type": "application/json",
      },
      body: raw,
    });
  } catch {
    throw new BackupError("storage-failed", "network");
  }
  if (!response.ok) {
    throw new BackupError("invalid-payload", `http-${response.status}`);
  }
  return true;
}

export async function encryptBotBackup(raw: string, passphrase: string): Promise<string> {
  parseBotBackupText(raw);
  const envelope = await encryptTextEnvelope(raw, passphrase);
  return JSON.stringify(envelope);
}

export async function decryptBotBackup(raw: string, passphrase: string): Promise<string> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return raw;
  }
  if (!isEncryptedBackup(parsed)) {
    return raw;
  }
  const plain = await decryptTextEnvelope(parsed, passphrase);
  parseBotBackupText(plain);
  return plain;
}
