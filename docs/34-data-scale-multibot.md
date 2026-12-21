# Stage 26 — Data, Scale & Multi-Bot

Stage 26 turns BotForge Studio into an operations tool: safe schema evolution
with a visual migration designer, encrypted/scheduled backups and a tested
restore drill, multi-bot profiles with OS keychain secrets, and privacy-first
analytics blocks with a self-hosted dashboard.

## 1. Database engines & migration designer

- **Engines:** SQLite, PostgreSQL and now **MySQL / MariaDB** (`database.engine`
  accepts `mysql`; migrations and seed SQL are generated in MySQL dialect:
  backtick identifiers, `INTEGER AUTO_INCREMENT PRIMARY KEY`, `DOUBLE`,
  `DATETIME`, `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`, `RENAME TABLE`).
- **Visual migration designer** (inside Database → Migration designer):
  - Live **pending schema diff** between the saved database and the draft
    tables (`diffSchema` + `previewPendingDiff`), listing every op (`create
    players`, `add players.score`, `rename …`).
  - **Rollback safety analysis:** additive/rename migrations store inverse
    `rollback` ops and `rollbackSafe: true`; `drop_table`/`drop_column`
    migrations are flagged destructive and refuse automatic rollback with a
    plain warning.
  - **Roll back last migration** button restores the previous schema,
    `schemaVersion`, relations and sample rows safely; sample data is migrated
    through table/column renames.
  - **Seed data SQL preview** generated from sample rows per engine
    (`generateSeedSql` / `seed_sql`) with dialect-correct quoting; exports
    include `seeds/seed.sql` when sample rows exist.
  - Migration history shows version, description, changes and rollback badge.
- **Round-trip tests:** TS `database/migration-roundtrip.test.ts` covers
  create/add/rename → rollback → sample-data preservation → destination seed SQL
  for SQLite/PostgreSQL/MySQL and destructive rollback blocking; Rust
  `export-common/src/database.rs` tests migrations/SQL/seed SQL and JSON
  round-trip for all three engines; generator tests verify MySQL migration
  files and `seeds/seed.sql` in Python/TypeScript/Rust exports.

## 2. Encrypted backups, scheduled backups and bot restore

- **Backup center** (editor toolbar save icon or Advanced → Backup center):
  - **Project backups:** collects every project document into
    `botforge.backup.v1`; optional passphrase encryption uses AES-256-GCM with
    PBKDF2-SHA256 (120,000 iterations, random salt+IV). Files can be loaded
    from disk or pasted; restore supports **merge** (keep other projects) or
    **replace** (remove other project documents) and validates every document
    through `parseProjectFileDetailed` before writing.
  - **Bot data backup/restore:** download from `GET /admin/api/backup` and
    restore via `POST /admin/api/restore` using a base URL and admin token held
    only in memory. Bot backups can be encrypted in the editor with the same
    envelope and are decrypted before restore.
  - **Scheduled backups:** enable + interval (1–30 days); due backups run when
    the studio opens (`isBackupDue`/`runScheduledBackup`), keep the newest 3
    locally (`botforge.scheduled-backups.v1`) and store only schedule metadata
    (`botforge.backup-schedule.v1`) — never passphrases or tokens.
  - **Restore drill:** button runs encrypted backup → decrypt → validate
    round-trip without touching live projects; automated tests in
    `backup/backup.test.ts` wipe localStorage, restore and verify IR survives.
- **Generated bots** (Python/TypeScript/Rust):
  - `Logic.restore_backup_json` / `restoreBackupJson` validates the backup
    shape and restores numeric variables and string tables (ignoring invalid
    entries); generated tests cover valid backup, invalid JSON and custom
    restore data.
  - Admin API adds token-protected `POST /admin/api/restore` (Python aiohttp,
    TS node handler, Rust axum router) and the built-in `/admin` panel adds a
    backup file input + Restore button and live analytics cards.
- **Restore drill runbook:** see `docs/restore-drill.md`; automated script
  `node scripts/audit/restore_drill.mjs` decrypts the committed encrypted
  fixture, validates its project, rejects a wrong passphrase and runs in CI.

## 3. Multi-bot profiles and per-bot keychain secrets

- **Bot profiles** (editor toolbar mascot icon):
  - Multiple profiles per project stored as non-secret metadata in
    `botforge.bot-profiles.v1` (name, username, token env variable, optional
    HTTPS webhook URL), with active profile selection and validation (env name
    `^[A-Z_][A-Z0-9_]{0,80}$`, HTTPS webhook).
  - **Per-bot secrets go only to the OS keychain** via Tauri commands
    `bot_secret_save/load/has/delete` (service `BotForge Studio Bots`, account
    `projectId:profileId`, Windows Credential Manager / macOS Keychain); IDs are
    validated, secrets capped at 2048 chars and never written to localStorage,
    project files, exports or logs. Browser builds show a clear unavailable
    message.
  - Existing shared block libraries (`botforge.block-libraries.v1`) and
    multi-project workspace tabs remain available across projects/bots.

## 4. Privacy-respecting analytics blocks & dashboard

New blocks (EN/FA text, docs examples, tutorial snippets in
`fixtures/tutorials/stage26-snippets.json`, all three exports and simulator):

| Block | Purpose |
| --- | --- |
| `analytics_track` | Increments `analytics:event:<event>` and marks today's active user with `analytics:dau:<day>:<fnv1a>` |
| `analytics_funnel` | Ordered funnel step count `analytics:funnel:<order>:<step>` |
| `analytics_count` | Number value: count for an event name |
| `analytics_dau` | Number value: distinct hashed active users today |
| `analytics_error_rate` | Number value: `errors / updates * 100` rounded to 2 decimals |

- **Privacy:** only event/funnel names and aggregate numbers are stored; user
  ids are hashed one-way with FNV-1a 32-bit (`hashAnalyticsUser` in TS,
  matching implementations in Python/Rust); message text is never recorded or
  exported into analytics keys.
- **Runtime summary:** all three generators include `analyticsSummary` /
  `analytics_summary` in `/admin/api/stats` under `analytics`
  (`dau`, `events`, `funnel`, `errorRate`); the built-in `/admin` panel renders
  DAU, error rate, top events and funnel steps.
- **Studio dashboard** (editor toolbar play icon): paste `/admin/api/backup`
  JSON (or load sample data) to view DAU, error rate, event bars and funnel
  drop-off percentages with an explicit privacy note. Pure helpers live in
  `analytics/model.ts` and are unit-tested.
- **Simulator:** tracks `updatesCount`/`errorsCount` and the same analytics
  tables using the virtual clock, so `analytics_count`, `analytics_dau` and
  `analytics_error_rate` behave deterministically in tests and scenarios.

## 5. Evidence & tests

- TS tests cover analytics helpers/engine/UI (EN/FA), migration designer and
  round-trips for SQLite/PostgreSQL/MySQL, backup encryption/wrong passphrase/
  restore/schedule/drill, bot backup endpoints, profile normalization and
  mocked keychain bridge, plus dialog UIs EN/FA.
- Rust tests cover MySQL/SQLite/Postgres migration+seed generation, rollback
  metadata round-trip, analytics block codegen/behavior in generated Python,
  TS/Rust marker parity, capability matrix with stage-26 fixtures, and Tauri
  keychain account validation.
- Automated restore drill: `scripts/audit/restore_drill.mjs` (CI docs job),
  doc `docs/restore-drill.md`.
- Screenshots: 38 EN/FA light/dark images (new: migration designer, bot
  profiles, analytics dashboard, backup center in both locales, RTL checked).
