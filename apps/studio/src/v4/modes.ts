import type { AppSettings } from "../settings";

export type StudioMode = "beginner" | "creator" | "pro";

export const STUDIO_MODES: readonly StudioMode[] = ["beginner", "creator", "pro"];

export const BEGINNER_CATEGORIES = ["events", "messages", "logic", "variables-lists"] as const;

export function normalizeMode(value: unknown): StudioMode {
  return value === "creator" || value === "pro" ? value : "beginner";
}

export function categoriesForMode(mode: StudioMode): readonly string[] | null {
  return mode === "beginner" ? BEGINNER_CATEGORIES : null;
}

export function beginnerPaletteHint(settings: Pick<AppSettings, "mode">): StudioMode {
  return normalizeMode(settings.mode);
}

export function showAdvancedToolbar(mode: StudioMode): boolean {
  return mode !== "beginner";
}
