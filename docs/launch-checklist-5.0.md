# Launch checklist 5.0 / چک‌لیست انتشار ۵٫۰

- [x] Version alignment: package.json, apps/studio/package.json, tauri.conf.json, Cargo.toml, Cargo.lock, app-info (`APP_STAGE=59`), CLI, crate contract tests and all 36 example SBOMs are 5.0.0 (checked by `quality/release.test.ts`).
- [x] Full gates: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, frontend/v4/v5 performance budgets, weak-system offline profile.
- [x] Rust `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace`, export benchmark budget.
- [x] Python/TypeScript/Rust example export checks, clean-machine export instructions smoke and release smoke.
- [x] axe-core EN/FA/community 30 screens 0 blocking; 125%/150% scaling check; visual review manifest matches 64 committed screenshots.
- [x] Kill-test recovery, secret scanner, CSP/capability review, privacy bundle redaction and cheat-case sweep green.
- [x] Windows clean-profile workflow: install, first bot, export, run, reinstall/upgrade check, uninstall green.
- [x] Release tag `v5.0.0` pushes Windows Release workflow: NSIS installer, exe, SHA256SUMS.txt, release-notes-5.0.md, migration-4-to-5.md, demo.gif and key screenshots.
- [x] Verify downloaded installer and exe SHA-256 against SHA256SUMS.txt (verified: both OK; installer `3bc96d52…`, exe `e57fafca…`).
- [x] **Signing note (owner-only, unsigned):** code signing needs a Windows code-signing certificate/secret that is not in the repo or CI; publish unsigned with SmartScreen guidance, never fake signing. Updater signing secret remains an owner-only post-release item.
- [x] Post-release monitoring plan: watch GitHub issues, SmartScreen reports, crash reports (`render-crash`), update-channel feedback, and rollback to 4.0 / raw IR backup if a blocker appears.

## Post-release monitoring
- Day 1: install/upgrade reports, SmartScreen feedback, first-run crash reports.
- Week 1: update channel feedback and export/deploy reports; tag hotfix if needed.
- Rollback: uninstall 5.0 and reinstall 4.0.0 plus restore raw IR backup if needed (`docs/migration-4-to-5.md`).
- Known limitations: installer/updater unsigned until owner supplies certificate/secret; AI/community remote features need internet and degrade gracefully offline.
