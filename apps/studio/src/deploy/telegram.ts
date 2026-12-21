export type TelegramFetch = typeof fetch;

export interface BotIdentity {
  id: number;
  username: string;
  name: string;
}

export interface WebhookInfo {
  url: string;
  pendingUpdates: number;
  lastError: string;
}

export type LiveError =
  "token-shape" | "url" | "network" | "http" | "telegram" | "unhealthy" | "empty";

export type LiveResult<T> = { ok: true; value: T } | { ok: false; error: LiveError };

const API_BASE = "https://api.telegram.org";

export function isValidTelegramToken(token: string): boolean {
  const trimmed = token.trim();
  return (
    trimmed.length >= 20 && trimmed.length <= 200 && /^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(trimmed)
  );
}

export function isValidHealthUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.hostname.length > 0 && !parsed.username;
    }
    return parsed.protocol === "http:" && ["127.0.0.1", "localhost"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

function timeoutSignal(timeoutMs: number): AbortSignal | undefined {
  if (typeof AbortController === "undefined") {
    return undefined;
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), timeoutMs);
  return controller.signal;
}

async function readTelegram<T>(
  token: string,
  method: string,
  init: RequestInit,
  fetchImpl: TelegramFetch,
  timeoutMs: number,
): Promise<LiveResult<T>> {
  const trimmed = token.trim();
  if (!isValidTelegramToken(trimmed)) {
    return { ok: false, error: "token-shape" };
  }
  let response: Response;
  try {
    response = await fetchImpl(`${API_BASE}/bot${trimmed}/${method}`, {
      ...init,
      signal: init.signal ?? timeoutSignal(timeoutMs),
    });
  } catch {
    return { ok: false, error: "network" };
  }
  if (!response.ok) {
    return {
      ok: false,
      error: response.status === 401 || response.status === 404 ? "telegram" : "http",
    };
  }
  try {
    const payload = (await response.json()) as {
      ok?: unknown;
      result?: unknown;
      description?: unknown;
    };
    if (payload.ok !== true) {
      return { ok: false, error: "telegram" };
    }
    return { ok: true, value: payload.result as T };
  } catch {
    return { ok: false, error: "http" };
  }
}

export async function checkBotToken(
  token: string,
  fetchImpl: TelegramFetch = fetch,
  timeoutMs = 12_000,
): Promise<LiveResult<BotIdentity>> {
  const result = await readTelegram<{
    id?: unknown;
    username?: unknown;
    first_name?: unknown;
  }>(token, "getMe", { method: "GET" }, fetchImpl, timeoutMs);
  if (!result.ok) {
    return result;
  }
  const raw = result.value;
  if (typeof raw?.id !== "number" || typeof raw?.username !== "string") {
    return { ok: false, error: "telegram" };
  }
  return {
    ok: true,
    value: {
      id: raw.id,
      username: raw.username,
      name: typeof raw.first_name === "string" ? raw.first_name : raw.username,
    },
  };
}

export async function checkWebhook(
  token: string,
  expectedUrl: string,
  fetchImpl: TelegramFetch = fetch,
  timeoutMs = 12_000,
): Promise<LiveResult<{ info: WebhookInfo; matches: boolean }>> {
  const result = await readTelegram<{
    url?: unknown;
    pending_update_count?: unknown;
    last_error_message?: unknown;
  }>(token, "getWebhookInfo", { method: "GET" }, fetchImpl, timeoutMs);
  if (!result.ok) {
    return result;
  }
  const raw = result.value;
  if (typeof raw?.url !== "string") {
    return { ok: false, error: "telegram" };
  }
  const normalize = (value: string) => value.trim().replace(/\/+$/, "");
  const info: WebhookInfo = {
    url: raw.url,
    pendingUpdates:
      typeof raw.pending_update_count === "number" && Number.isFinite(raw.pending_update_count)
        ? raw.pending_update_count
        : 0,
    lastError: typeof raw.last_error_message === "string" ? raw.last_error_message : "",
  };
  const expected = normalize(expectedUrl);
  return {
    ok: true,
    value: { info, matches: expected.length > 0 && normalize(info.url) === expected },
  };
}

export async function registerWebhook(
  token: string,
  url: string,
  secret: string,
  fetchImpl: TelegramFetch = fetch,
  timeoutMs = 12_000,
): Promise<LiveResult<{ registered: boolean }>> {
  const trimmedUrl = url.trim();
  if (!isValidHealthUrl(trimmedUrl) || !trimmedUrl.startsWith("https://")) {
    return { ok: false, error: "url" };
  }
  const body: Record<string, unknown> = { url: trimmedUrl };
  const trimmedSecret = secret.trim();
  if (trimmedSecret.length > 0) {
    body.secret_token = trimmedSecret;
  }
  const result = await readTelegram<unknown>(
    token,
    "setWebhook",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    fetchImpl,
    timeoutMs,
  );
  if (!result.ok) {
    return result;
  }
  return { ok: true, value: { registered: true } };
}

export async function checkHealth(
  url: string,
  fetchImpl: TelegramFetch = fetch,
  timeoutMs = 10_000,
): Promise<LiveResult<{ uptimeSeconds?: number; service?: string }>> {
  const trimmed = url.trim();
  if (!isValidHealthUrl(trimmed)) {
    return { ok: false, error: "url" };
  }
  let response: Response;
  try {
    response = await fetchImpl(`${trimmed.replace(/\/+$/, "")}/health`, {
      method: "GET",
      signal: timeoutSignal(timeoutMs),
    });
  } catch {
    return { ok: false, error: "network" };
  }
  if (!response.ok) {
    return { ok: false, error: "http" };
  }
  try {
    const payload = (await response.json()) as {
      ok?: unknown;
      uptimeSeconds?: unknown;
      service?: unknown;
    };
    if (payload.ok !== true) {
      return { ok: false, error: "unhealthy" };
    }
    return {
      ok: true,
      value: {
        ...(typeof payload.uptimeSeconds === "number"
          ? { uptimeSeconds: payload.uptimeSeconds }
          : {}),
        ...(typeof payload.service === "string" ? { service: payload.service } : {}),
      },
    };
  } catch {
    return { ok: false, error: "unhealthy" };
  }
}
