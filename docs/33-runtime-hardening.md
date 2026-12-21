# Stage 25 — Export Parity & Runtime Hardening

Stage 25 proves that Python, TypeScript and Rust exports are the same bot under
normal and load conditions, and gives operators a runbook for shutdown,
webhook/polling failover, idempotency, backpressure and secret rotation.

## 1. 240-program conformance suite (simulator + Python + TypeScript + Rust)

`fixtures/ir/conformance-suite.json` is one mega bot with 240 deterministic
programs on unique commands `/c001`..`/c240`, covering eight families:

1. literal messages,
2. variable arithmetic + `number_to_text` + `text_join`,
3. numeric branches (`>`, `<`, `=`) with `logic_if` and tails,
4. table save / `table_row`,
5. try/catch + assert + fallback reply + dead-letter queue,
6. retry with backoff (fail then succeed),
7. regex validation + sanitizer + email mask,
8. buttons + `user_name`.

`fixtures/behavior/conformance-scenario.json` has 240 steps and
`fixtures/behavior/conformance-expected.json` is generated from the studio
simulator by `node scripts/behavior/build_conformance.mjs`. The suite is
verified in three places:

- Studio test `apps/studio/src/simulator/conformance.test.ts` runs the same
  scenario through `runSimulation` and checks the expected messages, buttons,
  variables and tables.
- `scripts/behavior/check_conformance_suite.mjs` runs the scenario against the
  generated Python bot (`examples/python/conformance`), compiled TypeScript bot
  (`examples/typescript/conformance/dist/bot.js`) and Rust runner
  (`scripts/behavior/conformance_runner` linked to
  `examples/rust/conformance`) and asserts deep equality with the simulator
  output.
- CI runs this cross-backend check on every push (Linux `rust-export` job after
  building the TypeScript bot, Rust runner and using Python 3).

## 2. Load tests, backpressure and queue behavior

`scripts/bench/load_test_bots.mjs` drives 1,000 and 10,000 synthetic `/start`
updates through generated Python (`scripts/bench/load_python.py`), TypeScript
(`scripts/bench/load_ts.mjs`) and Rust (`scripts/bench/load_rust_runner`)
welcome bots, reporting wall time, CPU time, ms/update, peak RSS and reply
count. Numbers are committed in `docs/bench/load-report.json` and summarized in
`BENCHMARKS.md`; CI uploads `load-report.json` as an artifact and enforces
generous 1k/10k wall-time budgets.

Queue behavior is hardened with `BOTFORGE_QUEUE_MAX` (default 10000) in all
three generators: when the Redis queue depth (`LLEN`) reaches the limit, the
seen key is released, a structured `queue.backpressure` warning is logged and
the caller falls back to direct in-process handling instead of dropping or
overflowing. `scripts/behavior/check_queue_backpressure.py` starts an
in-process RESP server and verifies dedupe (`SET NX EX`), FIFO `RPUSH`/`LPOP`,
backpressure at `max=2`, release after draining, and offline fallback with an
unreachable Redis URL. Existing generated tests keep checking RESP
encode/parse in all three languages.

## 3. Graceful shutdown, webhook/polling failover, idempotent updates

All generated adapters now:

- **Transport selection:** read optional `BOTFORGE_TRANSPORT` (`polling` or
  `webhook`); otherwise use the export setting. `resolveTransport` /
  `resolve_transport` is unit-testable and exported.
- **Webhook → polling failover:** if webhook setup fails (missing/invalid
  `WEBHOOK_BASE_URL`, invalid port, bind/`setWebhook` failure), log structured
  `transport.failover` with the sanitized reason and start polling instead.
  Polling mode can be overridden to webhook when the platform requires it.
- **Graceful shutdown:** handle `SIGINT`/`SIGTERM` (`ctrl_c` in Rust), log
  `bot.shutdown`, stop polling cleanly / close the webhook HTTP server / clean
  up the ASGI runner, and close the bot session where supported.
- **Idempotent updates:** remember update keys (`message:<chat>:<id>`,
  `callback:<id>`, `reaction:...`, `poll:...`) in a bounded 4096-entry TTL
  cache (24h) before dispatch; duplicate webhook retries are logged as
  `update.duplicate` and skipped without touching bot state. When Redis is
  configured, the existing `SET NX EX 86400` queue claim also deduplicates
  across workers.

## 4. Secret rotation guide (EN)

Secrets are read from environment variables at startup and are never written to
projects, exports, logs, SBOMs or backups. Rotate one secret at a time:

### Telegram bot token (`TELEGRAM_BOT_TOKEN`)
1. In @BotFather run `/revoke` for the bot to invalidate the old token and get
   a new one.
2. Update `TELEGRAM_BOT_TOKEN` in the process manager / container secret store
   (never in `.env` committed to git).
