# Coin dash mini app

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

## مینی‌اپ بازی
- پوشه `miniapp/index.html` یک بازی HTML5 خودبسنده با جدول امتیاز محلی است. آن را روی یک آدرس HTTPS عمومی میزبانی کن و همان آدرس را در بلوک «بازکردن مینی‌اپ» بگذار.
- بازی فقط داخل تلگرام با `Telegram.WebApp.sendData` امتیاز می‌فرستد؛ ربات فقط پیام سرویس `web_app_data` تلگرام را می‌پذیرد و JSON/محدوده امتیاز را اعتبارسنجی می‌کند. توکن ربات را هرگز داخل پوشه مینی‌اپ نگذار.

## فایل‌های پروژه
- `tests/` تست‌های رفتاری با تلگرام فرضی
- `.env.example` نمونه بدون سکرت
- `run.sh` و `run.bat`
- `tsconfig.json` با حالت strict
- `miniapp/index.html` بازی HTML5 و جدول امتیاز

توکن فقط در `.env` خودت می‌ماند و هیچ‌وقت داخل پروژه ذخیره نمی‌شود.
