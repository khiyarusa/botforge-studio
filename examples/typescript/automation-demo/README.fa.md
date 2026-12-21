# JSON automation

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

## فایل‌های پروژه
- `tests/` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه بدون سکرت
- `run.sh` و `run.bat`
- `tsconfig.json` با حالت strict

توکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
