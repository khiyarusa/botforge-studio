# Release checklist and regression policy

## Before every release (checklist)

- [ ] **CI green on Ubuntu:** docs/secret scan, frontend format/lint/typecheck/test/build, Rust fmt/clippy/test, generated Python/TypeScript/Rust example checks and three-language behavior parity.
- [ ] **Windows build green:** `.github/workflows/windows-build.yml` uploads the fresh `botforge-studio-windows-x64` artifact.
- [ ] **Version and notes:** version bumped per Semantic Versioning; `CHANGELOG.md`, `DECISIONS.md`, `PROGRESS.md` and `BENCHMARKS.md` updated. Every regression fix links to a regression test.
- [ ] **Project migration fixtures:** every released `.botforge` version (v1, v2, v3) opens, migrates with a backup, restores the backup and exports cleanly.
- [ ] **Quality gates:** fuzz tests (`apps/studio/src/quality/fuzz.test.ts`, `crates/ir/tests/fuzz.rs`) and performance budgets (`apps/studio/src/editor/performance.test.ts`) pass.
- [ ] **Secrets:** local/CI secret scan is clean; `.env.example` contains placeholders only; bug reports contain no tokens/chats/project blocks.
- [ ] **Docs and templates:** all `fixtures/templates/*.json` validate and export in all three languages; block catalog matches the catalog (90 blocks) and new blocks have examples.
- [ ] **Accessibility and RTL:** English/Persian locale parity, RTL snapshot, keyboard escape/focus return, high contrast and reduced motion checks pass.
- [ ] **Benchmarks:** startup, memory, export time, bundle/artifact size and 5,000-block timings recorded with trend vs the previous stage.
- [ ] **Rollback:** previous artifact and migration backups are available; release notes say how to restore an old project backup and report a bug.

## Regression policy

1. A known regression is never closed without a failing-then-passing regression test (unit, integration, fuzz or generated-export test).
2. New features must not bypass quality gates; if a gate fails, fix the cause instead of weakening the test or skipping the job.
3. Flaky tests are bugs: make them deterministic or fix the timing cause, never ignore them in CI.
4. Every bug report from the in-app button includes only settings and a user note with secrets scrubbed; reproducible reports become a test before the fix.
5. Security fixes and data migrations ship with a test that proves the old project/data still opens.

## چک‌لیست فارسی (خلاصه)

- [ ] CI اوبونتو و بیلد ویندوز سبز باشد و آرتیفکت تازه ساخته شود.
- [ ] نسخه، `CHANGELOG.md`، `DECISIONS.md`، `PROGRESS.md` و `BENCHMARKS.md` به‌روز باشند و هر رگرسیون تست برگشتی داشته باشد.
- [ ] فایل‌های نسخه‌های قبلی `.botforge` باز، مایگریشن و با پشتیبان بازیابی شوند.
- [ ] تست‌های فاز، کارایی ۵٬۰۰۰ بلوک و اسکن سکرت سبز باشند؛ گزارش باگ داخل اپ هیچ توکن یا محتوای پروژه‌ای ندارد.
- [ ] همه قالب‌ها در سه زبان معتبر و قابل خروجی باشند و کاتالوگ ۹۰ بلوک با کاتالوگ اپ بخواند.
- [ ] دسترسی‌پذیری، RTL فارسی، کنتراست و کاهش حرکت بررسی شده باشد.
- [ ] عددهای بنچمارک شروع، حافظه، زمان خروجی، اندازه بسته و ۵٬۰۰۰ بلوک با روند ثبت شده باشند.
- [ ] مسیر برگشت و آرتیفکت قبلی در دسترس باشد.

