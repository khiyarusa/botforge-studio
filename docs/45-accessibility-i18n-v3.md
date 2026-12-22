# Stage 38 — Accessibility & i18n Deep (v3)

Stage 38 builds on stage 27 with two more community locales, expanded
screenshot/axe language coverage and re-verified RTL, keyboard and screen-reader
guarantees.

## What's new

- **Two additional community locales:** `locales/community/fr.json`
  (Français) and `pt.json` (Português), 71 translated core strings each
  (home, cards, settings and keyboard canvas) with English fallback via
  `mergeMessages`. Supported locales are now **8**: `en`, `fa`, `es`, `de`,
  `tr`, `ar`, `fr`, `pt`; selectable in **Advanced → Appearance → Language**.
- **Locale/date/number coverage:** `LOCALE_NAMES`, `formatDate`/`formatNumber`
  support `fr-FR` and `pt-BR`; community locale audit passes with 6 community
  files and 2223 EN/FA keys in parity; plain-language baseline remains clean.
- **Screenshots:** 64 PNGs now include `fr-home` and `pt-home`, alongside
  existing EN/FA/AR/ES/DE homes and all feature screens.
- **axe-core:** 24 screens scanned (added fr-home, pt-home), 0 serious/critical
  violations. Keyboard-only welcome build, reduced motion, high contrast,
  colorblind palette + symbols, `<bdi>` mixed-direction isolation, Jalali +
  Gregorian calendars and the 1891-string plain-language audit remain green.
- **RTL proof:** Persian/Arabic RTL assertions run in screenshots and tests;
  counted: 8 locales.

## Evidence

- `node scripts/i18n/check_locales.mjs`: 6 community locales, 71 strings each for
  fr/pt, 0 errors.
- Tests updated/added expectations in `i18n-community.test.tsx`,
  `Stage27Accessibility.test.tsx`, `format.test.ts`; total TS **359** (347
  studio + 8 UI + 4 blocks); Rust 80.
- Budgets: 5 chunks, entry 164,722 B gzip, total JS 509,924 B gzip
  (<512,000), CSS 22,870 B gzip, largest raw 829,304 B.
- No new UI screen beyond locale options; existing screenshots refresh includes
  fr/pt homes.
