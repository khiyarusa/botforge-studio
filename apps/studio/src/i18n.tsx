/* eslint-disable react-refresh/only-export-components -- i18n module intentionally exports the provider, hook and helper. */
import { createContext, useContext, useMemo, type ReactNode } from "react";

import { formatDate, formatNumber, type CalendarMode } from "./format";
import en from "./locales/en.json";
import fa from "./locales/fa.json";
import ar from "./locales/community/ar.json";
import de from "./locales/community/de.json";
import es from "./locales/community/es.json";
import tr from "./locales/community/tr.json";
import fr from "./locales/community/fr.json";
import pt from "./locales/community/pt.json";

export type Locale = "en" | "fa" | "es" | "de" | "tr" | "ar" | "fr" | "pt";
export type Messages = typeof en;

export const SUPPORTED_LOCALES: readonly Locale[] = [
  "en",
  "fa",
  "es",
  "de",
  "tr",
  "ar",
  "fr",
  "pt",
];
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  fa: "فارسی",
  es: "Español",
  de: "Deutsch",
  tr: "Türkçe",
  ar: "العربية",
  fr: "Français",
  pt: "Português",
};
export const RTL_LOCALES: readonly Locale[] = ["fa", "ar"];

export function isRtlLocale(locale: Locale): boolean {
  return RTL_LOCALES.includes(locale);
}

export function baseLocale(locale: Locale): "en" | "fa" {
  return locale === "fa" ? "fa" : "en";
}

type PartialMessages = { [key: string]: string | PartialMessages };

function mergeMessages(base: Messages, override: PartialMessages): Messages {
  const result: Record<string, unknown> = { ...(base as unknown as Record<string, unknown>) };
  for (const [key, value] of Object.entries(override)) {
    const current = result[key];
    if (typeof value === "string") {
      if (typeof current === "string") {
        result[key] = value;
      }
    } else if (value && typeof value === "object" && current && typeof current === "object") {
      result[key] = mergeMessages(
        current as Messages,
        value as PartialMessages,
      ) as unknown as Record<string, unknown>;
    }
  }
  return result as unknown as Messages;
}

const dictionaries: Record<Locale, Messages> = {
  en,
  fa,
  es: mergeMessages(en, es as PartialMessages),
  de: mergeMessages(en, de as PartialMessages),
  tr: mergeMessages(en, tr as PartialMessages),
  ar: mergeMessages(en, ar as PartialMessages),
  fr: mergeMessages(en, fr as PartialMessages),
  pt: mergeMessages(en, pt as PartialMessages),
};

export const communityDictionaries = { es, de, tr, ar, fr, pt } as const;

export function messagesFor(locale: Locale): Messages {
  return dictionaries[locale];
}

export function interpolate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}

interface I18nValue {
  locale: Locale;
  t: Messages;
  dir: "ltr" | "rtl";
  number: (value: number) => string;
  date: (iso: string, calendar?: CalendarMode) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

interface I18nProviderProps {
  locale: Locale;
  persianNumerals: boolean;
  calendar?: CalendarMode;
  children: ReactNode;
}

export function I18nProvider({
  locale,
  persianNumerals,
  calendar = "auto",
  children,
}: I18nProviderProps) {
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: dictionaries[locale],
      dir: isRtlLocale(locale) ? "rtl" : "ltr",
      number: (number: number) => formatNumber(number, locale, persianNumerals),
      date: (iso: string, mode: CalendarMode = calendar) =>
        formatDate(iso, locale, persianNumerals, mode),
    }),
    [locale, persianNumerals, calendar],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);

  if (!context) {
    throw new Error("useI18n must be used inside I18nProvider");
  }

  return context;
}
