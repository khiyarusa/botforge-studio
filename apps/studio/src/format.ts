export type CalendarMode = "auto" | "jalali" | "gregorian";

export function formatNumber(value: number, locale: string, persianNumerals: boolean): string {
  const tag =
    locale === "fa"
      ? persianNumerals
        ? "fa-IR"
        : "fa-IR-u-nu-latn"
      : locale === "ar"
        ? persianNumerals
          ? "ar-EG"
          : "ar-EG-u-nu-latn"
        : locale === "es"
          ? "es-ES"
          : locale === "de"
            ? "de-DE"
            : locale === "tr"
              ? "tr-TR"
              : locale === "fr"
                ? "fr-FR"
                : locale === "pt"
                  ? "pt-BR"
                  : "en-US";

  try {
    return new Intl.NumberFormat(tag).format(value);
  } catch {
    return String(value);
  }
}

export function usesJalaliCalendar(locale: string, calendar: CalendarMode = "auto"): boolean {
  return calendar === "jalali" || (calendar === "auto" && locale === "fa");
}

export function formatDate(
  iso: string,
  locale: string,
  persianNumerals: boolean,
  calendar: CalendarMode = "auto",
): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  const baseLocale =
    locale === "fa"
      ? "fa-IR"
      : locale === "ar"
        ? "ar"
        : locale === "es"
          ? "es-ES"
          : locale === "de"
            ? "de-DE"
            : locale === "tr"
              ? "tr-TR"
              : locale === "fr"
                ? "fr-FR"
                : locale === "pt"
                  ? "pt-BR"
                  : "en-US";
  const digits = persianNumerals ? (locale === "ar" ? "arab" : "arabext") : "latn";
  const jalali = usesJalaliCalendar(locale, calendar);
  const tag = `${baseLocale}-u-ca-${jalali ? "persian" : "gregory"}-nu-${digits}`;

  try {
    return new Intl.DateTimeFormat(tag, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    try {
      return new Intl.DateTimeFormat(baseLocale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(date);
    } catch {
      return date.toLocaleDateString();
    }
  }
}
