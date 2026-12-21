# Languages, fonts and RTL

- Primary UI language: English. Persian is first-class: full RTL layout mirroring, correct bidi text handling, Persian numerals toggle, Jalali calendar, Iranian date/time and number formats.
- Bundled open fonts with a picker: Inter and JetBrains Mono for English/code; Vazirmatn, IBM Plex Sans Arabic and Noto Naskh Arabic for Persian. Font size, line height and block text size are adjustable.
- Bot output i18n: translation tables as friendly grids, plural rules, per-user language detection, missing-translation warnings before export.
- Every user-facing string lives in locale files from day one; no hard-coded UI text. Community translations are welcome.

## Stage 27 — community languages, calendars and bidi isolation
- UI locales: `en`, `fa`, `es`, `de`, `tr`, `ar`; community files live in `apps/studio/src/locales/community/` with 86 translated core strings each and English fallback via deep merge; `scripts/i18n/check_locales.mjs` enforces key/placeholder parity and validates files.
- Persian and Arabic are RTL (`isRtlLocale`, `dir=rtl`, Blockly RTL workspace); user names/descriptions are isolated with `<bdi>` and `unicode-bidi: isolate`.
- Calendar setting `auto|jalali|gregorian`; `formatDate` supports Jalali (`ca-persian`) and Gregorian (`ca-gregory`) across all locales, with Persian (`arabext`) or Arabic-Indic (`arab`) digits when Persian numerals are enabled.
- Plain-language baseline: 1891 EN/FA strings at 4.7 average words per sentence, 0 strings over 30 words and 0 banned jargon, enforced by `plain_language.test.ts` and `scripts/audit/plain_language.mjs`.

