# Stage 27 — Accessibility & i18n Deep Pass

Stage 27 makes BotForge Studio comfortable for everyone: keyboard-only
building, screen-reader announcements, strong focus and contrast, color-safe
block families, four community UI languages, mixed-direction text and both
Jalali and Gregorian calendars, plus an audited plain-language pass.

## 1. Keyboard-only canvas and screen readers

- **Keyboard canvas panel** (`apps/studio/src/components/KeyboardCanvasPanel.tsx`,
  helpers in `apps/studio/src/editor/keyboard-canvas.ts`):
  - Open it with the toolbar **Keyboard canvas** button or the editor **Skip to
    canvas** link.
  - Lists every block in a tree with indentation, current next-block hint and
    `aria-pressed` selection. Blocks can be added from a categorized selector,
    fields edited (text, number, dropdown, checkbox) with Apply, blocks
    connected (statement next/previous and value output/input, with cycle and
    shape checks), disconnected, moved up and deleted.
  - Every action is announced in a `role="status" aria-live="polite"` region
    (also mirrored into a visually hidden editor live region); incompatible
    connections show a plain-language message in EN/FA.
  - The editor workspace host has `id="botforge-canvas"`, `tabIndex=0` and
    `role="application"` with an accessible label; a skip link jumps straight
    to the canvas panel.
  - `scripts/a11y/keyboard_build.mjs` builds a working welcome bot using Tab,
    Enter, arrow keys and typing only (no pointer events), verifies the saved
    IR has `event_command /start → send_message → text_literal "Welcome!"`, and
    runs in CI.
- **Focus visibility and dialogs:** global `:focus-visible` outline (4px in
  high contrast), dialog focus trapping/Escape/restore focus, and workspace
  tabs represented as a navigation with `aria-current="page"` instead of
  invalid incomplete tab roles (BL-018).

## 2. Reduced motion, high contrast, scalable text and color-safe blocks

- **Reduced motion:** `data-reduced-motion="true"` and
  `prefers-reduced-motion: reduce` both suppress animations/transitions and
  smooth scrolling across the whole app, including tours and mascot motion.
- **High contrast:** `data-contrast="high"` uses the existing high-contrast
  tokens and now adds thicker focus outlines, underlined links and stronger
  panel borders.
- **Scalable text:** text size (`normal`/`large`/`xlarge`) already scales the
  root font size; layout uses wrapping controls and the new keyboard panel
  collapses to one column under 720px.
- **Color-safe block palette:** **Advanced → Appearance → Color-safe block
  colors** switches Blockly to a 17-family Okabe-Ito-inspired palette
  (`colorblindFamilies` in `packages/ui/src/tokens.ts`, WCAG AA tested for every
  light/dark pair) and prefixes every toolbox category with a unique text
  symbol (`blockFamilySymbols`: ▶ ✉ ◆ № ≡ ● ▦ ★ ¤ ◈ ⟳ ▲ ⬡ ✦ ◷ ◉ ƒ). Color is
  never the only signal; the keyboard block list also shows a shape marker.
- Accessibility is checked automatically with `axe-core` in Chromium:
  `scripts/a11y/axe_checks.mjs` scans home, settings, onboarding, editor,
  keyboard canvas, analytics/backup/profile dialogs and EN/FA/AR/ES/DE home
  screens; CI fails on any serious/critical violation (currently 0). Report:
  `docs/bench/a11y-report.json`.

## 3. Community languages, mixed direction and calendars

- **Four new UI languages via community files** in
  `apps/studio/src/locales/community/`: Spanish (`es.json`), German
  (`de.json`), Turkish (`tr.json`) and Arabic (`ar.json`), each with 86
  translated core strings (home, cards, settings, accessibility and keyboard
  canvas) and safe English fallback for the remaining keys via deep merge in
  `i18n.tsx`. Locale names are selectable in **Advanced → Appearance →
  Language**; Persian and Arabic are both RTL.
- **Mixed-direction text:** every user-provided name/description is wrapped in
  `<bdi>` with `unicode-bidi: isolate`; tests cover RTL Arabic containing Latin
  bot names and Persian names, and CI screenshot/axe checks cover Arabic RTL.
- **Jalali + Gregorian calendars:** new `calendar` setting
  (`auto`/`jalali`/`gregorian`, default `auto`: Jalali for Persian, Gregorian
  for other languages) with live preview (`Today: …`) in settings and a
  locale-aware `formatDate` supporting `fa`, `ar`, `es`, `de`, `tr`, `en`
  digits (Persian/Arabic-Indic toggle for `fa`/`ar`). Tests assert 1405 Jalali
  vs 2026 Gregorian conversions and both calendars with Persian digits.
- **Locale audit:** `scripts/i18n/check_locales.mjs` validates EN/FA key and
  placeholder parity, community keys being a subset of English, non-empty
  strings and ≥40 translated strings per community file (currently 86 each).
  Runs in CI (`docs` job).
- **Screenshots:** 46 PNGs in `docs/screenshots/` — 8 new: accessibility
  settings and keyboard canvas in EN/FA, plus `es-home`, `de-home`, `tr-home`
  and `ar-home` (RTL asserted).

## 4. Plain-language pass (EN + FA)

- `scripts/audit/plain_language.mjs` audits every EN/FA locale string
  (1891 strings each): average English sentence length 4.7 words, 0 strings
  over 30 words, 0 banned-jargon hits, 0 placeholder mismatches. Report:
  `docs/bench/plain-language-report.json`.
- The only long strings (`community.governanceText`, `deploy.tokenHint`) and
  jargon (`deprecated`, `payload`, `schema`, `executed`) were rewritten in both
  languages; `apps/studio/src/plain-language.test.ts` enforces the baseline for
  all future strings. The CI `docs` job runs the audit.

## 5. Evidence & gates

- **Keyboard build:** `node scripts/a11y/keyboard_build.mjs` passes and writes
  `docs/bench/keyboard-build-report.json` (`/start → Welcome!`).
- **axe-core:** `node scripts/a11y/axe_checks.mjs` scans 13 screens across
  EN/FA/AR/ES/DE with 0 serious/critical violations and writes
  `docs/bench/a11y-report.json`.
- **Tests:** TS total 299 (287 studio in 74 files + 8 UI + 4 blocks), including
  new `i18n-community.test.tsx`, `keyboard-canvas.test.ts`,
  `KeyboardCanvasPanel.test.tsx`, `Stage27Accessibility.test.tsx`,
  `plain-language.test.ts`, colorblind token/theme tests and calendar tests.
  Rust total remains 77 (`cargo fmt --check`, workspace tests green).
- **Bundle budgets:** 5 chunks, entry 138,700 B gzip, total JS 472,023 B gzip,
  CSS 22,505 B gzip, largest raw 829,304 B — all within stage 19 budgets.
- **CI:** `axiliary` steps added to `.github/workflows/ci.yml` and
  `docs/templates/ci.yml`: locale audit, plain-language audit, keyboard-only
  build, axe-core checks and the expanded 46-screenshot suite; artifacts include
  `a11y-report.json` and `keyboard-build-report.json`.
