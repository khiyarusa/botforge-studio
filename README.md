# BotForge Studio

[![Release 6.0.0](https://img.shields.io/github/v/release/khiyarusa/botforge-studio)](https://github.com/khiyarusa/botforge-studio/releases/tag/v6.0.0) [![CI](https://github.com/khiyarusa/botforge-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/khiyarusa/botforge-studio/actions/workflows/ci.yml)

[فارسی](README.fa.md) · English (primary)

BotForge Studio is a Windows app for building Telegram bots with blocks. You drag blocks, test the bot in a built-in simulator, and export Python, TypeScript or Rust you can run yourself. It is open source and works offline.

## Non-negotiable principles
1. **Real power.** No low ceiling: groups, channels, shops, payments, games, databases, AI, APIs, Mini Apps, automation, multi-bot and multi-tenant systems.
2. **Cute, simple menus.** The simple mode is never cluttered. Depth lives behind a clear **Advanced** toggle — hidden, never removed.
3. **Bug-free by construction, not by slogan.** Typed sockets, a versioned IR, a built-in simulator, shared behavioral tests across all three export languages, fuzzing and CI quality gates.
4. **English first, Persian fully at home.** Complete RTL Persian UI with proper fonts (Vazirmatn, IBM Plex Sans Arabic, Noto Naskh Arabic), Persian numerals option and Jalali calendar support.
5. **Your code is yours.** Single-file or multi-file export, your database, your hosting, readable generated code a human can continue.

## Download for Windows (version 6.0)

1. Open the [download page](site/index.html) or [GitHub Releases](https://github.com/khiyarusa/botforge-studio/releases/latest).
2. Download `BotForge.Studio_6.0.0_x64-setup.exe` (and `SHA256SUMS.txt` if you want to verify it).
3. Run the NSIS installer — it installs for the current user without Administrator and installs WebView2 automatically when missing. Unsigned builds may show SmartScreen: choose **More info → Run anyway**; the hash can be checked against `SHA256SUMS.txt`.
4. **Advanced → Updates → Check for updates** checks GitHub Releases and links to the newest installer; upgrades keep local projects and migration backups intact. Old v1–v5 `.botforge` files open in v6 with a backup and restore button.

See [docs/25-windows-install.md](docs/25-windows-install.md), [docs/release-notes-6.0.md](docs/release-notes-6.0.md) and [docs/migration-5-to-6.md](docs/migration-5-to-6.md) for install, SmartScreen, update channels, rollback and migration details.

## Start here in 6.0 (beginner-first)

1. Open the app and press **Make a bot** (the only big action).
2. Follow **Learn → Your first bot in 5 minutes** — create, reply to `/start`, test in the simulator, then export. Hints appear if you get stuck; **Do it for me** is one click away.
3. In **Export**, choose *Run on my computer*. The folder includes `README-BEGINNER.md` (English + Persian) explaining every file, 3 run steps, how to stop and where the token goes; press **Run my bot** to check the runtime without a terminal.
4. Stuck on a red check? Press **Fix it** — validation says what happened, why, and repairs simple problems for you.

V6 docs: [release notes 6.0](docs/release-notes-6.0.md) · [migration 5.x → 6.0](docs/migration-5-to-6.md) · [proper tutorials](docs/47-proper-tutorials.md) · [export clarity](docs/48-export-clarity.md) · [human errors + fix-it](docs/52-human-errors-fixit.md) · [v6 screenshots](docs/screenshots/v6-text-layout/).

## How work is organized
The project is built in numbered stages in [docs/stages](docs/stages). Continuous autonomous mode is the default: when every acceptance criterion, quality gate and CI check for a stage is green, the agent records the report in [PROGRESS.md](PROGRESS.md), commits, pushes, and starts the next stage automatically. Stages stay separate checkpoints and are never merged or skipped. The agent stops to ask the owner only on a real blocker, an irreversible choice, a needed secret/account, a direction change, or when all stages are complete. See [AGENTS.md](AGENTS.md).

## Quick start (development)

### Prerequisites
- **Node.js 22+** and **Corepack** (enables the pinned pnpm version automatically)
- **Rust stable** with `rustfmt` and `clippy` (`rustup toolchain install stable --component rustfmt --component clippy`)
- **Windows 10/11 desktop build:** WebView2 Runtime (preinstalled on Windows 11), Visual Studio Build Tools with the **Desktop development with C++** workload, and the Rust **MSVC** toolchain
- **Linux desktop build:** WebKitGTK 4.1, GTK 3, Ayatana AppIndicator, librsvg and patchelf development packages

The workspace layout is:
- `apps/studio` — React + TypeScript + Vite frontend and the Tauri 2 shell in `apps/studio/src-tauri`
- `crates/core`, `crates/ir`, `crates/export-common`, `crates/codegen-python`, `crates/codegen-typescript`, `crates/codegen-rust` — Rust workspace crates
- `packages/ui`, `packages/blocks` — shared frontend packages
- `examples`, `docs` — examples and documentation

### Install and run
Run these commands from the repository root:

```bash
corepack enable
pnpm install
pnpm dev          # frontend only at http://127.0.0.1:1420
pnpm tauri dev    # opens the desktop window (requires the desktop toolchain)
```

### Build
```bash
pnpm build        # builds the frontend into apps/studio/dist
pnpm tauri build  # builds the desktop installer/bundle for the current OS
```

Windows builds are also produced in GitHub Actions by the `Windows build` workflow, which uploads `botforge-studio.exe` as an artifact. Heavy and Windows builds always run in GitHub Actions on the 2 GB dev server.
On Ubuntu/Debian, install the Linux Tauri prerequisites with:

```bash
sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev patchelf
```

### Using the block editor
- Create a project from **New project** on the home page, or pick a ready template (Welcome, Shop, Support, Group guardian, Channel planner, Booking, Contest, Score game, Quiz game, Shop store, AI assistant, API hub, Discord alerts, JSON automation, 2D sprite game, Mini app game). Templates are built from real blocks and validate before you edit them.
- **Learn** opens a six-lesson interactive path: first bot in 15 minutes, group guardian, database, games, shop and publishing. Starting a lesson creates a real project from its template and shows a guided coach with step-by-step instructions, focused-block highlighting, tips, progress dots and a badge at the end. Progress is saved locally (`botforge.learning-progress.v1`) so **Continue lesson** resumes the exact step and project after closing the app. Every lesson has a clear next step and the final badge celebrates finishing the whole path.
- **Examples** (Echo bot, Daily reminder, Mini shop) are real block projects stored in `fixtures/templates/`; one click turns any example into an editable project in the editor.
- **Templates → Open community gallery** shows curated community templates with 1–5 star ratings, lets you share your own project as a scanned `botforge.template.v1` file, import shared templates/plugins, and preview monthly showcase challenges. The scanner blocks secrets, scripts, private URLs, dangerous blocks, oversized or invalid IR before anything is published or added; local shares/ratings live in `localStorage`.
- **AI copilot** (sparkles in the editor toolbar) turns plain English or Persian into blocks using a fully offline, validated planner; the suggestion preview changes nothing until you press **Apply blocks**, which first saves a backup version in History. An optional OpenAI-compatible online mode keeps its API key only in the OS keychain (Windows Credential Manager / macOS Keychain); all offline features work without internet or keys.
- **History & comments** (clock icon in the toolbar) stores up to 20 versions locally with auto/manual labels, shows visual Added/Removed/Changed diffs, asks for confirmation before restoring and always saves a backup first, and supports block comments with resolve/reopen/delete.
- **Deploy** (header button) opens the publish wizard: choose local, Docker, VPS (systemd) or a PaaS blueprint (Render, Railway, Fly.io), language and polling/webhook, then generate a bundle with `DEPLOY.md`, `deploy/env.production.example`, backup script, Dockerfile/compose/systemd/PaaS configs and manifest. A token/webhook wizard live-checks `getMe`, `getWebhookInfo` and optional `setWebhook` while keeping the token only in memory (never stored in projects, localStorage, exports or logs), and can verify the deployed `/health` endpoint. Every generated bot now includes structured JSON logs, error counters with token redaction, Prometheus `/metrics`, `/health`, a built-in `/admin` web panel and token-protected admin APIs for stats (users, subscribers, orders, revenue), segmented resumable broadcasts (`all`, `users`, `admins`, `subscribers`, `tag:<tag>`) and JSON backup downloads; see [docs/14-deployment-observability.md](docs/14-deployment-observability.md).
- **Bug management & audit (stage 20 / v2):** a permanent BUGLOG, central EN/FA error catalog with cause + one-click fix actions, an ErrorBoundary that never shows raw stacks, write-ahead autosave journal + atomic export writes with recovery notice, opt-in anonymous crash summaries + local bug-bundle JSON download, deep deterministic fuzzing with a nightly 100k-input workflow, property tests, and EN/FA RTL screenshot tests committed under `docs/screenshots/`. See `docs/audit/stage-20-audit.md` and `BUGLOG.md`.
- **Scratch-true UI/UX (stage 21 / v2):** claymorphism tokens (16–28px radii, layered shadows) with polished dark mode, block snap-glow/lift/connect animations, magnetic alignment, optional gentle sounds (off by default in Advanced), block search that jumps to existing blocks, viewport culling for 1,000–5,000-block canvases, a non-blocking reduced-motion-aware mascot (celebrate/hint/worry), progress creatures instead of spinners, first-export confetti, and a skippable/resumable **First 10 minutes** tour (template → rename → break safely → fix → simulate → export). 14 EN/FA light/dark screenshots, the beginner walkthrough and the 1,000-block drag benchmark run in CI; see `docs/usability/stage-21-usability.md`, `BENCHMARKS.md` and `docs/screenshots/`.
- **Accessibility & i18n deep (stage 38 / v3):** two additional community locales (Français, Português; now 8 UI languages), locale/date/number handling, 64 EN/FA/community screenshots and 24-screen axe coverage while preserving keyboard canvas, screen-reader live regions, reduced motion, high contrast, colorblind palettes, RTL proof and plain-language gates. See `docs/45-accessibility-i18n-v3.md`.
- **Flexibility engine (stage 37 / v3):** custom block definition validation + safe template rendering, typed code escape hatches with allowlisted imports/forbidden-pattern checks, preview export-framework registry, other-builder workflow import mapping and a traversal-safe studio automation command parser. See `docs/44-flexibility-engine.md`.
- **Live Ops (stage 36 / v3):** deploy target validation and reversible plans (VPS/Docker/serverless), zero-downtime rolling rollout with rollback command, weighted health evaluation, alert rule evaluation, secret-redacting log filtering and encrypted backup/restore/rollback plans. See `docs/43-live-ops.md`.
- **Multi-bot empire (stage 35 / v3):** fleet of up to 20 bot profiles (env-only token names, shared database ids), role-based team permissions (owner/admin/builder/viewer), validated cross-bot event routes with payload truncation, white-label studio name/accent/HTTPS support URL and the EN/FA Fleet & team dialog. See `docs/42-multi-bot-fleet.md`.
- **Channels & groups pro (stage 34 / v3):** anti-spam rules (words/links/duplicates/flood), expiring one-time captcha welcome flows, scheduled posts with due publishing, quiz/poll scoring, channel statistics and the EN/FA **Channels & groups ops** dialog; stage34 channel fixture in capability matrix. See `docs/41-channels-groups-pro.md`.
- **Mini Apps pro (stage 33 / v3):** four preview themes, phone/tablet/desktop previews in the Mini App designer, Telegram `initData` HMAC-SHA256 validation with expiry/tamper tests, offline cache helpers and exact minor-unit idempotent in-app Telegram payment orders. See `docs/40-miniapps-pro.md`.
- **Commerce & payments (stage 32 / v3):** exact minor-unit commerce engine (children safe integer cents, `parseMajorToMinor`, coupons, stock, idempotent orders, payment webhook replay/dedupe, invoices, month-clamped subscriptions, sales analytics) + visual **Shop builder** dialog in EN/FA; stage32 commerce fixture in capability matrix. See `docs/39-commerce-payments.md`.
- **Bot intelligence (stage 31 / v3):** five new visual AI/memory blocks (`ai_rag_answer`, `ai_moderate`, `ai_intent`, `memory_save`, `memory_recall`) with EN/FA docs/snippets, local fallbacks and per-user `memory:<user>:<key>` storage; visual **AI memory designer** in the editor toolbar; `.env`-only credentials with `BOTFORGE_AI_MAX_CALLS` (default 40) cost caps across Python/TypeScript/Rust; simulator + generated Python behavior + TS/Rust codegen tests. Toolbox now 127 blocks. See `docs/38-bot-intelligence.md`.
- **Deep audit & hardening II (stage 30 / v3):** repeatable offline deep audit (`scripts/audit/deep_audit.mjs` + `docs/bench/deep-audit-report.json`) enforcing BUGLOG P0/P1 zero, 36 SBOMs/lockfile inventory, nightly fuzz wiring and budget/report gates; expanded deterministic fuzz/property/crash-safety suite (`fuzz-stage30.test.ts`) over mutated projects, templates, plugins, databases, settings, corrupt localStorage and review/rating invariants. See `docs/37-v3-deep-audit.md`.
- **Release 5.0.0 (stage 39):** Windows installer `BotForge.Studio_6.0.0_x64-setup.exe` with SHA-256 checksums, Stable/Beta update channels with documented rollback, EN/FA release notes and 2.x→3.0 migration guide, launch checklist and post-release monitoring plan, animated demo GIF, and 359-test / 24-screen axe / 64-screenshot release gates. See `docs/release-notes-3.0.md`, `docs/migration-2-to-3.md` and `docs/launch-checklist-3.0.md`.
- **Release 2.0.0 (stage 29):** Windows installer `BotForge Studio_2.0.0_x64-setup.exe` with SHA-256 checksums, Stable/Beta update channels with documented rollback, EN/FA release notes and 1.x→2.0 migration guide, launch checklist and post-release monitoring plan, animated demo GIF, and 315-test / 17-screen axe / 50-screenshot release gates. See `docs/release-notes-2.0.md`, `docs/migration-1-to-2.md` and `docs/launch-checklist-2.0.md`.
- **Community & marketplace trust (stage 28 / v2):** signed template/plugin verification (ECDSA P-256 trusted keys + signed fixture), expanded malware/obfuscation scanner, mandatory pre-install/use trust dialog with scan result, signature status and derived permissions (unsigned packages require explicit trust), anti-spam reviews and rating bursts, report/moderation queue with hide/block actions and committed **moderation runbook**, remix lineage credit + plain-language license picker (MIT/Apache/CC BY), featured monthly spotlight and one-click **Export to GitHub** showcase ZIP + issue link. See `docs/36-community-marketplace-trust.md` and `docs/moderation-runbook.md`.
- **Accessibility & i18n deep pass (stage 27 / v2):** **keyboard canvas** (add, edit fields, connect, disconnect, delete and navigate blocks with Tab/Enter/arrows + live-region announcements), skip-to-canvas, solid focus/high-contrast/reduced-motion behavior, **color-safe block colors** with family symbols, **four community UI languages** (Español, Deutsch, Türkçe, العربية with English fallback), RTL/LTR mixed-content isolation, **Jalali + Gregorian calendar** setting with live preview, 46 EN/FA/community screenshots, CI **axe-core** checks and an automated keyboard-only welcome-bot build. See `docs/35-accessibility-i18n-deep.md`.
- **Data, scale & multi-bot (stage 26 / v2):** visual **migration designer** with live schema diff, rollback safety, safe rollback and seed-data SQL for SQLite/PostgreSQL/MySQL; **Backup center** with AES-256-GCM/PBKDF2 encrypted project backups, merge/replace restore, bot data backup/restore via admin API (`/admin/api/restore`), scheduled backups (newest 3 local) and automated restore drill (`scripts/audit/restore_drill.mjs`); multi-bot **profiles** per project with per-bot secrets stored only in the OS keychain; privacy-first **analytics blocks** (`analytics_track`, `analytics_funnel`, `analytics_count`, `analytics_dau`, `analytics_error_rate`) with one-way hashed user ids, self-hosted admin analytics cards and a studio **analytics dashboard** (DAU, event bars, funnel drop-off, error rate). See `docs/34-data-scale-multibot.md` and `docs/restore-drill.md`.
- **Export parity & runtime hardening (stage 25 / v2):** a 240-program conformance suite runs identically on the studio simulator and generated Python, TypeScript and Rust bots in CI; load tests publish wall/CPU/RSS for 1k and 10k synthetic updates; generated bots support `BOTFORGE_TRANSPORT` override, webhook→polling failover, graceful SIGINT/SIGTERM shutdown, 24h bounded duplicate-update suppression and `BOTFORGE_QUEUE_MAX` Redis backpressure with direct-processing fallback; lazy shells respect `BOTFORGE_QUEUE_MAX`; lockfiles (`requirements.lock`, `package-lock.json`, tailored `Cargo.lock --locked`), CycloneDX 1.5 SBOMs, minimal pinned dependencies and an OSV template vulnerability scan run in CI; secret rotation runbook in `docs/33-runtime-hardening.md`.
- **Logic engine upgrade (stage 24 / v2):** visual **state-machine designer** compiles conversation states and transitions to normal validated IR blocks (conformance-tested to behave identically to the block version), plus error-handling blocks (`try_catch`, `retry_backoff`, `fallback_reply`, `dead_letter`), async/time-travel blocks (`delay_ms`, `schedule_job`, `rate_limit`, `debounce`, `per_user_lock`) with a virtual clock in the simulator, testing blocks (`assert_condition`) with scenario errors/button payloads and **Run all scenarios**, and data-validation blocks (`regex_matches`, `text_sanitize`, `text_mask`) with a live **Validation toolbox** (regex builder presets, sanitizer and input-mask examples). All 13 new blocks have EN/FA text, tutorial snippets and Python/TypeScript/Rust export parity; see `docs/32-logic-engine.md`.
- **Plugin SDK v2, headless CLI, importers & workspace tabs (stage 23 / v2):** signed ECDSA v2 plugin packages with declarative value blocks, WCAG-checked themes, tutorial packs, `network` permission prompts and a v1 deprecation policy (`docs/plugin-sdk-v2.md`, sample `fixtures/packs/example-plugin-v2.json`); a headless `pnpm cli -- validate|simulate|test|export` that uses the real studio logic and exports byte-identically to the GUI via the Rust core; importers for BotFather command lists, best-effort aiogram Python skeletons and safety-scanned template ZIPs; persistent multi-project workspace tabs and shared block libraries for copying block stacks between projects; golden IR/project migrations from v0 IR and v1/v2 `.botforge` files. See `docs/31-flexibility-cli-importers.md` and `docs/plugin-sdk-v2.md`.
- **Live tutorials, quests & gallery (stage 22 / v2):** versioned EN/FA tutorial data (`fixtures/tutorials/tutorials.v1.json`), interactive guided tours that highlight real UI, wait for the real simulator/canvas action and adapt to wrong tries; three quests with XP, badges and a progress map; contextual mascot hints with one-click fixes (add a start block, connect a missing socket, auto-fix a field, add a helper after a wrong connection); and a 22-bot example gallery where every bot can be tried, remixed and comes with its own guided tour. Every lesson, quest and gallery tour completes in automated EN/FA UI tests and timed walkthroughs; see `docs/07-tutorials.md`, `docs/usability/stage-22-beginner.md` and `docs/screenshots/`.
- **Performance & scale (stage 19):** the editor handles 5,000 blocks in ~410 ms and 10,000 blocks in ~445 ms (headless budgets in CI), Vite splits Blockly/React/locales so the main entry is ~80 KB gzip, Rust core caches unchanged exports by content hash, and generated bots support an optional Redis update queue (`BOTFORGE_REDIS_URL`, `BOTFORGE_WORKERS`, dedup + FIFO + graceful fallback) with `redis:7-alpine` in Docker compose bundles. Budget scripts run in CI and numbers live in [BENCHMARKS.md](BENCHMARKS.md) and [docs/12-performance-and-ci.md](docs/12-performance-and-ci.md).
- **Mini app** (header button) opens the visual Mini App designer: title, heading, accent color, round time (5–120s), points per tap, button labels and leaderboard size, with a live sandboxed offline preview. Exports include `miniapp/index.html`, a self-contained HTML5 coin game with a local leaderboard and `Telegram.WebApp.sendData` score submission; `send_mini_app`, `event_mini_app` and `mini_app_score` connect it to Python, TypeScript and Rust bots with strict HTTPS URL checks, `web_app_data`-only origin gating and payload/score validation (malformed or out-of-range scores become 0). No bot token ever enters the mini app; see [docs/29-mini-apps-widgets.md](docs/29-mini-apps-widgets.md).
- **Advanced → Packs & plugins** lists the built-in Discord, Automation & API and 2D game packs and installs community `botforge.plugin.v1` JSON plugins. Plugins can only add safe declarative statement macros built from core blocks — no custom code runs; broken or unsafe plugins are rejected with a plain explanation, never crashing the studio. Built-in packs join old projects without changing any old block id or behavior.
- **Advanced → Updates** shows the current version, checks GitHub Releases safely (offline failure shows a calm message and manual download link) and never touches your projects. **Advanced → Report a bug** opens a private diagnostic report (app version, settings, project count, user note) with secrets automatically scrubbed. Nothing from your project blocks, chats or tokens is included; copy or download the text and attach it to an issue.
- **Explain** buttons sit on blocks (toolbar, selected-block bar, search results and lesson focus cards), on every **Project check** error and on every export setting. Each block explanation includes what it does, a real example sentence, a common mistake, clickable related blocks and a category mini lesson, all in English and Persian.
- Drag blocks from the colored toolbox or search with plain words in English or Persian. The toolbox now has 127 blocks: the core blocks, the Telegram mega pack, database blocks, game economy blocks, shop blocks, API/internet blocks, AI blocks and extension-pack blocks (Discord webhooks/embeds, JSON automation, 2D scene/sprites/collision/score). Search results are added at the center of the canvas.
- Round value sockets are typed (text, number, true/false, user, message, list, table). Wrong pieces refuse to connect and show a plain-language explanation with the right fix.
- Dangerous blocks (`ban_user`, `broadcast_message`, `set_role`, `db_clear`) ask for a clear confirmation before they are kept, and projects containing them show a friendly caution banner.
- The toolbar has undo, redo, zoom in/out and fit. Open **Advanced → Show power tools** to reveal duplicate/copy, group & collapse, expand, tidy up and the workspace minimap.
- Game and shop templates use the simulator economy panel (coins, XP, level, lives, bag) and give a fake player a safe way to test leaderboards and purchases without a token.
- **Database** opens the visual database designer: add tables and columns, pick types, primary/unique keys, add one-to-many or many-to-many relationships, edit sample rows, watch safe migrations grow, back up/restore the design, and get a clear warning before removing a table or column. SQLite is the default; PostgreSQL migration SQL is generated when selected. Every applied change creates an additive migration so existing rows are kept.
- Work autosaves locally and flushes before the tab hides or closes. **Save file** downloads a versioned `.botforge` project; **Open file** imports one and explains broken files in plain language.

### Check and test safely
- The **Project check** card validates the versioned IR and explains every issue in English and Persian: what happened, where it is and how to fix it. Click an issue to jump to and highlight its block.
- The **Try your bot** simulator is a pretend chat with a fake user, optional test group/admin switch, buttons, live variables/tables and step-by-step execution that lights up the active block. No real token or network is used.
- The **Scenario tests** card lets you write "send this, the bot should reply with that" steps, run them in the app and keeps them in the project.
- `.botforge` version 3 stores the versioned IR (including the database schema and migrations), scenarios and editor workspace. Older v1/v2 files open through a migration with an automatic backup and a restore button.

### Exporting your bot (Python, TypeScript & Rust)
- Open **Export** in the editor and choose **Python (aiogram 3)**, **TypeScript (grammY)** or **Rust (teloxide)**. All three share the same options: single-file or multi-file (package or flat folder), polling or webhook, optional Docker files, README language (English, Persian or both) and code comment language.
- **Preview files** validates the project with the Rust core first — broken projects never reach export — then shows the generated file tree and lets you inspect each file. **Save to folder** writes into a new or empty folder only and never overwrites existing files.
- The **Block compatibility** table inside the export panel lists every block and which language supports it. All three languages support all 104 blocks, and any future gap is shown openly, never silently dropped.
- Generated bots also include a built-in ops layer: structured JSON logs, `/health`, `/metrics` (Prometheus text), `/admin` web panel and `Authorization: Bearer $BOTFORGE_ADMIN_TOKEN` protected `/admin/api/stats`, `/admin/api/broadcast` and `/admin/api/backup`. Set `BOTFORGE_ADMIN_TOKEN` and `BOTFORGE_ADMIN_PORT` (or `PORT` for polling; webhook serves ops on its own port); see [docs/14-deployment-observability.md](docs/14-deployment-observability.md).
- Generated Python projects use **aiogram 3.34.0**; generated TypeScript projects use **grammY 1.48.0** with **strict** TypeScript, ESM/NodeNext and `node:test`; generated Rust projects use **teloxide 0.17.0** with Tokio, typed errors (`BotError`), logging via `env_logger`, `.env` settings and readable `Logic`/`Transport` code without macro soup. All three load secrets only from `.env`, include `.env.example` with placeholders, run scripts (`.sh`/`.bat`), a bilingual README (with step-by-step Windows setup for Rust) and behavior tests with a fake Telegram transport that need no token or network.
- The stage 07 blocks are implemented in all three adapters too: media, reply keyboards, edit/delete/pin, channel posts, queued/approved/scheduled content, subscriber broadcasts and group moderation. Scheduled events (`event_schedule`) run in the background when the numeric `BOTFORGE_ADMIN_CHAT_ID` is set in `.env`; `[photo]`, `[file]`, `[join]`, `[reaction] <emoji>`, `[poll]` and `[schedule:<every>]` are the shared simulator triggers that adapters send to the logic. The full block catalog with a real example for every block lives in [docs/03-block-catalog.md](docs/03-block-catalog.md).
- Database-aware projects export `migrations/*.sql`, an embedded migration runner and a database layer in all three languages (SQLite via `sqlite3`, Node `node:sqlite`, and bundled `rusqlite`; `BOTFORGE_DB_PATH` defaults to `botforge.db`). Generated tests prove that applying an `ADD COLUMN` migration after inserting a legacy row keeps the row and adds the column, plus save/update/find/delete/count/sort/rank/clear behavior. PostgreSQL projects emit PostgreSQL-typed migration SQL (`DOUBLE PRECISION`, `TIMESTAMP`, `BOOLEAN`).
- Game economy and shop projects add a generated economy migration (`wallets`, `inventory`, `reward_claims`, `orders`). Rewards are idempotent per player/claim and per day, and purchases use an immediate database transaction so insufficient coins can never go negative or double-spend. Generated tests in all three languages prove reward replay safety, double-spend protection, bag removal limits, level calculation, receipts, payment status and sales reports.
- API/AI/email projects keep every key in `.env` only. Blocks store environment variable names, `.env.example` has placeholders only, and validation rejects secret-looking headers. If an external service is down the bot returns a safe fallback or friendly `api_error`; tests run offline with `BOTFORGE_OFFLINE=1`.
- Golden examples live in [examples/python/welcome-single](examples/python/welcome-single), [examples/python/welcome-multi](examples/python/welcome-multi), [examples/typescript/welcome-single](examples/typescript/welcome-single), [examples/typescript/welcome-multi](examples/typescript/welcome-multi), [examples/rust/welcome-single](examples/rust/welcome-single) and [examples/rust/welcome-multi](examples/rust/welcome-multi), plus the database-driven [examples/python/score-game](examples/python/score-game), [examples/typescript/score-game](examples/typescript/score-game), [examples/rust/score-game](examples/rust/score-game), and the stage 09 game/shop examples [examples/python/quiz-game](examples/python/quiz-game), [examples/python/shop-store](examples/python/shop-store), [examples/typescript/quiz-game](examples/typescript/quiz-game), [examples/typescript/shop-store](examples/typescript/shop-store), [examples/rust/quiz-game](examples/rust/quiz-game) and [examples/rust/shop-store](examples/rust/shop-store), plus the stage 10 integration examples [examples/python/ai-assistant](examples/python/ai-assistant), [examples/python/api-hub](examples/python/api-hub), [examples/typescript/ai-assistant](examples/typescript/ai-assistant), [examples/typescript/api-hub](examples/typescript/api-hub), [examples/rust/ai-assistant](examples/rust/ai-assistant) and [examples/rust/api-hub](examples/rust/api-hub), plus the stage 14 pack examples [examples/python/discord-alerts](examples/python/discord-alerts), [examples/python/automation-demo](examples/python/automation-demo), [examples/python/game2d-demo](examples/python/game2d-demo), [examples/typescript/discord-alerts](examples/typescript/discord-alerts), [examples/typescript/automation-demo](examples/typescript/automation-demo), [examples/typescript/game2d-demo](examples/typescript/game2d-demo), [examples/rust/discord-alerts](examples/rust/discord-alerts), [examples/rust/automation-demo](examples/rust/automation-demo) and [examples/rust/game2d-demo](examples/rust/game2d-demo), plus the stage 17 mini app examples [examples/python/mini-app-game](examples/python/mini-app-game), [examples/typescript/mini-app-game](examples/typescript/mini-app-game) and [examples/rust/mini-app-game](examples/rust/mini-app-game). The shared scenario check compares all three languages with `node scripts/behavior/check_three_lang_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json target/rust-export/debug/botforge-parity-runner`.

### Quality gates
Every stage must pass all of these locally and in CI before the next stage starts:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm cli -- validate fixtures/ir/valid-welcome.json
pnpm cli -- test fixtures/project/welcome-tests.botforge
pnpm test:screenshots
pnpm test:walkthrough
pnpm test:walkthrough:quest
pnpm test:bench:drag
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
python -m unittest discover -s examples/python/welcome-single/tests -v
python -m unittest discover -s examples/python/welcome-multi/tests -v
python -m unittest discover -s examples/python/score-game/tests -v
python -m unittest discover -s examples/python/quiz-game/tests -v
python -m unittest discover -s examples/python/shop-store/tests -v
python -m unittest discover -s examples/python/ai-assistant/tests -v
python -m unittest discover -s examples/python/api-hub/tests -v
python -m unittest discover -s examples/python/discord-alerts/tests -v
python -m unittest discover -s examples/python/automation-demo/tests -v
python -m unittest discover -s examples/python/game2d-demo/tests -v
python -m unittest discover -s examples/python/mini-app-game/tests -v
(cd examples/typescript/welcome-single && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/welcome-multi && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/score-game && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/quiz-game && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/shop-store && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/ai-assistant && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/api-hub && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/discord-alerts && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/automation-demo && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/game2d-demo && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/welcome-single/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/welcome-single/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/welcome-multi/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/welcome-multi/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/score-game/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/score-game/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/quiz-game/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/quiz-game/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/shop-store/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/shop-store/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/ai-assistant/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/ai-assistant/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/api-hub/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/api-hub/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/discord-alerts/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/discord-alerts/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/automation-demo/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/automation-demo/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/game2d-demo/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/game2d-demo/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo build --manifest-path scripts/behavior/rust_runner/Cargo.toml
node scripts/behavior/check_three_lang_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json target/rust-export/debug/botforge-parity-runner
```

CI runs on every push and pull request: `.github/workflows/ci.yml` checks docs and secrets, frontend format/lint/typecheck/tests/build, Rust format/clippy/tests (including PostgreSQL migration generation and all ready templates), generated Python/TypeScript/Rust export tests including score-game/quiz-game/shop-store database, migration, economy anti-cheat and shop tests, ai-assistant/api-hub offline external-service safety tests, and three-language shared scenario parity; `.github/workflows/windows-build.yml` builds the Windows executable.

## Documentation map
- [Vision & principles](docs/00-vision-and-principles.md) · [Architecture](docs/01-architecture.md) · [Cute UX](docs/02-ux-cute-menus.md)
- [Block catalog](docs/03-block-catalog.md) · [Export engine](docs/04-export-engine.md) · [Database designer](docs/05-database-designer.md)
- [Games & everything](docs/06-games-and-everything.md) · [Tutorials](docs/07-tutorials.md) · [Quality](docs/08-quality-no-bugs.md) · [AI & API automation](docs/23-ai-api-automation.md)
- [Security](docs/09-security-privacy.md) · [Roadmap](docs/10-roadmap.md) · [Advanced Telegram](docs/11-advanced-telegram.md)
- [Performance](docs/12-performance-and-ci.md) · [AI copilot](docs/13-ai-copilot.md) · [Deployment & observability](docs/14-deployment-observability.md)
- [Plugins](docs/15-plugin-system.md) · [i18n & fonts](docs/16-i18n-fonts-rtl.md) · [Data & scale](docs/17-data-and-scale.md) · [Risk register](docs/18-risk-register.md) · [Community governance](docs/27-community-governance.md) · [Showcase & challenges](docs/28-community-showcase.md) · [Community guide](COMMUNITY.md)
- [Accessibility & i18n deep (stage 38)](docs/45-accessibility-i18n-v3.md) · [Flexibility engine (stage 37)](docs/44-flexibility-engine.md) · [Live Ops (stage 36)](docs/43-live-ops.md) · [Multi-bot fleet (stage 35)](docs/42-multi-bot-fleet.md) · [Channels & groups pro (stage 34)](docs/41-channels-groups-pro.md) · [Mini Apps pro (stage 33)](docs/40-miniapps-pro.md) · [Commerce & payments (stage 32)](docs/39-commerce-payments.md) · [Bot intelligence (stage 31)](docs/38-bot-intelligence.md) · [Deep audit II (stage 30)](docs/37-v3-deep-audit.md) · [Release notes 3.0](docs/release-notes-3.0.md) · [Migration 2.x → 3.0](docs/migration-2-to-3.md) · [Launch checklist 3.0](docs/launch-checklist-3.0.md) · [Release notes 2.0](docs/release-notes-2.0.md) · [Migration 1.x → 2.0](docs/migration-1-to-2.md) · [Launch checklist 2.0](docs/launch-checklist-2.0.md) · [Community & marketplace trust (stage 28)](docs/36-community-marketplace-trust.md) · [Moderation runbook](docs/moderation-runbook.md) · [Accessibility & i18n deep pass (stage 27)](docs/35-accessibility-i18n-deep.md) · [Data, scale & multi-bot (stage 26)](docs/34-data-scale-multibot.md) · [Restore drill](docs/restore-drill.md) · [Runtime hardening (stage 25)](docs/33-runtime-hardening.md) · [Logic engine (stage 24)](docs/32-logic-engine.md) · [Release checklist & regression policy](docs/24-release-checklist.md) · [Windows install & updates](docs/25-windows-install.md) · [1.0 release notes](docs/release-notes-1.0.md) · [Extension packs](docs/26-extension-packs.md) · [Plugin & block-pack system](docs/15-plugin-system.md) · [Mini apps & widgets](docs/29-mini-apps-widgets.md) · [Deployment & observability](docs/14-deployment-observability.md) · [Benchmarks](BENCHMARKS.md) · [Download page](site/index.html)

## Status
Stage 69 (v6) is in place: a full-screen editing canvas with a slim top bar and right rail, floating panels, BotForge motion with reduced motion, plain human English/Persian copy, and a text-layout regression suite. See [PROGRESS.md](PROGRESS.md), [docs/release-notes-6.0.md](docs/release-notes-6.0.md) and [docs/98-release-6.md](docs/98-release-6.md).

Stage 38 (v3 expansion) is in place: eight UI languages (adding Français and Português with English fallback and community-file audits), locale-aware formatting, RTL/mixed-direction proof, 64 screenshots and 24 axe-verified screens. See [PROGRESS.md](PROGRESS.md) and [docs/45-accessibility-i18n-v3.md](docs/45-accessibility-i18n-v3.md).

Stage 37 (v3 expansion) is in place: custom block and typed escape-hatch validation, framework registry, other-builder import mapping and safe automation command parsing. See [PROGRESS.md](PROGRESS.md) and [docs/44-flexibility-engine.md](docs/44-flexibility-engine.md).

Stage 36 (v3 expansion) is in place: live-ops deploy/rollout/rollback plans, health and alert evaluation, redacted log filtering and backup/restore runbooks alongside the existing admin ops endpoints. See [PROGRESS.md](PROGRESS.md) and [docs/43-live-ops.md](docs/43-live-ops.md).

Stage 35 (v3 expansion) is in place: fleet bot profiles, least-privilege team roles, cross-bot event routing, shared database assignment, white-label branding and the bilingual Fleet & team dialog. See [PROGRESS.md](PROGRESS.md) and [docs/42-multi-bot-fleet.md](docs/42-multi-bot-fleet.md).

Stage 34 (v3 expansion) is in place: anti-spam, captcha welcome flows, scheduled posts, polls/quizzes, channel statistics and a bilingual operations dialog. See [PROGRESS.md](PROGRESS.md) and [docs/41-channels-groups-pro.md](docs/41-channels-groups-pro.md).

Stage 33 (v3 expansion) is in place: themed Mini App previews with device sizes, Telegram auth validation, offline cache helpers and idempotent in-app payment orders. See [PROGRESS.md](PROGRESS.md) and [docs/40-miniapps-pro.md](docs/40-miniapps-pro.md).

Stage 32 (v3 expansion) is in place: exact minor-unit commerce engine, coupons/stock/idempotent orders/payment webhook replay tests, invoices, subscriptions and analytics, plus the EN/FA Shop builder UI and commerce capability fixture. See [PROGRESS.md](PROGRESS.md) and [docs/39-commerce-payments.md](docs/39-commerce-payments.md).

Stage 31 (v3 expansion) is in place: visual RAG, moderation, intent and conversation-memory blocks plus an AI memory designer, with `.env`-only keys, per-runtime AI call caps, local fallbacks and three-language export parity. See [PROGRESS.md](PROGRESS.md) and [docs/38-bot-intelligence.md](docs/38-bot-intelligence.md).

Stage 30 (v3 expansion) is in place: deep audit script with BUGLOG P0/P1 zero and SBOM/lockfile/budget/report checks, expanded fuzz/property/crash-safety tests and nightly fuzz wiring. See [PROGRESS.md](PROGRESS.md) and [docs/37-v3-deep-audit.md](docs/37-v3-deep-audit.md).

BotForge Studio **3.0.0** is released: the v3 expansion (stages 30–39) builds on the 2.0 foundation with bot intelligence, exact commerce, Mini Apps pro, channels/groups ops, multi-bot fleets, live-ops planning, flexibility engine, deeper accessibility/i18n, and is packaged as a Windows installer with verified checksums, release notes EN/FA, migration guide and launch checklist. See [docs/release-notes-3.0.md](docs/release-notes-3.0.md), [docs/migration-2-to-3.md](docs/migration-2-to-3.md) and [docs/launch-checklist-3.0.md](docs/launch-checklist-3.0.md).

Stage 28 (v2 expansion) is in place: the community gallery now enforces scanned and trust-disclosed installs/uses, verifies template and plugin signatures, blocks unsigned packages until the user explicitly trusts them, scans malware/obfuscated payloads, rate-limits reviews and ratings, runs a report/moderation queue with a committed runbook, preserves remix lineage with a plain-language license picker and exports GitHub showcase bundles in one click. See [PROGRESS.md](PROGRESS.md), [docs/36-community-marketplace-trust.md](docs/36-community-marketplace-trust.md) and [docs/moderation-runbook.md](docs/moderation-runbook.md).

Stage 27 (v2 expansion) is in place: a keyboard-only canvas flow with screen-reader live regions, axe-core verified accessibility on 13 EN/FA/community screens, color-safe block families with symbols, four community UI languages, Jalali + Gregorian calendars and an audited plain-language pass for every EN/FA string. See [PROGRESS.md](PROGRESS.md) and [docs/35-accessibility-i18n-deep.md](docs/35-accessibility-i18n-deep.md).

Stage 26 (v2 expansion) is in place: a visual migration designer with rollback and seed SQL for SQLite/PostgreSQL/MySQL, encrypted/scheduled backups + bot restore endpoint + automated restore drill, multi-bot profiles with OS-keychain per-bot secrets, and privacy-preserving analytics blocks + self-hosted dashboard. See [PROGRESS.md](PROGRESS.md), [docs/34-data-scale-multibot.md](docs/34-data-scale-multibot.md) and [docs/restore-drill.md](docs/restore-drill.md).

Stage 25 (v2 expansion) is in place: the 240-program conformance suite matches across simulator + Python/TypeScript/Rust, load tests (1k/10k updates) publish time/CPU/RSS, generated runtimes have graceful shutdown, webhook/polling failover, idempotent update handling and queue backpressure, and every export ships minimal pinned deps, lockfiles, CycloneDX SBOMs and OSV-scanned templates. See [PROGRESS.md](PROGRESS.md) and [docs/33-runtime-hardening.md](docs/33-runtime-hardening.md).

Stage 24 (v2 expansion) is in place: a visual state-machine designer compiling to the same IR, error-handling blocks (try/catch, retry/backoff, fallback reply, dead-letter queue), async blocks with simulator time travel, testing blocks + scenario runner errors/button flows, and validation blocks with a live regex/sanitizer/mask toolbox. State-machine and block versions behave identically in simulator conformance tests; all 13 new blocks have EN/FA text, tutorial snippets and 3-language export parity. See [PROGRESS.md](PROGRESS.md) and [docs/32-logic-engine.md](docs/32-logic-engine.md).

Stage 23 (v2 expansion) is in place: Plugin SDK v2 (signed packages, value macros, themes, tutorial packs, permission prompts), IR/project golden migrations, a headless CLI whose exports are byte-identical to the GUI, BotFather/aiogram/ZIP importers with safety scanning, and multi-project workspace tabs + shared block libraries. See [PROGRESS.md](PROGRESS.md), [docs/plugin-sdk-v2.md](docs/plugin-sdk-v2.md) and [docs/31-flexibility-cli-importers.md](docs/31-flexibility-cli-importers.md).

Stage 22 (v2 expansion) is in place: versioned EN/FA tutorial/quest/gallery data, interactive guided tours with real-action waiting and wrong-action adaptation, XP/badge quest map, one-click contextual mascot fixes, and a 22-bot openable/remixable example gallery with guided tours; all tutorials complete end-to-end in EN/FA UI tests and timed walkthroughs. See [PROGRESS.md](PROGRESS.md), [docs/usability/stage-22-beginner.md](docs/usability/stage-22-beginner.md) and [docs/07-tutorials.md](docs/07-tutorials.md).

Stage 21 (v2 expansion) is in place: Scratch-true clay visuals and micro-interactions, optional gentle sounds, magnetic blocks and viewport culling, searchable/jump-to existing blocks, mascot reactions, progress creatures and the resumable First 10 minutes onboarding tour, backed by 14 EN/FA RTL screenshots, an automated beginner walkthrough and a 1,000-block drag benchmark. See [PROGRESS.md](PROGRESS.md), [docs/usability/stage-21-usability.md](docs/usability/stage-21-usability.md) and [BENCHMARKS.md](BENCHMARKS.md).

Stage 20 (v2 expansion) is in place: deep repo/dependency/license audit, BUGLOG bug management, central error taxonomy with EN/FA plain messages/cause/one-click fixes, crash-safe autosave journal + atomic exports + recovery screen, opt-in anonymous crash reports and bug-bundle export, deep fuzzing + nightly 100k workflow + property tests, and EN/FA RTL screenshot tests. See [PROGRESS.md](PROGRESS.md) and [docs/audit/stage-20-audit.md](docs/audit/stage-20-audit.md).

Stage 19 is in place on top of Windows 1.0, extension packs, community, AI collaboration, mini apps and deployment: measured performance budgets and CI trend checks (frontend bundle split, export CLI + 1,201-block large project, 5,000/10,000-block editor tests, generated bot startup/memory, ops smoke), content-hash incremental export cache, Redis-backed deduplicated update queue with multiple workers and Docker Redis service, published numbers in BENCHMARKS.md. See [PROGRESS.md](PROGRESS.md).

Stage 18 is in place on top of Windows 1.0, extension packs, community, AI collaboration and mini apps: a Deploy wizard with local/Docker/VPS/PaaS bundles, live in-memory token/webhook checks and health verification, plus generated bots with structured JSON logs, error reporting counters, Prometheus `/metrics`, `/health`, an `/admin` web panel and token-protected stats, segmented resumable broadcast and JSON backup APIs; no secret is ever stored in projects, exports, localStorage or logs. See [PROGRESS.md](PROGRESS.md).

Stage 17 is in place on top of Windows 1.0, extension packs, community and AI collaboration: a visual Mini App designer with an offline sandboxed preview, a self-contained HTML5 coin game with a local leaderboard exported as `miniapp/index.html` in all three languages, three new blocks (`send_mini_app`, `event_mini_app`, `mini_app_score`) with strict HTTPS URL checks, Telegram `web_app_data`-only origin gating and payload/score validation, a ready `mini-app-game` template and golden examples, and simulator support; everything still works fully offline without tokens. See [PROGRESS.md](PROGRESS.md).

Stage 16 is in place on top of Windows 1.0, extension packs and community: an offline bilingual AI copilot planner with mandatory preview/Apply confirmation and automatic backup, optional OpenAI-compatible online mode with keys stored only in the OS keychain, local visual version history (20 snapshots, Added/Removed/Changed diffs, confirmation + backup restore) and per-block comments; the whole studio remains fully usable offline. See [PROGRESS.md](PROGRESS.md).

Stage 15 is in place on top of Windows 1.0 and extension packs: a community gallery with curated templates, local 1–5 star ratings, safe template sharing (`botforge.template.v1`) and import of templates/plugins; a bilingual security scanner that blocks secrets, hidden scripts, private URLs, dangerous blocks, oversized/invalid IR and unknown fields before publish/import; showcase and monthly challenge cards; public governance and maintainer rotation guide (`COMMUNITY.md`, `docs/27-community-governance.md`), good-first-issue/translation/template issue forms, and tests proving malicious templates are stopped. See [PROGRESS.md](PROGRESS.md).

## License
MIT OR Apache-2.0

- [User journeys & edge cases](docs/19-user-journeys-edge-cases.md) · [UI beauty system](docs/20-ui-beauty-system.md) · [Guide & learning](docs/21-guide-and-learning.md) · [Agent toolkit](docs/22-agent-toolkit.md)
