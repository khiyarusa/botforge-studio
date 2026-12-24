import type { Locale } from "./i18n";
import type { CalendarMode } from "./format";
import { normalizeMotionSetting, type MotionSetting } from "./v6/motion";

export type BlockPalette = "default" | "colorblind";
export type UpdateChannel = "stable" | "beta";

import type { StudioMode } from "./v4/modes";

export type Theme = "light" | "dark";
export type TextSize = "normal" | "large" | "xlarge";
export type FontChoice =
  "auto" | "inter" | "vazirmatn" | "ibm-plex" | "noto-naskh" | "jetbrains-mono";

export interface AppSettings {
  locale: Locale;
  mode: StudioMode;
  theme: Theme;
  textSize: TextSize;
  highContrast: boolean;
  /** on = full motion, reduced = no travel/spring, off = no animations at all. */
  motion: MotionSetting;
  /** Legacy boolean kept in sync for callers and old saved settings. */
  reduceMotion: boolean;
  persianNumerals: boolean;
  calendar: CalendarMode;
  blockPalette: BlockPalette;
  updateChannel: UpdateChannel;
  font: FontChoice;
  showEditorTools: boolean;
  gentleSounds: boolean;
  pluginTheme: string;
  crashReportsOptIn: boolean;
}

export const SETTINGS_STORAGE_KEY = "botforge.settings.v1";

export const defaultSettings: AppSettings = {
  locale: "en",
  mode: "beginner",
  theme: "light",
  textSize: "normal",
  highContrast: false,
  motion: "on",
  reduceMotion: false,
  persianNumerals: false,
  calendar: "auto",
  blockPalette: "default",
  updateChannel: "stable",
  font: "auto",
  showEditorTools: false,
  gentleSounds: false,
  pluginTheme: "",
  crashReportsOptIn: false,
};

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== "object") {
    return { ...defaultSettings };
  }

  const record = raw as Record<string, unknown>;

  const mode = record.mode === "creator" || record.mode === "pro" ? record.mode : "beginner";
  const legacyReduceMotion = record.reduceMotion === true;
  const motion =
    legacyReduceMotion && (record.motion === undefined || record.motion === "on")
      ? "reduced"
      : normalizeMotionSetting(record.motion, record.reduceMotion);
  return {
    locale: pick(
      record.locale,
      ["en", "fa", "es", "de", "tr", "ar", "fr", "pt"] as const,
      defaultSettings.locale,
    ),
    mode,
    theme: pick(record.theme, ["light", "dark"] as const, defaultSettings.theme),
    textSize: pick(
      record.textSize,
      ["normal", "large", "xlarge"] as const,
      defaultSettings.textSize,
    ),
    highContrast: pickBoolean(record.highContrast, defaultSettings.highContrast),
    motion,
    reduceMotion: motion !== "on",
    persianNumerals: pickBoolean(record.persianNumerals, defaultSettings.persianNumerals),
    calendar: pick(
      record.calendar,
      ["auto", "jalali", "gregorian"] as const,
      defaultSettings.calendar,
    ),
    blockPalette: pick(
      record.blockPalette,
      ["default", "colorblind"] as const,
      defaultSettings.blockPalette,
    ),
    updateChannel: pick(
      record.updateChannel,
      ["stable", "beta"] as const,
      defaultSettings.updateChannel,
    ),
    font: pick(
      record.font,
      ["auto", "inter", "vazirmatn", "ibm-plex", "noto-naskh", "jetbrains-mono"] as const,
      defaultSettings.font,
    ),
    showEditorTools: pickBoolean(record.showEditorTools, defaultSettings.showEditorTools),
    gentleSounds: pickBoolean(record.gentleSounds, defaultSettings.gentleSounds),
    pluginTheme:
      typeof record.pluginTheme === "string" && record.pluginTheme.length <= 80
        ? record.pluginTheme
        : defaultSettings.pluginTheme,
    crashReportsOptIn: pickBoolean(record.crashReportsOptIn, defaultSettings.crashReportsOptIn),
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw ? normalizeSettings(JSON.parse(raw)) : { ...defaultSettings };
  } catch {
    return { ...defaultSettings };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    return;
  }
}
