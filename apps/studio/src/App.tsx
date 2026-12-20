import { useEffect, useState } from "react";

import en from "./locales/en.json";
import fa from "./locales/fa.json";

type Locale = "en" | "fa";

const messages: Record<Locale, typeof en> = { en, fa };

export function App() {
  const [locale, setLocale] = useState<Locale>("en");
  const text = messages[locale].app;
  const direction = locale === "fa" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction;
  }, [direction, locale]);

  return (
    <main className="foundation" dir={direction} lang={locale}>
      <h1>{text.title}</h1>
      <p>{text.tagline}</p>
      <p>{text.foundationReady}</p>
      <button type="button" onClick={() => setLocale(locale === "en" ? "fa" : "en")}>
        {text.languageSwitch}
      </button>
    </main>
  );
}
