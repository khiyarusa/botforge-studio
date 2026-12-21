# Discord alerts

تولیدشده با **BotForge Studio** برای Python 3 و aiogram 3.

## شروع سریع
۱. فایل `.env.example` را به `.env` کپی کن و `TELEGRAM_BOT_TOKEN` را با توکن رباتت از @BotFather بگذار.
۲. وابستگی‌ها را نصب کن:

```bash
python -m venv .venv
. .venv/bin/activate
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

۳. ربات را اجرا کن:
- `python -m discord_alerts.main` (یا `./run.sh`)

## اجرای تست‌ها (بدون توکن)
```bash
python -m unittest discover -s tests -v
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
- `tests/` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه تنظیمات بدون سکرت
- `run.sh` و `run.bat` اسکریپت اجرا

توکن و کلید فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
برای تغییر رفتار ربات، بلوک‌ها را در BotForge Studio ویرایش کن و دوباره خروجی بگیر.
