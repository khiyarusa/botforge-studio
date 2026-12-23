# Stage 49 — Release BotForge Studio 4.0.0

## Version alignment
- `package.json`, `apps/studio/package.json`, `apps/studio/src-tauri/tauri.conf.json`, root `Cargo.toml`, `Cargo.lock` workspace packages, `apps/studio/src/app-info.ts` (`APP_VERSION=4.0.0`, `APP_STAGE=49`), CLI version/stage, crate contract-version tests and all 36 example SBOM tool versions set to **4.0.0**.
- `quality/release.test.ts` verifies alignment, release workflow names, bilingual 4.0 notes, migration/rollback doc, launch checklist and v3 project unchanged behavior.

## Compatibility & migration
- Project file format stays version 3; v1/v2/v3 `.botforge` files open unchanged, with raw migration backups and restore. New v3→v4 migration guide covers backup, install, beginner mode switch, export changes, token handling, and rollback to 3.0 without data loss.

## Release assets & workflow
- `docs/release-notes-4.0.md` (plain EN/FA with screenshots reference), `docs/migration-3-to-4.md`, `docs/launch-checklist-4.0.md`; `release.yml` now publishes **BotForge Studio 4.0.0**, notes/migration 4.0 files, `demo.gif` and key screenshots including Learn EN/FA; README/fa, site and CHANGELOG updated beginner-first.
- **Signing:** code-signing certificate is an owner secret not present in this offline environment; the workflow publishes the NSIS installer/exe with SHA-256 checksums and documented SmartScreen steps. Certificate configuration is tracked in the launch checklist.
- **Push/CI note:** this environment has no GitHub credentials (`gh auth status` not logged in), so stage 42–49 commits are local commits on `main`; push, CI runs and tag `v4.0.0` release require the owner's GitHub login/token.

## Verification
- `release.test.ts` 4/4 green (incl. v3 project round-trip unchanged), bug-report/updates tests green.
- `tsc --noEmit`, prettier/eslint on changed files clean; locale/plain-language audits green (stage 48).
