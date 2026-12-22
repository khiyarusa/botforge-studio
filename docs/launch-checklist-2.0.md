# BotForge Studio 2.0 — Launch Checklist & Post-release Monitoring

Executed on 22 December 2026. Update the release run IDs/checksums here after
the `v2.0.0` tag workflow finishes and before marking the stage done.

## Pre-release gates

- [ ] **Version alignment:** `package.json`, `apps/studio/package.json`,
  `apps/studio/src-tauri/tauri.conf.json`, `Cargo.toml` workspace and
  `apps/studio/src/app-info.ts` all read `2.0.0` (unit test
  `quality/release.test.ts` enforces this).
- [ ] **Changelog & release notes:** `CHANGELOG.md` updated;
  `docs/release-notes-2.0.md` EN/FA; `docs/migration-1-to-2.md` EN/FA.
- [ ] **Full Linux CI green:** format, lint, typecheck, 315 TS tests, build
  budgets, 52 EN/FA screenshots, axe-core 17 screens, keyboard-only build,
  release smoke, Rust fmt/clippy/77 tests, generated Python/TS/Rust examples,
  conformance 240-program suite, load report, supply-chain/OSV, restore drill,
  locale/plain-language audits.
- [ ] **Windows build green:** clean Windows runner builds the NSIS `2.0.0`
  installer, silent-installs into a clean folder, finds the installed exe, and
  runs the fresh onboarding/simulate/export smoke (`release-smoke-windows.json`).
- [ ] **Performance budgets:** 5 chunks, entry 150,980 B gzip, total JS 487,690
  B gzip, CSS 22,661 B gzip, largest raw 829,304 B; numbers published in
  `BENCHMARKS.md`.
- [ ] **Security scan:** secret scan clean; OSV 0 actionable vulnerabilities;
  SBOMs 36 examples; no private signing keys committed.
- [ ] **Moderation runbook:** `docs/moderation-runbook.md` committed and
  pre-release review documented.
- [ ] **Screenshots + demo GIF:** 52 PNGs in `docs/screenshots/`; animated
  `docs/release/demo.gif` (10 frames, EN/FA) built by
  `scripts/release/make_demo_gif.mjs`.

## Release execution

- [ ] **Tag:** push `v2.0.0` (annotated tag) to trigger `.github/workflows/release.yml`.
- [ ] **Release workflow:** Windows job builds `BotForge Studio_2.0.0_x64-setup.exe`,
  hashes installer + executable into `SHA256SUMS.txt`, attaches release notes,
  migration guide, `demo.gif` and key screenshots, and publishes GitHub Release
  **BotForge Studio 2.0.0** (`v2.0.0`).
- [ ] **Verify release assets:** installer, executable, `SHA256SUMS.txt`,
  release notes, migration guide, `demo.gif`, screenshots present; checksums
  recomputed and matched.
- [ ] **Download links:** `README.md`, `README.fa.md`, `site/index.html`,
  `docs/25-windows-install.md` point to 2.0.0 and the `v2.0.0` release.
- [ ] **Docs evidence:** `PROGRESS.md` stage 29 section records CI runs,
  release workflow run ID, tag, release URL, checksums and asset list.

## Fresh Windows clean-install evidence

Automated (GitHub Actions clean `windows-latest` runner):

- [ ] Silent NSIS install into a fresh temp folder succeeds; installed
  `botforge-studio.exe` exists (>1 MB).
- [ ] Fresh smoke runs `scripts/release/release_smoke.mjs`: welcome onboarding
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
