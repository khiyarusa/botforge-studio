import { APP_NAME, APP_STAGE, APP_VERSION } from "../app-info";
import { scrubSecrets } from "../quality/bug-report";
import { loadSettings } from "../settings";

export const CRASH_REPORTS_STORAGE_KEY = "botforge.crash-reports.v1";
const MAX_CRASH_REPORTS = 20;

export interface AnonymousCrashReport {
  id: string;
  at: string;
  appVersion: string;
  stage: number;
  code: string;
  context: string;
  errorName: string;
  stackHash: string;
  sanitizedMessage: string;
  locale: string;
  platform: string;
}

function fnv1a(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `crash-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Builds an anonymous crash record. Project content, block fields, file paths,
 * chat data and secrets are never included: only a stable error name,
 * secret-scrubbed short message and a hash of the stack are kept.
 */
export function buildAnonymousCrashReport(
  error: unknown,
  code = "render-crash",
  context = "app",
): AnonymousCrashReport {
  const errorName = error instanceof Error ? error.name.slice(0, 60) : "UnknownError";
  const rawMessage = error instanceof Error ? error.message : String(error ?? "");
  const rawStack = error instanceof Error ? (error.stack ?? "") : "";
  const settings = loadSettings();
  return {
    id: makeId(),
    at: new Date().toISOString(),
    appVersion: APP_VERSION,
    stage: APP_STAGE,
    code,
    context,
    errorName,
    stackHash: fnv1a(rawStack),
    sanitizedMessage: scrubSecrets(rawMessage).replace(/\s+/g, " ").slice(0, 160),
    locale: settings.locale,
    platform: typeof navigator !== "undefined" ? navigator.platform.slice(0, 80) : "unknown",
  };
}

export function loadCrashReports(): AnonymousCrashReport[] {
  try {
    const raw = window.localStorage.getItem(CRASH_REPORTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        (item): item is AnonymousCrashReport =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as AnonymousCrashReport).id === "string" &&
          typeof (item as AnonymousCrashReport).code === "string" &&
          typeof (item as AnonymousCrashReport).at === "string",
      )
      .slice(-MAX_CRASH_REPORTS);
  } catch {
    return [];
  }
}

export function recordAnonymousCrash(
  error: unknown,
  code = "render-crash",
  context = "app",
): AnonymousCrashReport | null {
  const settings = loadSettings();
  if (!settings.crashReportsOptIn) {
    return null;
  }
  const report = buildAnonymousCrashReport(error, code, context);
  try {
    const existing = loadCrashReports();
    existing.push(report);
    window.localStorage.setItem(
      CRASH_REPORTS_STORAGE_KEY,
      JSON.stringify(existing.slice(-MAX_CRASH_REPORTS)),
    );
  } catch {
    // Crash reporting must never make the crash worse.
  }
  return report;
}

export function clearCrashReports(): void {
  try {
    window.localStorage.removeItem(CRASH_REPORTS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function buildBugBundle(reportText: string, now = new Date()): string {
  return `${JSON.stringify(
    {
      format: "botforge.bug-bundle.v1",
      app: APP_NAME,
      version: APP_VERSION,
      stage: APP_STAGE,
      generatedAt: now.toISOString(),
      bugReport: scrubSecrets(reportText),
      crashReports: loadCrashReports().map((report) => ({
        ...report,
        sanitizedMessage: scrubSecrets(report.sanitizedMessage),
      })),
    },
    null,
    2,
  )}\n`;
}

export function downloadBugBundle(reportText: string, now = new Date()): boolean {
  try {
    if (
      typeof document === "undefined" ||
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      return false;
    }
    const bundle = buildBugBundle(reportText, now);
    const blob = new Blob([bundle], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "botforge-bug-bundle.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return true;
  } catch {
    return false;
  }
}
