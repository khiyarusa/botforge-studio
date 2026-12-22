# BotForge Studio 2.0 — Launch Checklist & Post-release Monitoring

Executed on 22 December 2026. Release URL: https://github.com/khiyarusa/botforge-studio/releases/tag/v2.0.0
Linux CI run `50944773931`, Windows build run `50944773965`, Release workflow
run `50946151545`.

## Pre-release gates

- [x] **Version alignment:** `package.json`, `apps/studio/package.json`,
  `apps/studio/src-tauri/tauri.conf.json`, `Cargo.toml` workspace and
  `apps/studio/src/app-info.ts` all read `2.0.0` (unit test
  `quality/release.test.ts` enforces this).
- [x] **Changelog & release notes:** `CHANGELOG.md` updated;
  `docs/release-notes-2.0.md` EN/FA; `docs/migration-1-to-2.md` EN/FA.
- [x] **Full Linux CI green:** format, lint, typecheck, 315 TS tests, build
  budgets, 52 EN/FA screenshots, axe-core 17 screens, keyboard-only build,
  release smoke, Rust fmt/clippy/77 tests, generated Python/TS/Rust examples,
  conformance 240-program suite, load report, supply-chain/OSV, restore drill,
  locale/plain-language audits.
- [x] **Windows build green:** clean Windows runner builds the NSIS `2.0.0`
  installer, silent-installs into a clean folder, finds the installed exe, and
  runs the fresh onboarding/simulate/export smoke (`release-smoke-windows.json`).
- [x] **Performance budgets:** 5 chunks, entry 150,980 B gzip, total JS 487,690
  B gzip, CSS 22,661 B gzip, largest raw 829,304 B; numbers published in
  `BENCHMARKS.md`.
- [x] **Security scan:** secret scan clean; OSV 0 actionable vulnerabilities;
  SBOMs 36 examples; no private signing keys committed.
- [x] **Moderation runbook:** `docs/moderation-runbook.md` committed and
  pre-release review documented.
- [x] **Screenshots + demo GIF:** 52 PNGs in `docs/screenshots/`; animated
  `docs/release/demo.gif` (10 frames, EN/FA) built by
  `scripts/release/make_demo_gif.mjs`.

## Release execution

- [x] **Tag:** `v2.0.0` annotated tag pushed on commit `db3bf21`; release workflow run `50946151545` succeeded.
- [x] **Release workflow:** Windows job built `BotForge Studio_2.0.0_x64-setup.exe` (GitHub asset name `BotForge.Studio_2.0.0_x64-setup.exe`),
  hashes installer + executable into `SHA256SUMS.txt`, attaches release notes,
  migration guide, `demo.gif` and key screenshots, and publishes GitHub Release
  **BotForge Studio 2.0.0** (`v2.0.0`).
- [x] **Verify release assets:** installer (5,027,397 B, SHA-256 `826f64ba…d851c3c`), executable (9,420,288 B, SHA-256 `1088941c…a498568`), `SHA256SUMS.txt`, release notes, migration guide, `demo.gif` (372,014 B), 6 screenshots present; downloaded installer/exe hashes matched `SHA256SUMS.txt`.
- [x] **Download links:** `README.md`, `README.fa.md`, `site/index.html`,
  `docs/25-windows-install.md` point to 2.0.0 and the `v2.0.0` release.
- [x] **Docs evidence:** `PROGRESS.md` stage 29 section records CI runs,
  release workflow run ID, tag, release URL, checksums and asset list.

## Fresh Windows clean-install evidence

Automated (GitHub Actions clean `windows-latest` runner):

- [x] Silent NSIS install into a fresh temp folder succeeded on clean `windows-latest` runner; installed `botforge-studio.exe` exists (>1 MB).
- [x] Fresh smoke ran `scripts/release/release_smoke.mjs`: welcome onboarding
  template validates, simulates `/start` → `Welcome`, runs scenario tests, and
  exports Python, TypeScript and Rust with lockfiles/SBOM/tests.

Manual physical VM (Win10 + Win11) checklist for a maintainer with desktop
access (documented because this offline agent environment has no Windows VM):

- [ ] Install on fresh Windows 10 x64 without Python/Node/Rust; WebView2
  bootstraps if missing; Start menu shortcut works; SmartScreen guidance
  matches `docs/25-windows-install.md`.
- [ ] Home → **First 10 minutes** → onboarding opens; edit block; simulator
  `/start` shows welcome; **Export** builds Python/TypeScript/Rust.
- [ ] Same on fresh Windows 11 x64.
- [ ] Upgrade 1.0 → 2.0 keeps projects and migration backups; rollback installing
  1.0 keeps v3 projects openable.

## Post-release monitoring plan

1. **First 72 hours:** check GitHub Issues daily; triage every bug report within
   48 hours with labels `bug`/`regression`/`needs-info`; acknowledge security
   reports privately via GitHub Security Advisories and rotate any exposed
   token immediately.
2. **Crash and update signals:** opt-in crash reports (no project data/tokens)
   and update-check failures are reviewed weekly; feed recurring issues into
   `BUGLOG.md` with regression tests.
3. **Hotfix path:** branch from the release tag, fix with a regression test,
   bump patch version (`2.0.1`), run full CI + Windows build, push tag
   `v2.0.1`; release workflow publishes installer + checksums. Keep stable
   channel on finished releases; use prerelease tags (`v2.1.0-beta.1`) for Beta
   channel testing.
4. **Rollback:** if a regression affects data or startup, mark the release as
   prerelease/withdraw download, publish a notice pointing to the previous
   `v1.0.0`/`v2.0.0` installer, and document the install-older-release rollback
   in `docs/25-windows-install.md`. User projects stay compatible (`.botforge`
   v3); advise saving `.botforge` copies before rollback.
5. **First patch window:** review open reports, dependency advisories (OSV
   scan) and generated-example supply chain weekly for the first month, then
   monthly. Update `BENCHMARKS.md` and `PROGRESS.md` with each patch.
