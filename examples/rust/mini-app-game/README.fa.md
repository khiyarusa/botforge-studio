# Coin dash mini app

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

## مینی‌اپ بازی
- پوشه `miniapp/index.html` یک بازی HTML5 خودبسنده با جدول امتیاز محلی است. آن را روی یک آدرس HTTPS عمومی میزبانی کن و همان آدرس را در بلوک «بازکردن مینی‌اپ» بگذار.
- بازی فقط داخل تلگرام با `Telegram.WebApp.sendData` امتیاز می‌فرستد؛ ربات فقط پیام سرویس `web_app_data` تلگرام را می‌پذیرد و JSON/محدوده امتیاز را اعتبارسنجی می‌کند. توکن ربات را هرگز داخل پوشه مینی‌اپ نگذار.

## مشاهده‌پذیری و پنل ادمین
- لاگ ساخت‌یافته JSON، مسیر `/health`، متریک Prometheus در `/metrics` و پنل وب `/admin` همراه APIهای محافظت‌شده آمار، پیام همگانی بخش‌بندی‌شده و پشتیبان JSON در کد تعبیه شده‌اند.
- برای فعال‌کردن متریک/ادمین، `BOTFORGE_ADMIN_TOKEN` را در `.env` بگذار؛ در پولینگ `BOTFORGE_ADMIN_PORT` (یا `PORT`) و در وب‌هوک همان پورت وب‌هوک سرو می‌شود. توکن هرگز داخل پروژه یا خروجی نوشته نمی‌شود.

## فایل‌های پروژه
- `src/coin_dash_mini_app/logic.rs` منطق ربات به‌صورت خوانا و بدون ماکرو
- `miniapp/index.html` بازی HTML5 و جدول امتیاز
- `src/main.rs` آداپتور teloxide، بارگذاری `.env` و لاگ
- `tests/bot.rs` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه بدون سکرت
- `run.sh` و `run.bat`

توکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
