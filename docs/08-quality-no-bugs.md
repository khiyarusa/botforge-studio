# کیفیت و شکار باگ

«بدون باگ» یعنی دروازه قابل سنجش: تست واحد و یکپارچه، تست رفتاری مشترک سه زبان، تست رابط، فازینگ IR و فایل پروژه، تست پروژه بزرگ و خراب، بنچمارک سرعت و حافظه و اندازه نصبی، و قانون اینکه رگرسیون بدون تست برگشتی بسته نمی‌شود. قابلیت جدید حق ندارد دروازه کیفیت را دور بزند.

## پیاده‌سازی مرحله ۱۲

- **هرم تست:** تست‌های واحد/مدل (IR، دیتابیس، اقتصاد، یادگیری، گزارش باگ)، تست‌های رابط (App، ویرایشگر، طراح دیتابیس، جریان درس، Export/BugReport)، تست‌های رفتاری تولیدشده در سه زبان و هم‌ارزی سه‌زبانه در CI اجرا می‌شوند. ۱۲۱ تست TS و ۴۶ تست Rust روی دروازه‌های محلی و CI سبز هستند.
- **فازینگ قطعی و سریع:** `apps/studio/src/quality/fuzz.test.ts` با PRNG قطعی ۳۰۰ فایل پروژه جهش‌یافته/بریده/تصادفی و ۳۰۰ IR تصادفی/جهش‌یافته را روی `parseProjectFileDetailed`، `loadProjectDocument`، `validateIrJson` و `migrateIrObject` می‌آزماید و ۲۴۰ ورودی تصادفی شبیه‌ساز/تبدیل workspace را اجرا می‌کند؛ هر خطا باید `ProjectFileError` با کد مجاز باشد یا گزارش ساختاریافته برگردد و هیچ استثنای پیش‌بینی‌نشده‌ای نباید بیرون بزند. `crates/ir/tests/fuzz.rs` همین کار را برای `validate_json` و `migrate_json` با ۷۵۰ ورودی تصادفی/جهش‌یافته در Rust انجام می‌دهد. فایل خراب ۲۰۰ کیلوبایتی در localStorage هم به خطای ساختاریافته تبدیل می‌شود.
- **پروژه‌های بزرگ و خراب:** تست کارایی ۵٬۰۰۰ بلوک بارگذاری/ذخیره/رفت‌وبرگشت و ۲۰٬۰۰۰ بررسی سوکت را با آستانه‌های ثابت می‌سنجد؛ تست رابط باز کردن فایل خراب پیام ساده نشان می‌دهد و فایل‌های ناقص اپ را نمی‌خوابانند.
- **گزارش باگ داخل اپ:** در پنل حرفه‌ای دکمه «گزارش باگ» دیالوگ امن باز می‌کند؛ کاربر چه شد را می‌نویسد و پیش‌نمایش گزارش شامل نسخه اپ، تنظیمات، تعداد پروژه‌ها، پلتفرم و یادداشت است. `scrubSecrets` الگوهای توکن/کلید/Bearer/رمز را با `[redacted]` جایگزین می‌کند و هیچ محتوای پروژه، چت یا فایل ارسال نمی‌شود. دکمه‌های کپی و دانلود گزارش متنی وجود دارد و با Escape/دکمه بستن، فوکوس به پنل حرفه‌ای برمی‌گردد.
- **چک‌لیست انتشار و سیاست رگرسیون:** `docs/24-release-checklist.md` شامل چک‌لیست انگلیسی/فارسی، شرط سبز بودن CI اوبونتو/ویندوز، مهاجرت نسخه‌های `.botforge`، اسکن سکرت، کارایی، دسترسی‌پذیری، بنچمارک و مسیر برگشت است. سیاست: رگرسیون بدون تست برگشتی بسته نمی‌شود؛ تست flaky باگ است و weaken کردن تست ممنوع است؛ رفع باگ‌های امنیتی/مهاجرت داده تست نگه‌داری قدیمی دارد.
- **بنچمارک و روند:** اعداد شروع/حافظه سه زبان، زمان خروجی CLI، اندازه باندل فرانت‌اند، آرتیفکت ویندوز و کارایی ۵٬۰۰۰ بلوک در `BENCHMARKS.md` با مقایسه با مراحل ۰۲/۰۵/۰۶ منتشر شد؛ اسکریپت بازتولید `scripts/bench/export_bench.py` اضافه شد.


