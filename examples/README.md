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
