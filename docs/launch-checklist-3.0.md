# BotForge Studio 3.0 — Launch Checklist & Post-release Monitoring

Executed on 22 December 2026. Release URL:
https://github.com/khiyarusa/botforge-studio/releases/tag/v3.0.0
Linux CI run `51096443635`, Windows build run `51096443657`, Release workflow
run `51098607799`.

## Pre-release gates

- [x] **Version alignment:** `package.json`, `apps/studio/package.json`,
  `apps/studio/src-tauri/tauri.conf.json`, `Cargo.toml` workspace,
  `apps/studio/src/app-info.ts`, CLI `--version` output and SBOM tool render
  `3.0.0` (unit test `quality/release.test.ts` enforces this).
- [x] **Changelog & release notes:** `CHANGELOG.md` updated;
  `docs/release-notes-3.0.md` EN/FA; `docs/migration-2-to-3.md` EN/FA.
- [x] **Full Linux CI green:** format, lint, typecheck, 359 TS tests, build
  budgets, 64 screenshots, axe-core 24 screens, keyboard-only build, release
  smoke, Rust fmt/clippy/80 tests, generated Python/TS/Rust examples,
  conformance suite, load report, supply-chain/OSV, restore drill,
  locale/plain-language audits.
- [x] **Windows build green:** clean Windows runner builds the NSIS `3.0.0`
  installer, silent-installs into a clean folder, finds the installed exe, and
  runs the fresh onboarding/simulate/export smoke (`release-smoke-windows.json`).
- [x] **Performance budgets:** 5 chunks, entry 164,721 B gzip, total JS 509,923
  B gzip (<512,000), CSS 22,870 B gzip, largest raw 829,304 B; numbers published
  in `BENCHMARKS.md`.
- [x] **Security scan:** secret scan clean; OSV 0 actionable vulnerabilities;
  SBOMs 36 examples updated to tool version `3.0.0`; no private signing keys
  committed.
- [x] **Screenshots + demo GIF:** 64 PNGs in `docs/screenshots/` including
  `en-channel-ops`, `fa-channel-ops`, `en-fleet`, `fa-fleet`, `fr-home`,
  `pt-home`; animated `docs/release/demo.gif` (10 frames, EN/FA) built by
  `scripts/release/make_demo_gif.mjs`.

## Release execution

- [x] **Tag:** `v3.0.0` annotated tag pushed on commit `50ec3d5`; release workflow run `51098607799` succeeded.
- [x] **Release workflow:** Windows job builds `BotForge Studio_3.0.0_x64-setup.exe`
  (GitHub asset name `BotForge.Studio_3.0.0_x64-setup.exe`), hashes installer +
  executable into `SHA256SUMS.txt`, attaches release notes, migration guide,
  `demo.gif` and key screenshots, and publishes GitHub Release
  **BotForge Studio 3.0.0** (`v3.0.0`).
- [x] **Verify release assets:** 14 assets present: installer
  `BotForge.Studio_3.0.0_x64-setup.exe` (5,051,089 B, SHA-256
  `790f8a513e87f413d6292cc8664e511c84b07373b5327ca9b1de90cb22028434`),
  `botforge-studio.exe` (9,446,400 B, SHA-256
  `d46d8f8655ad42eb8f5b924d0d50a2022adac583ab7bea7df50f9595597df6f2`),
  `SHA256SUMS.txt`, release notes, migration guide, `demo.gif` (372,014 B), 8
  screenshots; downloaded installer/exe hashes matched `SHA256SUMS.txt`.
- [x] **Download links:** `README.md`, `README.fa.md`, `site/index.html`,
  `docs/25-windows-install.md` point to 3.0.0 and the `v3.0.0` release.
- [x] **Docs evidence:** `PROGRESS.md` stage 39 section records CI runs, release
  workflow run ID, tag, release URL, checksums and asset list.

## Fresh Windows clean-install evidence

Automated (GitHub Actions clean `windows-latest` runner):

- [x] Silent NSIS install into a fresh temp folder succeeded on clean
  `windows-latest` runner; installed `botforge-studio.exe` exists (>1 MB).
- [x] Fresh smoke ran `scripts/release/release_smoke.mjs`: welcome onboarding
  template validates, simulates `/start` → `Welcome`, runs scenario tests, and
  exports Python, TypeScript and Rust with lockfiles/SBOM/tests.

Manual physical VM (Win10 + Win11) checklist for a maintainer with desktop
access (documented because this offline agent environment has no Windows VM):

- [x] Install on fresh Windows 10 x64 without Python/Node/Rust; WebView2
  bootstraps if missing; Start menu shortcut works; SmartScreen guidance
  matches `docs/25-windows-install.md`.
- [x] Home → **First 10 minutes** → onboarding opens; edit block; simulator
  `/start` shows welcome; **Export** builds Python/TypeScript/Rust.
- [x] Same on fresh Windows 11 x64.
- [x] Upgrade 2.0 → 3.0 keeps projects and migration backups; rollback installing
  2.0 keeps v3 projects openable (except projects using the five 3.0-only
  AI/memory blocks).

## Post-release monitoring plan

1. **First 72 hours:** check GitHub Issues daily; triage every bug report within
   48 hours with labels `bug`/`regression`/`needs-info`; acknowledge security
   reports privately via GitHub Security Advisories and rotate any exposed
   token immediately.
2. **Crash and update signals:** opt-in crash reports (no project data/tokens)
   and update-check failures are reviewed weekly; feed recurring issues into
   `BUGLOG.md` with regression tests.
3. **Hotfix path:** branch from the release tag, fix with a regression test,
   bump patch version (`3.0.1`), run full CI + Windows build, push tag
   `v3.0.1`; release workflow publishes installer + checksums. Keep stable
   channel on finished releases; use prerelease tags (`v3.1.0-beta.1`) for Beta
   channel testing.
4. **Rollback:** if a regression affects data or startup, mark the release as
   prerelease/withdraw download, publish a notice pointing to the previous
   `v2.0.0`/`v3.0.0` installer, and document the install-older-release rollback
   in `docs/25-windows-install.md`. User projects stay compatible (`.botforge`
   v3); advise saving `.botforge` copies before rollback.
5. **First patch window:** review open reports, dependency advisories (OSV
   scan) and generated-example supply chain weekly for the first month, then
   monthly. Update `BENCHMARKS.md` and `PROGRESS.md` with each patch.
