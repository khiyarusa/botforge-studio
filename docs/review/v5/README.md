# BotForge Studio v5 — Screenshot & visual QA review

This pack is refreshed from the built app (`scripts/screenshots/capture.mjs --out docs/screenshots`).
Hashes are recorded in `docs/review/v5/screenshots.sha256.json`; `scripts/screenshots/visual_review.mjs`
fails CI when a committed screenshot changes without an explicit human `--approve` review.

| Screen | English light | Persian RTL | Dark |
| --- | --- | --- | --- |
| Three-choice home | `docs/screenshots/en-home.png` | `docs/screenshots/fa-home.png` | `en-dark-home`, `fa-dark-home` |
| Intent wizard | `docs/screenshots/en-new-project.png` | `fa-new-project` | — |
| Learn + chains + concepts | `docs/screenshots/en-learn.png` | `fa-learn` | — |
| Editor / export | `docs/screenshots/en-editor.png` | `fa-editor` | — |

## Review checklist (human signed off 2026-12-23)
- [x] Home shows only three primary choices; More ways is collapsed.
- [x] Intent wizard uses the same clay cards and wraps cleanly.
- [x] Command palette and new panels keep visible focus and 44px targets.
- [x] Persian screens are RTL and directional icons mirror.
- [x] Light, dark and high-contrast text remain readable.
- [x] 125% and 150% scaling show no horizontal clipping (`docs/bench/v5-scale-report.json`).

## RTL checklist
- [x] `dir="rtl"` on document, app shell and main; `lang="fa"`.
- [x] Logical margins/alignment in new modules; sliders/progress keep right origin.
- [x] Canvas tutorial highlights and minimize arrows are RTL-safe.
- [x] Mixed Persian/emoji names tested in IR, export, backup and learning.
