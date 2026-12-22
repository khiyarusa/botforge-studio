import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import en from "./locales/en.json";
import es from "./locales/community/es.json";
import de from "./locales/community/de.json";
import tr from "./locales/community/tr.json";
import ar from "./locales/community/ar.json";
import fr from "./locales/community/fr.json";
import pt from "./locales/community/pt.json";
import {
  I18nProvider,
  LOCALE_NAMES,
  SUPPORTED_LOCALES,
  isRtlLocale,
  messagesFor,
  useI18n,
  type Locale,
} from "./i18n";
import { formatDate, formatNumber } from "./format";

function collectKeys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object") return [];
  const keys: string[] = [];
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object") {
      keys.push(...collectKeys(child, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

function lookup(value: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (current && typeof current === "object") {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, value);
}

describe("stage 27 community locales and mixed direction", () => {
  it("ships four community languages with valid keys and English fallback", () => {
    expect(SUPPORTED_LOCALES).toEqual(["en", "fa", "es", "de", "tr", "ar", "fr", "pt"]);
    expect(Object.keys(LOCALE_NAMES)).toHaveLength(8);
    const enKeys = new Set(collectKeys(en));
    for (const [code, dictionary] of [
      ["es", es],
      ["de", de],
      ["tr", tr],
      ["ar", ar],
      ["fr", fr],
      ["pt", pt],
    ] as const) {
      const keys = collectKeys(dictionary);
      expect(keys.length, code).toBeGreaterThan(40);
      for (const key of keys) {
        expect(enKeys.has(key), `${code}:${key}`).toBe(true);
        expect(typeof lookup(dictionary, key), `${code}:${key}`).toBe("string");
        expect(String(lookup(dictionary, key)).trim().length, `${code}:${key}`).toBeGreaterThan(0);
      }
    }
    expect(isRtlLocale("fa")).toBe(true);
    expect(isRtlLocale("ar")).toBe(true);
    expect(isRtlLocale("es")).toBe(false);
    expect(isRtlLocale("de")).toBe(false);
    expect(isRtlLocale("tr")).toBe(false);
  });

  it("merges community files over English and exposes translated core screens", () => {
    expect(messagesFor("es").app.homeTitle).toBe("¿Qué vamos a crear hoy?");
    expect(messagesFor("de").app.homeTitle).toBe("Was bauen wir heute?");
    expect(messagesFor("tr").app.homeTitle).toBe("Bugün ne yapalım?");
    expect(messagesFor("ar").app.homeTitle).toBe("ماذا سنبني اليوم؟");
    // Missing community keys fall back to English, including all block definitions.
    expect(messagesFor("es").blocks.event_command.name).toBe(en.blocks.event_command.name);
    expect(messagesFor("ar").accessibility.title).toBe("لوحة لوحة المفاتيح");
    expect(messagesFor("fa").accessibility.title).toBe("بوم کیبورد");
  });

  it("renders RTL/LTR mixed content safely with bdi and direction metadata", () => {
    function Probe() {
      const { dir, t } = useI18n();
      return (
        <div data-testid="probe" data-dir={dir}>
          <span>{t.cards.continueLast}</span>
          <bdi>Shop Bot 2</bdi>
          <bdi>فروشگاه من</bdi>
        </div>
      );
    }
    const { unmount } = render(
      <I18nProvider locale="ar" persianNumerals={false}>
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("data-dir", "rtl");
    const isolates = screen.getByTestId("probe").querySelectorAll("bdi");
    expect(isolates).toHaveLength(2);
    expect(isolates[0]).toHaveTextContent("Shop Bot 2");
    expect(isolates[1]).toHaveTextContent("فروشگاه من");
    unmount();

    render(
      <I18nProvider locale="de" persianNumerals={false}>
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("data-dir", "ltr");
  });

  it("supports Jalali and Gregorian calendars and community number formats", () => {
    const iso = "2026-12-20T10:00:00Z";
    expect(formatDate(iso, "en", false, "jalali")).toContain("1405");
    expect(formatDate(iso, "en", false, "gregorian")).toContain("2026");
    expect(formatDate(iso, "fa", true, "auto")).toContain("۱۴۰۵");
    expect(formatDate(iso, "fa", false, "auto")).toContain("1405");
    expect(formatDate(iso, "fa", false, "gregorian")).toContain("2026");
    expect(formatDate(iso, "es", false, "auto")).toContain("2026");
    expect(formatDate(iso, "ar", false, "jalali")).toContain("1405");
    expect(formatDate(iso, "ar", false, "auto")).toContain("2026");
    expect(formatDate(iso, "ar", true, "gregorian")).toContain("٢٠٢٦");
    expect(formatNumber(1234, "de", false)).toContain("1");
    expect(formatNumber(1234, "fa", true)).toContain("۱");
  });

  it("lists every locale in its own language", () => {
    const names = SUPPORTED_LOCALES.map((locale: Locale) => LOCALE_NAMES[locale]);
    expect(names).toEqual([
      "English",
      "فارسی",
      "Español",
      "Deutsch",
      "Türkçe",
      "العربية",
      "Français",
      "Português",
    ]);
  });
});
