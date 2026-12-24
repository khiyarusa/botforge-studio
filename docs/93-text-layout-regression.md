# v6 Stage 64 — Text-layout regression and vertical-letter prevention

## What changed

- Added shared utilities in `packages/ui/src/text-layout.css` and `packages/ui/src/text-layout.ts` (`bf-text`, `bf-text-label`, `bf-text-code`, measurement contract, `verticalTextReason`, `hasSafeTextLayout`).
- Replaced global and prose `overflow-wrap: anywhere` with `break-word`; code can still use `anywhere` only beside an explicit allowlist comment.
- Toolbar buttons no longer have fixed `2.65rem` widths when they contain text labels; labels truncate gracefully in their own inline size. The stage 61 editor toolbar stays icon-only.
- Added `observeTextRelayout` in the editor: fonts settling, locale/theme remount, resize and zoom relayout re-render all Blockly labels once on the next frame, coalesced and cleaned up on unmount.
- Added `scripts/audit/check_text_layout_styles.mjs` CI grep gate (no `word-break: break-all`, no `writing-mode: vertical-*`, no unallowlisted `overflow-wrap: anywhere`).
- Made `scripts/v6/text_layout_guard.mjs` hard-fail in CI (no `--expected-fail` flag).
- Stage 64 screenshot regression matrix in `scripts/v6/screenshot_matrix.mjs`: fa/en × light/dark × {1024, 1280, 1440} × text scale {100%, 125%} = 24 combinations, 15 screens each (main screens, all five panel-open states, dialogs, long project name, score-game long block labels), 360 screenshots. Each shot runs the DOM vertical-letter scan. Diffs compare quarter-size pixel baselines (`docs/review/v6-text-matrix/`, 0.05% changed-pixel tolerance, delta >12) and fail CI.
- Property tests cover random fa/en/mixed/emoji strings at random label/chip/sidebar widths, CSS source sweep, and font/relayout coalescing (`packages/ui/src/text-layout.test.ts`, `apps/studio/src/quality/v6-text-layout.test.tsx`).

## Evidence

- `docs/bench/v6-text-layout-guard.json`: 40 screens scanned, 0 violations.
- `docs/bench/v6-text-layout-matrix.json`: 24 combos, 360 screenshots, 0 DOM violations, 0 diffs after two consecutive full runs.
- Curated full-resolution captures: `docs/screenshots/v6-text-layout/`.
- Canvas share gate remains unchanged (see `docs/bench/v6-canvas-share.json`), and default editor/toolbar geometry stays inside the existing bundle budget (entry 172,032 B gzip, total ≤520,000 B).
- No new dependencies; screenshots use the existing `pngjs` dev dependency.

## Notes

- Screenshot captures freeze `Date`, hide scrollbars/caret, disable capture-time animations and await `document.fonts.ready` to keep visual diffs deterministic without changing the app.
- `BUGLOG.md` BL-024 is closed. Root causes were fixed at source; the guard and matrix fail CI on regressions.
