# v6 Stage 68 — Contracts, property tests, accessibility and security hardening

## Contracts and property suite

- Core boundaries keep `requires`/`ensures` docs and runtime helpers: `v6/contracts.ts`, `shell-layout.ts` (canvas ≥85%), `panel-state.ts` (one panel, pinned/width clamps), `motion.ts` (total state machine), `text-layout.ts` (mixed-direction measurement), `ir/v5-migration.ts`, `database/model.ts`, and Rust `debug_assert`/contracts in IR/codegen/database.
- Consolidated suite runs in `pnpm test` / CI: `v6-shell` (400 random viewports), `v6-panels` (500 random actions), `v6-motion` (500 interrupt timings), `v6-text-layout` (500 random mixed strings), `v6-copy` (2303-key parity shuffles), `v6-beginner` (tour navigation total), `v6-database-property` (80 random schemas → exact migrations), plus existing round-trip/migration/undo/IR fuzz property tests and Rust golden codegen hashes (`crates/core/tests/codegen_golden.rs`).
- **Mutation spot-check:** temporarily changed `V6_RIGHT_RAIL_WIDTH` 48→160; `v6-shell.test.ts` failed (`mutation_exit=1`); restored from backup and reran green (`restored_exit=0`); source diff empty. The canvas property catches the invariant break.

## Accessibility deep pass

- Keyboard-only welcome-bot build and 30-screen axe-core scan (`docs/bench/a11y-report.json`, 0 serious/critical blocking), 125%/150% scaling check (`scripts/a11y/scale_check.mjs`), screen-reader live regions/canvas tree alternative, focus-visible tokens, colour-family symbols and colorblind palette, and reduced-motion tests/screenshots (20 motion checks) stay in CI.
- Stage 64 text matrix (360 shots across fa/en × light/dark × 3 widths × 100/125% scale) and 40-screen DOM guard (0 violations) remain green; keyboard path for panels/toolbar/rail preserved through stage 62.

## Security/privacy and bug sweep

- Secret scan, dependency audit, SBOM/lockfile/Osv checks and encrypted restore drill pass; deep audit (`scripts/audit/deep_audit.mjs`) passes 9/9 checks (BUGLOG P0/P1 zero, a11y zero blocking, plain language, quality tests/reports, nightly fuzz wired).
- CSP tightened in `apps/studio/src-tauri/tauri.conf.json` (v5 security review `docs/security-review-v5.md`); generated tests use fake Telegram transports and `.env` placeholders only; no telemetry; offline weak-profile and kill-recovery tests are CI gates.
- Copy ban gate self-test green; creator corner only in About locale entries; no lone generic error copy; no open TODO/FIXME/dead-button items in BUGLOG. Shipped UI checks cover every main screen and dialogs in the matrix.
- No new dependencies added in stage 68; remaining open items none for v6 scope.
