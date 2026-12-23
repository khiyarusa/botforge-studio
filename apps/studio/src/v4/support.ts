export interface SupportLogEntry {
  at: string;
  code: string;
  detail: string;
}

export const SUPPORT_LOGS_KEY = "botforge.support-logs.v1";
const MAX_LOGS = 100;

export function redactSecrets(text: string): string {
  return text
    .replace(/\b\d{6,}:[A-Za-z0-9_-]{20,}\b/g, "[redacted-token]")
    .replace(/\b(?:sk|pk|ghp|gho|xoxb)-[A-Za-z0-9_-]{12,}\b/g, "[redacted-key]")
    .replace(/\b(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{12,}\b/g, "[redacted-key]")
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, "[redacted-key]")
    .replace(/(BOT_TOKEN\s*=\s*)\S+/gi, "$1[redacted]");
}

export function loadSupportLogs(): SupportLogEntry[] {
  try {
    const raw =
      typeof window !== "undefined" ? window.localStorage.getItem(SUPPORT_LOGS_KEY) : null;
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SupportLogEntry =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as SupportLogEntry).at === "string" &&
        typeof (item as SupportLogEntry).code === "string" &&
        typeof (item as SupportLogEntry).detail === "string",
    );
  } catch {
    return [];
  }
}

export function appendSupportLog(entry: Omit<SupportLogEntry, "at">): SupportLogEntry[] {
  const next: SupportLogEntry[] = [
    ...loadSupportLogs(),
    {
      at: new Date().toISOString(),
      code: entry.code,
      detail: redactSecrets(entry.detail).slice(0, 500),
    },
  ].slice(-MAX_LOGS);
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SUPPORT_LOGS_KEY, JSON.stringify(next));
    }
  } catch {
    // Storage may be full; keep the in-memory list for this call.
  }
  return next;
}

export function clearSupportLogs(): void {
  try {
    if (typeof window !== "undefined") window.localStorage.removeItem(SUPPORT_LOGS_KEY);
  } catch {
    // ignore storage errors
  }
}

export function buildSupportSummary(input: {
  appVersion: string;
  locale: string;
  mode: string;
  userReport: string;
  logs?: readonly SupportLogEntry[];
}): string {
  const lines = [
    `BotForge Studio ${input.appVersion}`,
    `locale=${input.locale} mode=${input.mode}`,
    `user=${redactSecrets(input.userReport)}`,
  ];
  if (input.logs && input.logs.length > 0) {
    lines.push("recent logs:");
    for (const entry of input.logs.slice(-10)) {
      lines.push(`- ${entry.at} ${entry.code}: ${redactSecrets(entry.detail)}`);
    }
  }
  return lines.join("\n");
}

export function showLogsForMode(mode: string): boolean {
  return mode === "pro";
}