## Stage 20 — permanent bug management
- `BUGLOG.md` tracks every fixed bug with severity, root cause, fix and regression test.
- Deep deterministic fuzz tests cover IR, project parser, block JSON import, template import and plugin manifests; nightly workflow runs 100k mutated inputs. Property tests prove random valid programs validate/simulate/export consistently and random invalid programs never crash.
- Error catalog (`apps/studio/src/errors/catalog.ts`) covers every error code with EN/FA message, cause, fix and one-click action; ErrorBoundary prevents raw stack screens.
- Autosave journal + atomic export writes + recovery notice protect against kill/crash; opt-in anonymous crash summaries and local bug bundle exclude project content and tokens.
- EN/FA RTL screenshot tests run in CI and baselines live in `docs/screenshots/`.

## Stage 21 — tests for the playful layer
- New tests: onboarding state machine (`onboarding.test.ts`), full UI tour flow/resume/skip/search-jump (`OnboardingFlow.test.tsx`), mascot/confetti/reduced-motion and progress creatures (`Mascot.test.tsx`), gentle sound opt-in/failure safety (`sound.test.ts`), pure magnetic alignment + culling (`canvas-feel.test.ts`), existing-block search (`canvas-feel.test.ts`), settings toggle and validation progress creature (`Stage21Settings.test.tsx`), first-export announcement only after save (`Stage21Export.test.tsx`), and clay radius/clay-shadow token guards in `@botforge/ui`.
- Visual regression runs 14 EN/FA light/dark screenshots with RTL assertions in CI (`scripts/screenshots/capture.mjs`); usability walkthrough and drag/load benchmark are separate CI steps with artifacts.
- Autosave journal, atomic export writes, fuzz/property gates and secret scanning from stage 20 remain green and untouched.

## Stage 22 — tutorial and quest quality gates
- Data integrity: `TutorialsEN/FA` drive every tutorial through the real UI; `tutorials.test.ts` verifies schema v1, EN/FA text presence, template focus blocks, tile uniqueness, all gallery/quest commands produce expected simulator replies, quest progress normalization/XP/badge idempotency, and all contextual hint action plans.
- Interaction safety: wrong command/block adaptation, one-click assist, contextual one-click fixes, remix flow and unchanged stage21 onboarding tests are covered in `QuestFlow.test.tsx`, `OnboardingFlow.test.tsx`, and `App.test.tsx`.
- Gallery additions (`admin-console`, `poll-maker`, `feedback-box`) are validated and exported in all three languages by the existing Rust core template loop, so no export parity gap slips in.
- Timed beginner walkthrough runs EN + FA in CI and publishes `docs/usability/stage-22-beginner-report.json`; 18 EN/FA light/dark screenshots cover gallery and quest screens.

## Stage 23 — plugin SDK v2, CLI, importers and workspace checks
- SDK v2 tests cover signed sample validation, tamper/unknown/unsigned signatures, v1 deprecation and v2-only rejections, network permission enforcement, theme contrast failures, value/statement macro expansion + simulator parity, registry persistence, permission prompts, theme CSS application, tutorial pack UI and trust-prompt EN/FA localization.
- Rust tests include `cli_conformance.rs` (core CLI validate equals GUI and export bytes identical to direct GUI core generation for Python/TypeScript/Rust), `sdk_v2_sample_plugin_expansion_validates_and_exports_in_all_languages`, and IR golden migration `migrations.rs` (v0→latest + future/invalid codes).
- Importers tests cover BotFather parsing/limits, aiogram regex safety/no execution/warnings, ZIP path traversal, size limits, secret scanner rejection, bad archives, valid template extraction and real dialog/file upload flows.
- Workspace tests cover tab normalization/persistence/switching/closing and block-library serialization, malformed storage normalization, real cross-workspace block stack copy/insert/delete.
- Project-file tests add golden v1 + v2 fixtures migrating forward to v3.

## Stage 24 — logic engine, state machine and validation checks
- State machine conformance: `apps/studio/src/statemachine/model.test.ts` compiles `fixtures/statemachine/welcome-flow.json` to valid IR and drives `/start`, button flows (including self-transitions and wrong-state buttons) through the simulator on both the compiled state machine and a hand-built block version, asserting identical messages, buttons and variables; scenario runner tests cover button payloads and expected errors.
- New block tests: simulator engine tests for try/catch + fallback + dead-letter, retry/backoff virtual time and failure propagation, delay/scheduled jobs/rate-limit/debounce virtual time boundaries, per-user lock re-entrancy, regex invalid-pattern safety, sanitizer and mask outputs; pure helper tests in `learning/validation-blocks.test.ts`; UI tests for state-machine and validation dialogs in EN and FA.
- Parity gates: `fixtures/ir/stage24-logic.json` covers all 13 new blocks; generated Python executes behavioral assertions plus its 7 unittest cases; generated TypeScript/Rust generator tests assert parity markers, and local export checks typecheck TS under strict mode and run `cargo clippy -D warnings` on generated Rust. Rust IR schema covers all 117 blocks.
- Persistence/regression: project-file round-trip covers optional `stateMachine` and scenario `expectError`/`button` fields; CLI simulate tests cover `--time` and stage-24 fixture behavior; learning test covers EN/FA snippets and explanations; screenshot matrix includes state-machine, validation toolbox and time-travel screens in EN/FA RTL.
- Dependency/security: `fflate` bumped to 0.8.3 (BL-012), `pnpm audit` = 0; repo audit clean.

