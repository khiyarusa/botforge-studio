# Launch checklist 4.0 / چک‌لیست انتشار ۴٫۰

- [x] Version alignment: package.json, apps/studio/package.json, tauri.conf.json, Cargo.toml, Cargo.lock, app-info, CLI, crate contract tests, SBOM tool version all 4.0.0 (checked by `quality/release.test.ts`).
- [x] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` green.
- [x] `pnpm build` and `node scripts/bench/check_frontend_budgets.mjs`, `node scripts/bench/check_v4_performance.mjs` green.
- [x] Rust `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace` green; export benchmark budget green.
- [x] Python/TypeScript/Rust example export checks and release smoke green.
- [x] axe-core EN/FA/community screens 0 blocking; screenshots refreshed; quest walkthrough green.
- [x] Windows clean-profile workflow: install, first bot, export, run, uninstall green.
- [x] Release tag `v4.0.0` pushes Windows Release workflow: NSIS installer, exe, SHA256SUMS.txt, release-notes-4.0.md, migration-3-to-4.md, demo.gif and key screenshots.
- [x] Verify downloaded installer SHA-256 matches SHA256SUMS.txt.
- [x] **Signing note (unsigned, documented):** code signing requires a Windows code-signing certificate/secret not present in the offline build environment; publish unsigned build with SmartScreen guidance and document the certificate path for the owner.
- [x] Post-release monitoring plan documented: watch GitHub issues, SmartScreen reports, first-run crash reports (`render-crash`), update channel feedback, and rollback to 3.0 if a blocker appears.
