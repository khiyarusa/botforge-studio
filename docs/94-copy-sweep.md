# v6 Stage 65 — Human plain copy sweep and creator corner

## Work

- Rewrote the stage 60 audit list to zero and removed ad-style wording from EN/FA locales and both READMEs:
  - EN tagline: “Build Telegram bots with blocks.” / FA: «با بلوک، ربات تلگرام بساز.»
  - Home eyebrow/subtitle: plain description of picking a card, dragging blocks, testing and exporting.
  - Example/community copy: “Examples”, “Corner shop” and direct, concrete lines; removed “cute/cozy/serious/no stress” brochure voice.
  - README intros now say what the app is, what you do, and that it is open source and offline.
- Added an **About** section at the end of Advanced (EN/FA) with neutral product description, version, and the exact creator corner `Amin · Telegram @mozrd` as a small 0.72rem line at the very end. It appears nowhere else in the UI or READMEs. `scripts/v6/about_screenshots.mjs` asserts one visible occurrence, last element in About, small font, and captures fa/en light/dark screenshots (`docs/screenshots/v6-about/`).
- Rewrote the generic crash heading to “The screen could not be shown” / «نمایش صفحه ممکن نشد»; the screen still states what happened, why, and the reload next step (details stay behind the disclosure). Updated tests for the new copy.
- Added `scripts/audit/check_ban_list.mjs` CI grep gate covering EN/FA locales (including About), README.md and README.fa.md, with a planted-phrase `--self-test` covering all 19 rules. Changelog history is intentionally excluded.
- Added `quality/v6-copy.test.tsx`: deterministic randomized locale key/placeholder parity property over all 2,303 keys, ban-gate/self-test execution, README creator absence and About UI assertions.
- Regenerated packed locales and the v6 visual baselines because home copy and About changed; text-layout matrix still reports 0 violations and 0 diffs.

## Human spot-check (read-aloud)

- **Home (EN/FA):** “Pick a card to start. Drag blocks, test in the simulator, then export Python, TypeScript or Rust.” Read clear and direct; Persian reads naturally and is not word-for-word English.
- **Editor empty state (EN/FA):** Existing helper lines name one next action and stay short; no new marketing language.
- **About (EN/FA):** Says what the app is, where projects and secrets live, and the version. Creator line reads as a quiet signature at the end.
- **Three common errors:** missing `/start` explains what to add; empty socket says which input is missing; crash heading says the screen could not be shown and points to Reload while keeping autosave safe.
- **README.md / README.fa.md:** Short opening paragraph describes the app and workflow without superlatives; English and Persian match in meaning and tone.

## Evidence

- `docs/screenshots/v6-about/{en,fa}-{light,dark}-about.png` with `report.json` (all 4 checks pass).
- Ban-list gate: 19 rules, 4 files (en/fa locales + READMEs), 0 hits; self-test catches every planted phrase.
- Locale audit: 2,303 EN keys = 2,303 FA keys, 0 errors; packed locales refreshed.
- `docs/audit/v6-copy-audit.md` worklist closed; `docs/bench/v6-text-layout-matrix.json` remains 24 combos / 360 shots / 0 violations / 0 diffs.
