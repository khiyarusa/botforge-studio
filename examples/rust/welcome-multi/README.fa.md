# Welcome bot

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

## داکر
```bash
docker build -t welcome_bot .
docker run --env-file .env welcome_bot
```

## فایل‌های پروژه
- `src/welcome_bot/logic.rs` منطق ربات به‌صورت خوانا و بدون ماکرو
- `src/main.rs` آداپتور teloxide، بارگذاری `.env` و لاگ
- `tests/bot.rs` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه بدون سکرت
- `run.sh` و `run.bat`
- `Dockerfile` و `.dockerignore`

توکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
