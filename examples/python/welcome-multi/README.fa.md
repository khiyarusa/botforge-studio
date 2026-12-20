# Welcome bot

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
- `python -m welcome_bot.main` (یا `./run.sh`)

## اجرای تست‌ها (بدون توکن)
```bash
python -m unittest discover -s tests -v
```
تست‌ها از ترابری فرضی تلگرام استفاده می‌کنند و هرگز به تلگرام وصل نمی‌شوند.

## داکر
```bash
docker build -t welcome_bot .
docker run --env-file .env welcome_bot
```

## فایل‌های پروژه
- `tests/` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه تنظیمات بدون سکرت
- `run.sh` و `run.bat` اسکریپت اجرا
- `Dockerfile` و `.dockerignore`

توکن و کلید فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
برای تغییر رفتار ربات، بلوک‌ها را در BotForge Studio ویرایش کن و دوباره خروجی بگیر.
