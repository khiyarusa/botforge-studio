import { describe, expect, it } from "vitest";

import { formatDate, formatNumber } from "./format";
import { defaultSettings, normalizeSettings } from "./settings";
import { sortProjects, upsertProject, type ProjectSummary } from "./projects";

describe("format helpers", () => {
  it("honours the Persian numerals toggle", () => {
    expect(formatNumber(12, "en", false)).toBe("12");
    expect(formatNumber(12, "fa", true)).toBe("۱۲");
    expect(formatNumber(12, "fa", false)).toBe("12");
  });

  it("formats Persian dates with the Jalali calendar and Persian digits", () => {
    const persian = formatDate("2026-12-20T10:00:00Z", "fa", true);
    const persianLatin = formatDate("2026-12-20T10:00:00Z", "fa", false);

    expect(persian).toContain("۱۴۰۵");
    expect(persianLatin).toContain("1405");
    expect(formatDate("not-a-date", "en", false)).toBe("not-a-date");
  });

  it("supports explicit Jalali and Gregorian calendars across locales", () => {
    const iso = "2026-03-21T12:00:00Z";
    expect(formatDate(iso, "en", false, "jalali")).toContain("1405");
    expect(formatDate(iso, "en", false, "gregorian")).toContain("2026");
    expect(formatDate(iso, "fa", false, "gregorian")).toContain("2026");
    expect(formatDate(iso, "fa", false, "auto")).toContain("1405");
    expect(formatDate(iso, "ar", false, "auto")).toContain("2026");
    expect(formatDate(iso, "ar", true, "gregorian")).toContain("٢٠٢٦");
  });
});

describe("settings normalization", () => {
  it("falls back to defaults for missing or invalid values", () => {
    expect(normalizeSettings(null)).toEqual(defaultSettings);
    expect(
      normalizeSettings({
        locale: "zz",
        theme: "neon",
        textSize: "huge",
        highContrast: "yes",
        reduceMotion: true,
        font: "comic-sans",
      }),
    ).toEqual({
      ...defaultSettings,
      reduceMotion: true,
      motion: "reduced",
    });
    expect(normalizeSettings({ motion: "off" })).toMatchObject({
      motion: "off",
      reduceMotion: true,
    });
    expect(normalizeSettings({ motion: "neon" }).motion).toBe("on");
    // Legacy callers that spread defaults and set only reduceMotion:true keep
    // reduced motion even though defaultSettings.motion is "on".
    expect(normalizeSettings({ motion: "on", reduceMotion: true }).motion).toBe("reduced");
    expect(normalizeSettings({ motion: "off", reduceMotion: true }).motion).toBe("off");
  });
});

describe("project storage helpers", () => {
  const base: ProjectSummary = {
    id: "p1",
    name: "First bot",
    sourceKind: "blank",
    sourceId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  it("sorts projects by last update and deduplicates by id", () => {
    const newer = {
      ...base,
      id: "p2",
      name: "Second bot",
      updatedAt: "2026-01-02T00:00:00.000Z",
    };
    const updated = { ...base, name: "Renamed", updatedAt: "2026-01-03T00:00:00.000Z" };

    expect(sortProjects([base, newer]).map((project) => project.id)).toEqual(["p2", "p1"]);
    expect(upsertProject([base, newer], updated).map((project) => project.name)).toEqual([
      "Renamed",
      "Second bot",
    ]);
  });
});

describe("stage 27 settings additions", () => {
  it("accepts community locales, calendars and the color-safe block palette", () => {
    expect(normalizeSettings({ locale: "ar" }).locale).toBe("ar");
    expect(normalizeSettings({ locale: "fr" }).locale).toBe("fr");
    expect(normalizeSettings({ locale: "pt" }).locale).toBe("pt");
    expect(normalizeSettings({ locale: "es" }).locale).toBe("es");
    expect(normalizeSettings({ locale: "de" }).locale).toBe("de");
    expect(normalizeSettings({ locale: "tr" }).locale).toBe("tr");
    expect(normalizeSettings({ calendar: "jalali" }).calendar).toBe("jalali");
    expect(normalizeSettings({ calendar: "gregorian" }).calendar).toBe("gregorian");
    expect(normalizeSettings({ calendar: "bad" }).calendar).toBe("auto");
    expect(normalizeSettings({ blockPalette: "colorblind" }).blockPalette).toBe("colorblind");
    expect(normalizeSettings({ blockPalette: "neon" }).blockPalette).toBe("default");
    expect(normalizeSettings({ updateChannel: "beta" }).updateChannel).toBe("beta");
    expect(normalizeSettings({ updateChannel: "nightly" }).updateChannel).toBe("stable");
  });
});
