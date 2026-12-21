import type { ProjectMiniApp } from "../ir/types";

export function defaultMiniApp(): ProjectMiniApp {
  return {
    id: "mini-game",
    enabled: true,
    title: "Coin dash",
    heading: "Tap the coins before time runs out!",
    accentColor: "#5b3fd6",
    durationSeconds: 15,
    pointsPerTap: 1,
    openButton: "Open mini app",
    submitLabel: "Send my score",
    leaderboardSize: 5,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback: string, maxLen: number): string {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim().slice(0, maxLen)
    : fallback;
}

function numberInRange(value: unknown, fallback: number, min: number, max: number): number {
  const parsed =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function normalizeMiniApp(raw: unknown): ProjectMiniApp | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const defaults = defaultMiniApp();
  const color =
    typeof raw.accentColor === "string" &&
    /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw.accentColor.trim())
      ? raw.accentColor.trim()
      : defaults.accentColor;
  return {
    id:
      typeof raw.id === "string" && /^[a-z0-9][a-z0-9_-]{1,40}$/i.test(raw.id.trim())
        ? raw.id.trim()
        : defaults.id,
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : defaults.enabled,
    title: text(raw.title, defaults.title, 120),
    heading: text(raw.heading, defaults.heading, 200),
    accentColor: color,
    durationSeconds: numberInRange(raw.durationSeconds, defaults.durationSeconds, 5, 120),
    pointsPerTap: numberInRange(raw.pointsPerTap, defaults.pointsPerTap, 1, 100),
    openButton: text(raw.openButton, defaults.openButton, 40),
    submitLabel: text(raw.submitLabel, defaults.submitLabel, 40),
    leaderboardSize: numberInRange(raw.leaderboardSize, defaults.leaderboardSize, 1, 20),
  };
}

export type MiniAppIssue =
  | "title"
  | "heading"
  | "accentColor"
  | "durationSeconds"
  | "pointsPerTap"
  | "openButton"
  | "submitLabel"
  | "leaderboardSize";

export function isValidMiniAppColor(value: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function isValidMiniAppUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^https:\/\/[^\s]{1,2040}$/i.test(trimmed);
}

export function validateMiniApp(miniApp: ProjectMiniApp): MiniAppIssue[] {
  const issues: MiniAppIssue[] = [];
  if (miniApp.title.trim().length === 0 || Array.from(miniApp.title.trim()).length > 120) {
    issues.push("title");
  }
  if (miniApp.heading.trim().length === 0 || Array.from(miniApp.heading.trim()).length > 200) {
    issues.push("heading");
  }
  if (!isValidMiniAppColor(miniApp.accentColor)) {
    issues.push("accentColor");
  }
  if (
    !Number.isInteger(miniApp.durationSeconds) ||
    miniApp.durationSeconds < 5 ||
    miniApp.durationSeconds > 120
  ) {
    issues.push("durationSeconds");
  }
  if (
    !Number.isInteger(miniApp.pointsPerTap) ||
    miniApp.pointsPerTap < 1 ||
    miniApp.pointsPerTap > 100
  ) {
    issues.push("pointsPerTap");
  }
  if (miniApp.openButton.trim().length === 0 || Array.from(miniApp.openButton.trim()).length > 40) {
    issues.push("openButton");
  }
  if (
    miniApp.submitLabel.trim().length === 0 ||
    Array.from(miniApp.submitLabel.trim()).length > 40
  ) {
    issues.push("submitLabel");
  }
  if (
    !Number.isInteger(miniApp.leaderboardSize) ||
    miniApp.leaderboardSize < 1 ||
    miniApp.leaderboardSize > 20
  ) {
    issues.push("leaderboardSize");
  }
  return issues;
}

/**
 * Validates the untrusted payload delivered by Telegram's web_app_data service
 * message. Returns 0 for malformed, oversized, wrong-schema or out-of-range
 * data so callers never trust a client-supplied score.
 */
export function parseMiniAppScore(raw: unknown): number {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) {
    return 0;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return 0;
    }
    if (parsed.v !== 1 || parsed.game !== "tap") {
      return 0;
    }
    const score = parsed.score;
    const duration = parsed.duration;
    if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 100000) {
      return 0;
    }
    if (
      typeof duration !== "number" ||
      !Number.isInteger(duration) ||
      duration < 5 ||
      duration > 120
    ) {
      return 0;
    }
    return score;
  } catch {
    return 0;
  }
}
