export function formatNumber(value: number, locale: "en" | "fa", persianNumerals: boolean): string {
  const tag = locale === "fa" ? (persianNumerals ? "fa-IR" : "fa-IR-u-nu-latn") : "en-US";

  try {
    return new Intl.NumberFormat(tag).format(value);
  } catch {
    return String(value);
  }
}

export function formatDate(iso: string, locale: "en" | "fa", persianNumerals: boolean): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  const tag =
    locale === "fa" ? `fa-IR-u-ca-persian-nu-${persianNumerals ? "arabext" : "latn"}` : "en-US";

  try {
    return new Intl.DateTimeFormat(tag, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}
