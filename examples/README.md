# Examples / نمونه‌ها

Ready-made BotForge example projects live here. Each example ships in English and Persian,
with tests using a fake Telegram transport so it can be verified without a real token or
network access.

پروژه‌های نمونه آماده BotForge اینجا قرار می‌گیرند. هر نمونه انگلیسی و فارسی همراه تست
با ترابری فرضی تلگرام است تا بدون توکن واقعی یا اینترنت قابل بررسی باشد.

## Python examples (stage 04)

- [`python/welcome-single`](python/welcome-single) — single-file aiogram 3 bot generated from
  `fixtures/ir/valid-welcome.json`; run its tests with:
  `python -m unittest discover -s examples/python/welcome-single/tests -v`
- [`python/welcome-multi`](python/welcome-multi) — multi-file package structure with Docker
  files and both README languages; run its tests with:
  `python -m unittest discover -s examples/python/welcome-multi/tests -v`

Both examples are committed by the deterministic Rust generator and a Rust test keeps them in
sync. Each folder's README has exact setup, run and test commands. `.env.example` contains
placeholders only; never commit `.env` or real tokens.

هر دو نمونه با تولیدکننده قطعی Rust ساخته شده‌اند و یک تست Rust هم‌گام‌بودن آن‌ها را تضمین
می‌کند. README هر پوشه دستورهای دقیق نصب، اجرا و تست را دارد. فایل `.env.example` فقط
جای‌نگهدار دارد؛ هرگز `.env` یا توکن واقعی را کامیت نکنید.

## TypeScript examples (stage 05)

- [`typescript/welcome-single`](typescript/welcome-single) — single-file grammY bot with strict
  TypeScript and `node:test`; run `npm install`, `npm run typecheck`, `npm test`.
- [`typescript/welcome-multi`](typescript/welcome-multi) — multi-file package with Docker files
  and both README languages; run `npm install`, `npm run typecheck`, `npm test`.

The shared scenario check compares Python and TypeScript behavior:
`node scripts/behavior/check_python_ts_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json`

نمونه‌های TypeScript با همان تولیدکننده قطعی Rust ساخته می‌شوند و تست هم‌گامی Rust دارند.
بررسی سناریوی مشترک، رفتار Python و TypeScript را مقایسه می‌کند.


## Rust examples (stage 06)

- [`rust/welcome-single`](rust/welcome-single) — single-file Rust bot (`src/lib.rs`) with
  teloxide 0.17.0, Tokio, typed `BotError`, `.env` loader and fake-Telegram tests; run
  `cargo test` or `cargo build --release`. The README has step-by-step Windows setup.
- [`rust/welcome-multi`](rust/welcome-multi) — multi-file package with Docker files and both
  README languages; run `cargo test`.

All three languages are checked against the same shared behavior scenario:

```bash
node scripts/behavior/check_three_lang_parity.mjs \
  examples/python/welcome-single \
  examples/typescript/welcome-single/dist/bot.js \
  fixtures/behavior/greeting-scenario.json \
  target/rust-export/debug/botforge-parity-runner
```

Build the Rust runner first with:
`CARGO_TARGET_DIR=target/rust-export cargo build --manifest-path scripts/behavior/rust_runner/Cargo.toml`

بررسی سه‌زبانه بالا یک سناریو را روی خروجی Python، TypeScript و Rust اجرا می‌کند و نتیجه را
مقایسه می‌کند. نمونه‌های Rust هم با تولیدکننده قطعی Rust ساخته می‌شوند و تست هم‌گامی Rust دارند.


## Ready-made block templates (stage 07)

Seven validated projects live in [`fixtures/templates`](../fixtures/templates): welcome,
shop, support, group guardian, channel planner, booking and contest. They contain only
blocks (no hand-written code), are converted to Blockly workspace state by the studio and
are checked by TS and Rust tests; every template exports successfully to Python, TypeScript
and Rust.

هفت قالب آماده فقط با بلوک در `fixtures/templates` هستند: خوش‌آمد، فروشگاه، پشتیبانی،
نگهبان گروه، برنامه‌ریز کانال، رزرو نوبت و مسابقه. همه با تست‌های TS و Rust بررسی می‌شوند و
در هر سه زبان خروجی موفق می‌گیرند. کاتالوگ کامل ۴۹ بلوک با مثال در
[`docs/03-block-catalog.md`](../docs/03-block-catalog.md) است.