3. Restart or rolling-update the bot process; check `/health` and one test
   command. Old token stops working immediately; any in-flight 401s are
   expected during the swap.

### Webhook secret (`WEBHOOK_SECRET`)
1. Generate a new random value (32+ bytes base64url) and set it in both the
   deployment environment and the Telegram webhook registration.
2. With polling fallback available, a temporary `setWebhook` mismatch or 401
   from Telegram does not take the bot offline: the adapter logs structured
   errors and can fall back to polling if webhook setup fails.
3. Run `setWebhook` again with the new `secret_token` (or use the Deploy
   wizard's "Register webhook"), then remove the old secret value from the
   secret store. Verify a test update is accepted.

### Admin token (`BOTFORGE_ADMIN_TOKEN`)
1. Set the new token in the environment and restart; `/metrics` and
   `/admin/api/*` immediately require `Authorization: Bearer <new token>`.
2. Update dashboards/backup scripts (`deploy/backup.sh` reads the token from
   environment) and verify old token returns 403.

### AI / email / external API keys (`BOTFORGE_AI_API_KEY`, `BOTFORGE_EMAIL_API_KEY`, `auth_env`)
1. Create the new key at the provider, put it in the environment under the same
   env name used in blocks (`auth_env`/`.env.example` lists names only).
2. Rolling restart with both keys valid if the provider supports overlapping
   keys; then revoke the old key and run one offline-safe test command.
3. If a key leaks, revoke first, then rotate; logs already redact token-like
   strings in recent-error records.

### Redis URL / credentials (`BOTFORGE_REDIS_URL`)
1. Create the new user/password/database in Redis and update the secret store.
2. Rolling restart workers; during transition Redis failures fall back to
   direct update handling (`queue.enqueue_failed` warning), so updates are not
   lost, though duplicate suppression across workers pauses until all workers
   use the new URL.
3. Remove the old Redis user and check `queue.worker_started` logs.

**Persian summary:** رازها فقط از محیط خوانده می‌شوند و در پروژه/خروجی/لاگ/SBOM
نمی‌آیند. برای چرخش هر راز: مقدار جدید را در Secret Manager بگذارید، وبهوک/توکن
را در BotFather یا Redis/سرویس بیرونی به‌روز کنید، فرآیند را ری‌استارت یا
رولینگ‌آپدیت کنید و با `/health` و یک دستور آزمایشی تأیید بگیرید. در چرخش
`WEBHOOK_SECRET` اگر ثبت وبهوک خطا داد، fallback به پولینگ فعال می‌شود؛ در
چرخش Redis قطعی موقت باعث پردازش مستقیم به‌روزرسانی‌ها می‌شود. توکن قدیمی را
بلافاصله بعد از موفقیت نسخه جدید باطل کنید.

## 5. Dependency diet, lockfiles, SBOM and vulnerability scan

Every export now ships a minimal dependency set and supply-chain artifacts:

| Language | Direct dependencies | Lockfile | SBOM |
| --- | --- | --- | --- |
| Python | `aiogram==3.34.0` only in `requirements.txt` | `requirements.lock` pins the full 18-package closure | `sbom.cdx.json` (CycloneDX 1.5, PyPI purls) |
| TypeScript | runtime `grammy@1.48.0`; dev `typescript@5.7.2`, `@types/node@22.20.8` (exact pins) | `package-lock.json` v3 | `sbom.cdx.json` (npm purls from lock) |
| Rust | 10–13 crates (feature-gated `rusqlite` 0.44, `reqwest` 0.12, `regex` 1) | `Cargo.lock` tailored per feature set (8 templates) and verified with `--locked` | `sbom.cdx.json` (cargo purls from lock) |

Dockerfiles copy lockfiles and build with `pip install -r requirements.lock`,
`npm ci` (+ `--omit=dev` at runtime) and `cargo build --release --locked`.
CI runs `node scripts/audit/check_template_supply_chain.mjs` (offline checks
for pins, lockfiles, SBOMs, lock-aware Dockerfiles) and
`node scripts/audit/osv_scan.mjs` against OSV for every SBOM component
(`docs/bench/osv-scan-report.json` in CI artifacts). `rusqlite` was bumped to
0.44 to pick up `libsqlite3-sys` 0.41 (fixes RUSTSEC-2026-0459 / CVE-2026-119375).
OSV informational advisories for unmaintained transitive crates (`chrono`,
`proc-macro-error2`, both pulled by teloxide) are listed separately in the scan
report; no actionable vulnerabilities remain.

## 6. Capability matrix

`crates/core/tests/capability_matrix.rs` exports both `conformance-suite.json`
and stage-24 `stage24-logic.json` in all three languages, verifies structured
success, ensures no `Unsupported block`/`NotImplementedError` marker exists in
generated files, and checks every type in `ALL_BLOCK_TYPES` is supported by all
three generators (paired with TS fixture checks against `CORE_BLOCKS`).
