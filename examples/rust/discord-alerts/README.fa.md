# Discord alerts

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

## سرویس‌های بیرونی و کلیدها
- کلیدها فقط در `.env` خودت می‌مانند و هرگز در بلوک‌ها، پروژه یا خروجی نوشته نمی‌شوند؛ بلوک‌ها فقط نام متغیر محیطی را نگه می‌دارند.
- برای هوش مصنوعی سازگار با OpenAI، `BOTFORGE_AI_API_KEY` و در صورت نیاز `BOTFORGE_AI_BASE_URL` را در `.env` بگذار.
- برای ایمیل، `BOTFORGE_EMAIL_API_KEY`، `BOTFORGE_EMAIL_FROM` و در صورت نیاز `BOTFORGE_EMAIL_API_URL` را تنظیم کن.
- اگر سرویس بیرونی قطع باشد ربات خطا نمی‌خوابد؛ پاسخ جایگزین یا پیام خطای ساده برمی‌گردد. محدودیت نرخ با `BOTFORGE_EXTERNAL_MIN_INTERVAL` و تلاش دوباره خودکار است. برای تست آفلاین `BOTFORGE_OFFLINE=1` بگذار.

## مشاهده‌پذیری و پنل ادمین
- لاگ ساخت‌یافته JSON، مسیر `/health`، متریک Prometheus در `/metrics` و پنل وب `/admin` همراه APIهای محافظت‌شده آمار، پیام همگانی بخش‌بندی‌شده و پشتیبان JSON در کد تعبیه شده‌اند.
- برای فعال‌کردن متریک/ادمین، `BOTFORGE_ADMIN_TOKEN` را در `.env` بگذار؛ در پولینگ `BOTFORGE_ADMIN_PORT` (یا `PORT`) و در وب‌هوک همان پورت وب‌هوک سرو می‌شود. توکن هرگز داخل پروژه یا خروجی نوشته نمی‌شود.

## فایل‌های پروژه
- `src/discord_alerts/logic.rs` منطق ربات به‌صورت خوانا و بدون ماکرو
- `src/main.rs` آداپتور teloxide، بارگذاری `.env` و لاگ
- `tests/bot.rs` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه بدون سکرت
- `run.sh` و `run.bat`

توکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