## Stage 25 — parity, load and supply-chain quality gates
- Conformance: 240-program mega bot verified identically on simulator (studio test) and Python/TypeScript/Rust exports (`scripts/behavior/check_conformance_suite.mjs`, CI `rust-export`); generated example tests pass (Python 243, TypeScript 243, Rust 242).
- Suite totals: 262 TS tests (251 studio / 7 UI / 4 blocks) and 73 Rust tests; generated conformance examples pass unittest/node:test/cargo test.
- Load: `scripts/bench/load_test_bots.mjs` measures 1k/10k updates wall/CPU/RSS for all three generated bots (`docs/bench/load-report.json`), CI budget gates and artifact `load-report`.
- Queue/backpressure: `scripts/behavior/check_queue_backpressure.py` fake RESP server verifies dedupe, FIFO, `BOTFORGE_QUEUE_MAX` backpressure and offline fallback; generated tests cover RESP encode/parse.
- Supply chain: all 36 examples checked by `check_template_supply_chain.mjs` (minimal pins, lockfiles, SBOMs, lock-aware Dockerfiles) and OSV-scanned (`docs/bench/osv-scan-report.json`) with zero actionable vulnerabilities (BL-016); capability matrix test `crates/core/tests/capability_matrix.rs` enforces no silent block drops across all 117 blocks.
- Runtime regression tests: generator tests assert failover/shutdown/dedupe/backpressure markers in all three languages; secret rotation runbook in `docs/33-runtime-hardening.md`; existing fuzz/autosave/atomic-write/screenshot gates unchanged.

## Stage 26 — data, backup, multi-bot and analytics checks
- Migration round-trip tests cover SQLite/PostgreSQL/MySQL (types, rollback, seed SQL, sample data preservation; BL-017), destructive rollback blocking, and MySQL generator outputs in all three languages.
- Backup tests cover AES-256-GCM/PBKDF2 encryption, wrong/missing passphrase, wipe-and-restore of projects, merge/replace, schedule due/retention, restore drill, bot backup fetch/restore and UI dialogs EN/FA; automated CI drill `scripts/audit/restore_drill.mjs` decrypts a committed fixture and rejects wrong passphrases.
- Multi-bot profile/keychain tests prove secrets never enter localStorage and call only `bot_secret_*` invoke commands; generated bot tests cover admin restore round-trips.
- Analytics tests cover FNV-1a hashing (no raw ids/message text), event/funnel/DAU/error-rate semantics in simulator + exported Python behavior, TS/Rust codegen parity, dashboard UI EN/FA and learning snippets.

## Stage 27 — accessibility, i18n and keyboard-only evidence
- `scripts/a11y/keyboard_build.mjs` builds the welcome bot with keyboard only and verifies `/start → Welcome!` in saved IR; `scripts/a11y/axe_checks.mjs` scans 13 screens across EN/FA/AR/ES/DE with zero serious/critical violations; both run in CI with JSON reports in `docs/bench/`.
- Tests cover keyboard canvas helpers and UI (EN/FA), community locale validation/fallback, mixed-direction `<bdi>` rendering, Jalali/Gregorian formatting, colorblind palette contrast/symbols, settings controls and plain-language limits; workspace tab ARIA bug BL-018 and language button mismatch BL-019 fixed with regression evidence.
- All stage 26 backup/restore/autosave and export conformance tests remain green (299 TS tests, 77 Rust tests).

## Stage 28 — trust, reviews and showcase checks
- New tests: `community/trust.test.ts` (signatures, malware/obfuscation scanner, permission derivation, lineage/licenses, plugin install policy, review/rating anti-spam, reports/moderation, GitHub showcase ZIP/URL) and `community/trust-ui.test.tsx` (trust dialogs, signed/unsigned flows, rate-limited reviews, moderation block, license/lineage/GitHub export, signed plugin install). `CommunityView.test.tsx` and `packs-ui.test.tsx` prove no silent unsigned install.
- axe-core scans community gallery and trust dialog in EN/FA (17 screens total, 0 serious/critical); screenshot suite has 50 EN/FA images with RTL checks; budgets remain green.