- [ ] **Bug management (v2):** `BUGLOG.md` updated for fixed bugs; error catalog covers new codes; fuzz/property/screenshot gates green.
- [ ] **Scratch-true UI (v2 stage 21):** 14 EN/FA light/dark screenshots regenerated and RTL/contrast tests green; beginner walkthrough script (`scripts/usability/walkthrough.mjs`) passes; 1,000-block drag benchmark (`scripts/bench/drag_benchmark.mjs`) meets the frame target and both Linux + Windows numbers are published; gentle sounds default off; reduced-motion respected.
- [ ] **Onboarding & mascot:** First 10 minutes tour is skippable/resumable, never touches real tokens/exports, and mascot reactions are non-blocking and dismissible.
- [ ] **Live tutorials & quests (v2 stage 22):** `TutorialsEN/FA` complete every lesson, quest and all gallery guided tours; timed EN/FA quest walkthrough is under 10 minutes and its report is attached; context hints have one-click fixes; 18 EN/FA screenshots updated.
- [ ] **Example gallery:** at least 20 complete bots open, remix and each has a working guided tour; new templates validate and export in Python, TypeScript and Rust.
- [ ] **Plugin SDK v2 & flexibility (v2 stage 23):** signed third-party sample installs from SDK docs (permission prompt, theme, tutorial pack, expanded export tested); v1 plugin deprecation notice shown; unknown/tampered signatures handled; IR/project golden migrations (v0 IR, v1/v2 projects) pass in TS and Rust.
- [ ] **Headless CLI & importers:** `pnpm cli -- validate/simulate/test/export` works without GUI; CLI exports byte-identical to GUI across Python/TypeScript/Rust; BotFather/aiogram/ZIP importers tested including safety scanning; workspace tabs and shared block libraries tested; 24 EN/FA screenshots updated.
- [ ] **Logic engine (v2 stage 24):** state-machine and block versions of the welcome flow behave identically in simulator conformance tests; all 13 new blocks have EN/FA text, tutorial snippets (`fixtures/tutorials/stage24-snippets.json`) and Python/TypeScript/Rust export parity (`fixtures/ir/stage24-logic.json`); virtual time travel and scenario errors/buttons tested; 30 EN/FA screenshots updated.
- [ ] **Export parity & runtime hardening (v2 stage 25):** 240-program conformance suite green on simulator + Python/TypeScript/Rust; load report (1k/10k wall/CPU/RSS) committed and CI artifact uploaded; graceful shutdown, webhook/polling failover, idempotent updates and queue backpressure verified; secret rotation guide reviewed; template pins/lockfiles/SBOMs/OSV scan green in CI; capability matrix test green.
- [ ] **Data, scale & multi-bot (v2 stage 26):** migration round-trip tests green on SQLite/PostgreSQL/MySQL; restore drill (`scripts/audit/restore_drill.mjs`) documented and green in CI; encrypted/scheduled backups tested; multi-bot profiles + OS-keychain secrets tested; analytics blocks/dashboard EN/FA with privacy checks; 38 EN/FA screenshots updated.
- [ ] **Accessibility & i18n deep pass (v2 stage 27):** keyboard-only welcome bot build (`scripts/a11y/keyboard_build.mjs`) passes; axe-core CI scan clean on EN/FA/AR/ES/DE screens; four community locales validated; mixed bidi and Jalali/Gregorian calendar tests green; plain-language audit/test green; colorblind palette contrast/symbol tests green; 46 screenshots updated.
- [ ] **Community & marketplace trust (v2 stage 28):** signed template/plugin verification and malware/obfuscation scanner tested; unsigned/unscanned packages require explicit trust before import/publish/install/use; reviews/ratings anti-spam and report/moderation queue tested; `docs/moderation-runbook.md` committed; lineage/license picker and GitHub showcase export tested; axe 17 screens green; 50 EN/FA screenshots updated.
- [x] **Release 2.0 (stage 29):** version 2.0.0 aligned in package/Tauri/Cargo/app; grid of Linux + Windows CI green; clean Windows runner silent install + onboarding/simulate/export smoke green; release 2.0 notes EN/FA + migration guide + launch checklist committed; GitHub Release v2.0.0 published with installer, executable, SHA256SUMS, demo GIF and key screenshots.
- [x] **Bot intelligence (v3 stage 31):** 5 new AI/memory blocks with EN/FA text/docs/snippets; `.env`-only keys + `BOTFORGE_AI_MAX_CALLS` cap tested in Python behavior; simulator/TS/Rust parity checks; AI memory designer UI EN/FA with axe/screenshot; 127 blocks; CI green.
- [x] **Commerce & payments (v3 stage 32):** exact minor-unit commerce engine tests (cents, coupons, stock, idempotent orders, webhook replay validation, invoices, subscriptions, analytics); Shop builder UI EN/FA with axe/screenshot; stage32 commerce fixture in capability matrix; CI green.
- [x] **Mini Apps pro (v3 stage 33):** themes/device previews, initData auth validation tests, offline cache helpers, idempotent in-app Telegram payments, EN/FA dialog + axe/screenshots; CI green.
- [x] **Channels & groups pro (v3 stage 34):** anti-spam/captcha/scheduled posts/quiz-poll/stats tests; EN/FA Channel ops dialog; stage34 channel fixture in capability matrix; axe 21 screens and screenshots; CI green.
- [x] **Multi-bot empire (v3 stage 35):** fleet roles/permissions, env-only bot profiles, cross-bot event routing, white-label validation, EN/FA Fleet dialog, axe/screenshots; CI green.
- [x] **Live Ops (v3 stage 36):** deploy/zero-downtime/rollback plans, health/alert evaluation, redacted log filtering and backup/restore plan tests green; docs updated; CI green.
- [x] **Flexibility engine (v3 stage 37):** custom block/escape hatch validation, framework registry, other-builder import and safe automation command parser tests green; docs updated; CI green.
- [x] **Accessibility & i18n deep (v3 stage 38):** fr/pt community locales audited, locale/date tests green, 24 axe screens and 64 screenshots updated; RTL/keyboard/plain-language gates green; CI green.
- [x] **Release 3.0 (v3 stage 39):** version 3.0.0 aligned in package/Tauri/Cargo/app/CLI/SBOM; 36 example SBOMs updated; Linux + Windows CI green; release notes EN/FA + migration 2.x→3.0 + launch checklist committed; GitHub Release v3.0.0 published (`release.yml` run 51098607799) with installer, executable, SHA256SUMS, demo GIF and screenshots; CI Linux/Windows run 51096443635/51096443657 green.
