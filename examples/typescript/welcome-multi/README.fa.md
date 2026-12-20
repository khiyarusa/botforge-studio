# Welcome bot

تولیدشده با **BotForge Studio** برای TypeScript و grammY.

## شروع سریع
۱. فایل `.env.example` را به `.env` کپی کن و `TELEGRAM_BOT_TOKEN` را از @BotFather بگذار.
۲. نصب و بیلد:

```bash
npm install
npm run build
```

۳. اجرای ربات:
- لینوکس/مک: `npm start` یا `./run.sh`
- ویندوز: `npm start` یا `run.bat`

## بررسی نوع و تست‌ها (بدون توکن)
```bash
npm run typecheck
npm test
```
تست‌ها با ترابری فرضی تلگرام اجرا می‌شوند و هرگز به تلگرام وصل نمی‌شوند.

## داکر
```bash
docker build -t welcome_bot .
docker run --env-file .env welcome_bot
```

## فایل‌های پروژه
- `tests/` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه بدون سکرت
- `run.sh` و `run.bat`
- `tsconfig.json` با حالت strict
- `Dockerfile` و `.dockerignore`

توکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
