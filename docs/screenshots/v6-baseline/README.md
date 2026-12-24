# BotForge Studio v6 — baseline screenshots (stage 60)

Captured before any v6 redesign at **1280×800**, `reducedMotion`, from the v5.0.0 tree (`467a904`). Files: `en|fa` × `light|dark` × `{home, palette, tutorials, settings, editor-empty, database, export, inspector, simulator, editor-example}` = **40 PNGs**. Hashes are in `manifest.json`.

Command: `node scripts/v6/screenshot_matrix.mjs --baseline`.

## What looks crowded / broken / ad-like

- **Canvas is far below the 85% target**: measured `docs/bench/v6-canvas-share.json` shows 0/24 combos passing; min **27.9%** at 1920×1080, typical 37–39% at 1280×800, 58.6% at 1024×768 (old `.workspace-stage` height clamp + 400px side panel + toolbar + header).
- **Chrome is busy**: global header + workspace tabs + editor header with 6 buttons + a wrapping icon toolbar + search row + side panel stack. VSCode-like slim top bar / right rail does not exist yet.
- **Toolbar label wraps vertically** at widths >=1100px: “Explain block”, “Backup center”, Persian “مرکز پشتیبان‌گیری” (caught by DOM guard; see `docs/audit/v6-vertical-letter-audit.md`).
- **Simulator/inspector are not floating panels**: validation, simulator, scenario and search live permanently in the grid/rows.
- **Copy**: home tagline/eyebrow/subtitle and README read like ad copy; ban-list hits are listed in `docs/audit/v6-copy-audit.md`.
- **About screen**: not present in v5; baseline captures Settings/Advanced instead. Stage 65 adds About with the creator corner at the very end.
- **Dark/RTL**: screenshots exist for both; no horizontal overflow observed at 1280×800, but rail/panel behavior and 1024/1440 widths are tracked by the matrix harness (stage 64).
