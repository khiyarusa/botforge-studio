# Launch checklist 6.0 / چک‌لیست انتشار ۶٫۰

- [x] Version alignment: package.json, apps/studio/package.json, tauri.conf.json, Cargo.toml, Cargo.lock workspace packages, app-info (`APP_STAGE=69`), CLI, crate contract tests and all 36 example SBOM tool versions are 6.0.0 (checked by `quality/release.test.ts`).
- [x] Full local/CI gates: format, lint, typecheck, tests, build, v4/v5 budgets, text-layout 360-shot matrix, DOM/style gates, 30-screen axe, 125/150% scale, reduced-motion checks, ban-list gate.
- [x] Rust fmt/clippy/tests and deterministic golden codegen hashes intact or refreshed for 6.0.0 metadata.
- [x] Python/TypeScript/Rust export checks, fake-Telegram database tests, Visual DatabaseDesigner e2e, clean-machine export instructions smoke and release smoke.
- [x] Real v6 UI checks: home max 3 choices, canvas ≥85% fa+en, beginner timed flow EN/FA, About creator corner, text-layout matrix, reduced motion, keyboard walkthrough, DatabaseDesigner schema→export.
- [x] Windows build workflow green on release commit `dfa7a39` (run `51680975307`): headless CLI/onboarding/export smoke, drag/walkthrough checks, NSIS build, clean silent install, installed app launch, reinstall/upgrade and uninstall.
- [x] Release tag `v6.0.0` published release workflow `51683745875`: NSIS installer, exe, SHA256SUMS.txt, release-notes-6.0.md, migration-5-to-6.md, demo.gif, legacy shots and 7 real v6 shell/database/About screenshots.
- [x] Downloaded published installer and exe; `sha256sum -c SHA256SUMS.txt` both OK: installer `2a5cf317…` (5,089,216 B), exe `b13800b9…` (9,490,944 B).
- [x] **Signing note (owner-only, unsigned):** installer and updater remain unsigned because the Windows code-signing certificate/secret is not in the repository or CI. Publish with SmartScreen guidance; never claim signing that did not happen.
- [x] Post-release monitoring: watch issues, SmartScreen reports, crash reports and update feedback; rollback instructions are in `docs/migration-5-to-6.md`.

## Post-release monitoring

- Day 1: install/upgrade reports, SmartScreen feedback, first-run crash reports.
- Week 1: update-channel, export and DatabaseDesigner feedback; tag a hotfix if needed.
- Rollback: uninstall 6.0, install 5.0.0 from GitHub Releases; project format v3 / IR v5 remains compatible.
- Known limits: installer/updater unsigned until the owner supplies a certificate; AI/community remote features need internet and degrade gracefully offline.
