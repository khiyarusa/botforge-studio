# Score game

تولیدشده با **BotForge Studio** برای Rust و teloxide + Tokio.

## شروع سریع
۱. فایل `.env.example` را به `.env` کپی کن و `TELEGRAM_BOT_TOKEN` را از @BotFather بگذار.
۲. اگر Rust نصب نیست، از [rustup.rs](https://rustup.rs) نصبش کن. در ویندوز فایل `rustup-init.exe` را اجرا کن و گزینه پیش‌فرض را بزن؛ بعد پنجره ترمینال را باز کن (PowerShell یا Command Prompt).
۳. بیلد و اجرا:

```bash
cargo build --release
cargo run --release
```

- لینوکس/مک: `./run.sh`
- ویندوز (PowerShell یا CMD): `run.bat` یا `cargo run --release`

## اجرای تست‌ها (بدون توکن)
```bash
cargo test
```
تست‌ها از ترابری فرضی تلگرام استفاده می‌کنند و هرگز به تلگرام وصل نمی‌شوند.

## دیتابیس و مایگریشن‌ها
- SQLite بدون تنظیم آماده است و فایل محلی با `BOTFORGE_DB_PATH` (پیش‌فرض `botforge.db`) مشخص می‌شود. اگر PostgreSQL را در طراح انتخاب کنی، فایل‌های SQL مایگریشن در `migrations/` با لهجه PostgreSQL ساخته می‌شوند.
- مایگریشن‌ها هنگام شروع خودکار و تکرارپذیر اجرا می‌شوند و تغییر جدول‌ها داده‌های قبلی را پاک نمی‌کند. داده نمونه در طراح دیتابیس دیده می‌شود و می‌توانی از طراحی پشتیبان بگیری.

## فایل‌های پروژه
- `src/score_game/logic.rs` منطق ربات به‌صورت خوانا و بدون ماکرو
- `src/main.rs` آداپتور teloxide، بارگذاری `.env` و لاگ
- `tests/bot.rs` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه بدون سکرت
- `run.sh` و `run.bat`

توکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
