# BotForge Studio 6.0.0 — Real-artifact verification checklist

Date: 24 December 2026 · release commit `dfa7a39` · tag `v6.0.0` · unsigned (honest limitations below)

| Check | Result | Evidence |
|---|---|---|
| Version aligned at 6.0.0 | pass | package.json, apps/studio/package.json, tauri.conf.json, Cargo.toml, Cargo.lock workspace crates, app-info stage 69, CLI, crate contract tests, 36 SBOM tools; `quality/release.test.ts` |
| Home ≤3 choices / new project ≤3 primary choices | pass | `docs/bench/v6-beginner-flow.json`: EN+FA homeChoices 3, visibleGoals 3, allGoals 6 |
| Add/run a bot, first working bot timed | pass | `beginner_flow.mjs`: EN 4.7s, FA 3.1s (target 180s), `/shop` reply `Choose an item:` |
| Canvas ≥85% of editing area, fa+en | pass | `docs/bench/v6-canvas-share.json`: 24/24, min 89.85% |
| Real v6 shell screenshots fa/en light/dark | pass | `docs/screenshots/v6-shell/` (8), `docs/screenshots/v6-text-layout/` (16), `docs/screenshots/v6-about/` (4), matrix 360 baselines |
| Vertical-letter text guard + matrix | pass | `docs/bench/v6-text-layout-guard.json`: 40 screens, 0 violations; `docs/bench/v6-text-layout-matrix.json`: 360 shots, 0 DOM issues, 0 diffs |
| Reduced motion + accessibility | pass | `docs/screenshots/v6-motion/` 20 checks, axe 30 screens 0 blocking (`docs/bench/a11y-report.json`), scale 125/150 reports, keyboard build CI gate |
| DatabaseDesigner visual schema → migrations → bot runs | pass | `docs/bench/v6-database-e2e.json`: visual notes table/migration, score-game template, Python tests, Python/TS/Rust identical migrations and fake-Telegram tests; CI language jobs run the generated tests |
| Creator corner exact and only in About | pass | `docs/screenshots/v6-about/` report (4/4) asserts `Amin · Telegram @mozrd` once, last in About, ≤12px |
| v5 project opens unchanged | pass | project format v3 / IR v5 compatibility tests in `quality/release.test.ts` and `quality/v5-ir-v5.test.ts` |
| Copy ban-list gate | pass | 19 rules, locales + READMEs, self-test planted phrases all caught |
| Release smoke + clean-machine export instructions | pass | `docs/bench/release-smoke-report.json`, `docs/bench/v6-clean-machine-report.json`; release workflow ran both again |
| Linux CI on release commit | pass | CI run `51680975330` on `dfa7a39`, all jobs green (after cancelling one stuck apt runner and rerunning the Rust job) |
| Windows build/install/launch/upgrade/uninstall | pass | Windows build run `51680975307` on `dfa7a39`: NSIS build, clean silent install, installed app launch smoke, reinstall/upgrade, uninstall |
| Installer + exe checksum verification | pass | Release workflow `51683745875` published tag `v6.0.0`; downloaded assets verified with `sha256sum -c SHA256SUMS.txt` (both OK) |
| Signing status | unsigned | No code-signing certificate/secret exists in repo or CI; SmartScreen guidance in notes/site/install guide; no fake signing claimed |

## Known limits

- Installer and updater are unsigned until the owner supplies a Windows code-signing
  certificate; this is the same honest limitation as 5.0.
- Windows UI launch smoke runs on the GitHub Windows runner, not a physical
  laptop; clean install/reinstall/uninstall and headless flows are automated.
- Remote AI/community features need internet and degrade gracefully offline;
  core editing, simulation, exports and database migrations work offline.
