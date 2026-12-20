/* eslint-disable react-refresh/only-export-components -- i18n module intentionally exports the provider, hook and helper. */
import { createContext, useContext, useMemo, type ReactNode } from "react";

import { formatDate, formatNumber } from "./format";
import en from "./locales/en.json";
import fa from "./locales/fa.json";

export type Locale = "en" | "fa";
export type Messages = typeof en;

const dictionaries: Record<Locale, Messages> = { en, fa };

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
  date: (iso: string) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

interface I18nProviderProps {
  locale: Locale;
  persianNumerals: boolean;
  children: ReactNode;
}

export function I18nProvider({ locale, persianNumerals, children }: I18nProviderProps) {
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: dictionaries[locale],
      dir: locale === "fa" ? "rtl" : "ltr",
      number: (number: number) => formatNumber(number, locale, persianNumerals),
      date: (iso: string) => formatDate(iso, locale, persianNumerals),
    }),
    [locale, persianNumerals],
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