## Database examples (stage 08)

- [`python/score-game`](python/score-game), [`typescript/score-game`](typescript/score-game) and
  [`rust/score-game`](rust/score-game) — the "Score game" template with a `players` table,
  `migrations/0000_data_items.sql`, an initial create-table migration, a safe `ADD COLUMN note`
  migration and tests proving legacy rows survive plus save/update/find/delete/count/sort/rank.
  Run each example's own test command (Python `unittest`, TypeScript `npm test`, Rust `cargo test`).

نمونه‌های `score-game` در هر سه زبان از قالب «بازی امتیازی» با جدول `players`، مایگریشن‌های
`migrations/` و تست‌های داده و حفظ سطر قدیمی هنگام افزودن ستون ساخته شده‌اند.

## Database, games and shop examples (stages 08 and 09)

- [`python/score-game`](python/score-game), [`typescript/score-game`](typescript/score-game) and
  [`rust/score-game`](rust/score-game) — database designer template with migrations and a
  preserved legacy row test.
- [`python/quiz-game`](python/quiz-game), [`typescript/quiz-game`](typescript/quiz-game) and
  [`rust/quiz-game`](rust/quiz-game) — quiz game with replay-safe rewards, XP, levels, lives,
  daily reward and a leaderboard.
- [`python/shop-store`](python/shop-store), [`typescript/shop-store`](typescript/shop-store) and
  [`rust/shop-store`](rust/shop-store) — complete shop with daily coins, atomic purchases, bag,
  receipts, payment status and sales report.

Each generated example has a `test_economy_is_atomic_and_replay_safe` (or equivalent) test that
proves rewards cannot be replayed, purchases cannot double-spend or go negative, and inventory
removal is conditional. They are kept in sync with the deterministic Rust generators and run in
CI for all three languages.

هر سه قالب مرحله ۰۹ فقط از بلوک ساخته شده‌اند و تست‌های تولیدشدهٔ آن‌ها اتمی‌بودن اقتصاد،
ضد تکرار جایزه و ضد دوباره‌خرج‌کردن را در Python، TypeScript و Rust بررسی می‌کنند.

## AI and API examples (stage 10)

- [`python/ai-assistant`](python/ai-assistant), [`typescript/ai-assistant`](typescript/ai-assistant)
  and [`rust/ai-assistant`](rust/ai-assistant) — OpenAI-compatible chat, summary, translation
  and classification with safe fallbacks and keys only in `.env`.
- [`python/api-hub`](python/api-hub), [`typescript/api-hub`](typescript/api-hub) and
  [`rust/api-hub`](rust/api-hub) — weather API, outgoing webhook with an `.env` key name, RSS
  news and email.

Generated tests turn on `BOTFORGE_OFFLINE=1` and include an explicit
`external_services_fail_safely` test (or equivalent), proving an unreachable external service or
missing key never crashes the bot. `.env.example` contains placeholders only.

نمونه‌های مرحله ۱۰ در هر سه زبان تست آفلاین مقاومت سرویس بیرونی دارند و هیچ کلید واقعی در
پروژه یا خروجی نیست.

## Extension pack examples (stage 14)

- [`python/discord-alerts`](python/discord-alerts), [`typescript/discord-alerts`](typescript/discord-alerts)
  and [`rust/discord-alerts`](rust/discord-alerts) — Discord webhook and embed blocks with
  `DISCORD_WEBHOOK_URL` only in `.env`, plus offline-safe generated tests.
- [`python/automation-demo`](python/automation-demo), [`typescript/automation-demo`](typescript/automation-demo)
  and [`rust/automation-demo`](rust/automation-demo) — JSON field reading and JSON object
  building from blocks.
- [`python/game2d-demo`](python/game2d-demo), [`typescript/game2d-demo`](typescript/game2d-demo)
  and [`rust/game2d-demo`](rust/game2d-demo) — 2D scene, sprite creation, movement, touching
  collision and score.

Community plugin example: [`fixtures/packs/example-plugin.json`](../fixtures/packs/example-plugin.json);
authoring rules live in [`docs/15-plugin-system.md`](../docs/15-plugin-system.md).

نمونه‌های پک‌های توسعه (دیسکورد، اتوماسیون JSON و بازی دوبعدی) در هر سه زبان ساخته و تست شده‌اند؛
نمونه افزونه جامعه در `fixtures/packs/` و راهنمای کامل در `docs/15-plugin-system.md` است.
