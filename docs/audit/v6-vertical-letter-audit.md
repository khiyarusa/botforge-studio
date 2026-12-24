# v6 vertical-letter bug class audit (stage 60)

## Automated guard baseline

- Harness: `scripts/v6/text_layout_guard.mjs` (self-test passes; catches synthetic narrow/break-all/vertical-writing fixtures).
- Real scan (20 screens: en/fa × light/dark × home/editor/database/export/settings): **24 violations** in 16 screen rows (`docs/bench/v6-text-layout-guard.json`).
- Confirmed hit: `span.toolbar-label` inside `.toolbar-button` renders “Explain block”, “Backup center” and Persian “مرکز پشتیبان‌گیری” in narrow 2.65rem buttons (comment above says vertical letters). Height > 3 lines at >=1100px because `.toolbar-label` becomes `display:inline` inside a fixed-width grid button and inherits global `overflow-wrap: anywhere`.

## Root-cause list (fix in stage 64)

1. Fixed pixel/rem width + centered grid on `.toolbar-button` (2.65rem) containing visible locale text `.toolbar-label`; label wraps after words/letters inside 42px.
2. Global `body { overflow-wrap: anywhere }` (styles.css:5768) lets any narrow flex/grid child break prose mid-word; 5 more local `overflow-wrap: anywhere` rules (1033, 1605, 1971, 3599, 4713) need review and replacement with `break-word` + `min-width: 0`.
3. Flex/grid children without `min-width: 0` in editor/panel headers can be squeezed by siblings; text containers need a min-inline-size floor.
4. RTL logical properties: audit `margin-left/right`, `left/right` and physical widths in panel/rail/chip styles (stage 64).
5. Font loading fallback: Vazirmatn/Inter measure before load; Blockly fields and canvas labels need relayout after fonts settle (stage 64).
6. Zoom/scale: 125%/150% and canvas transforms can transiently report near-zero width; text containers need floors and scaled layout checks (stage 64 matrix).
7. No `word-break: break-all` or `writing-mode: vertical-*` currently present in app CSS, but no CI grep gate prevents them yet (stage 64 adds the gate).

## Resolution (stage 64)

- Root causes 1–7 fixed: flexible toolbar widths with truncation, prose `overflow-wrap: break-word`, shared `bf-text` utilities and `min-width: 0` floors, physical-right rail and logical spacing retained, Blockly font/resize relayout (`observeTextRelayout`), and 125% text-size/screenshot matrix verification.
- CI gates are hard-fail: style grep gate (`scripts/audit/check_text_layout_styles.mjs`), 40-screen DOM guard (0 violations), and 360-shot 24-combination matrix with DOM checks and pixel-diff baselines (0 diffs).
- BUGLOG class entry BL-024 is closed. See `docs/93-text-layout-regression.md` and `docs/bench/v6-text-layout-matrix.json`.
