# Migrating from BotForge Studio 1.x to 2.0

## English

### What changes

- **App version:** 1.0.x → 2.0.0. The toolbox grows from 90/104 to **122
  blocks**; existing block types, sockets and behavior are unchanged.
- **Project files:** `.botforge` stays **format v3**, IR stays **v1**. Files
  created in 1.x open directly in 2.0; older v1/v2 files still migrate forward
  automatically with a backup in `localStorage` and a Restore button.
- **Local settings and projects:** all `botforge.*` localStorage keys are reused
  (`settings`, `recent-projects`, `project.v1.*`, journal, backups, libraries,
  plugins, community items). New settings (`calendar`, `blockPalette`,
  `updateChannel`) get safe defaults when missing.
- **Plugins:** legacy v1 plugins still load with a deprecation notice. New
  installs always show a trust dialog with permission disclosure; unsigned
  plugins require an explicit trust checkbox. Signed v2 plugins verify with
  ECDSA P-256.
- **Exports:** generated Python (aiogram 3), TypeScript (grammY) and Rust
  (teloxide) are refreshed with v2 hardening (lockfiles, SBOM, admin analytics
  and restore endpoint, seeds SQL when sample data exists, graceful shutdown,
  runtime failover, idempotent update cache). Review generated `.env.example`
  files and do not commit real tokens.

### Steps

1. **Back up first:** in 1.x open each project → **Save file** to download
   `.botforge` copies. Optional: use 2.0's Backup center after upgrading for
   encrypted backups.
2. **Install 2.0.0:** download `BotForge Studio_2.0.0_x64-setup.exe` and
   `SHA256SUMS.txt` from
   [Releases](https://github.com/khiyarusa/botforge-studio/releases/tag/v2.0.0).
   Verify the SHA-256 hash (`Get-FileHash <file> -Algorithm SHA256`). On
   SmartScreen choose **More info → Run anyway** (unsigned build).
3. **Open your projects:** the Home **Continue** card, workspace tabs and recent
   projects are preserved. If a very old `.botforge` file asks to migrate, the
   original is backed up under `botforge.migration-backup.v1.*` and a Restore
   button appears in the banner.
4. **Check settings:** **Advanced → Appearance** now has Language (6 locales),
   Color-safe block colors and Calendar (auto/Jalali/Gregorian); **Motion and
   language** has the same calendar preview; **Updates** has Stable/Beta
   channels and rollback guidance.
5. **Review plugins and community items:** installed plugins are listed in
   **Advanced → Packs & plugins**. v1 plugins show a deprecation notice; v2
   signed plugins verify automatically. Unsigned items require explicit trust
   before install/use.
6. **Re-export and test:** open **Export**, choose Python/TypeScript/Rust and
   run the generated tests (`python -m unittest discover -s tests`,
   `npm test`, or `cargo test --locked`). Keep your data directory and `.env`
   secrets out of version control.
7. **Rollback if needed:** install the previous 1.x release from GitHub Releases
   over 2.0. Projects written by 2.0 use the same project format v3; avoid
   opening projects that use 2.0-only blocks in 1.x (1.x will show a plain
   unsupported-block message). Back up `.botforge` files before rolling back.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| SmartScreen warning | Verify `SHA256SUMS.txt`, then More info → Run anyway |
| Missing project after upgrade | Check **Continue** and workspace tabs; restore from your saved `.botforge` copy via **Open file** |
| Old plugin deprecation notice | It still works; ask the author for a signed `botforge.plugin.v2` version or re-install with explicit trust |
| Export differs from 1.x | Expected: 2.0 adds analytics/restore/seed/runtime hardening files; tests are the source of truth |
| Update check says offline | Use the manual GitHub Releases link; the studio never blocks on network |

## فارسی

### چه تغییر می‌کند

- **نسخه برنامه:** ۱٫۰.x ← ۲٫۰.۰. جعبه‌ابزار از ۹۰/۱۰۴ به **۱۲۲ بلوک**
  می‌رسد؛ شناسه، سوکت و رفتار بلوک‌های قبلی تغییر نکرده است.
- **فایل پروژه:** `.botforge` همان **فرمت نسخه ۳** و IR همان **نسخه ۱** است.
  فایل‌های ساخته‌شده در ۱٫x مستقیم در ۲٫۰ باز می‌شوند؛ فایل‌های قدیمی v1/v2
  همچنان خودکار با پشتیبان در `localStorage` و دکمه برگشت مهاجرت می‌کنند.
- **تنظیمات و پروژه‌های محلی:** همه کلیدهای `botforge.*` در localStorage reused
  می‌شوند (`settings`، `recent-projects`، `project.v1.*`، ژورنال، پشتیبان‌ها،
  کتابخانه‌ها، افزونه‌ها، موارد جامعه). تنظیمات جدید (`calendar`،
  `blockPalette`، `updateChannel`) در صورت نبود مقدار پیش‌فرض امن می‌گیرند.
- **افزونه‌ها:** افزونه‌های قدیمی v1 با هشدار منسوخ‌شدن کار می‌کنند. نصب جدید
  همیشه پنجره اعتماد با افشای مجوزها نشان می‌دهد؛ افزونه بدون امضا چک‌باکس
  اعتماد صریح می‌خواهد. افزونه‌های v2 امضاشده با ECDSA P-256 بررسی می‌شوند.
- **خروجی‌ها:** خروجی‌های Python (aiogram 3)، TypeScript (grammY) و Rust
  (teloxide) با سخت‌سازی نسخه ۲ تازه می‌شوند (lockfile، SBOM، پنل/endpoint
  تحلیلی و بازیابی ادمین، SQL داده اولیه در صورت وجود داده نمونه، خاموشی ملایم،
  failover runtime، کش idempotent). فایل `.env.example` تولیدشده را مرور کن و
  توکن واقعی را کامیت نکن.

### مراحل

۱. **اول پشتیبان بگیر:** در ۱٫x هر پروژه را باز کن و **Save file** بزن تا نسخه
`.botforge` ذخیره شود. بعد از ارتقا می‌توانی از مرکز پشتیبان ۲٫۰ پشتیبان
رمزگذاری‌شده هم بگیری.
۲. **نصب ۲٫۰.۰:** فایل `BotForge Studio_2.0.0_x64-setup.exe` و
`SHA256SUMS.txt` را از [Releases](https://github.com/khiyarusa/botforge-studio/releases/tag/v2.0.0)
بگیر. هش SHA-256 را بررسی کن (`Get-FileHash <file> -Algorithm SHA256`). در
SmartScreen **More info → Run anyway** را بزن (بیلد بدون امضای تجاری).
۳. **بازکردن پروژه‌ها:** کارت **Continue**، تب‌های ورک‌اسپیس و پروژه‌های اخیر
حفظ شده‌اند. اگر فایل `.botforge` خیلی قدیمی درخواست مهاجرت کرد، فایل اصلی در
`botforge.migration-backup.v1.*` پشتیبان می‌شود و دکمه برگشت در بنر می‌آید.
۴. **بررسی تنظیمات:** **Advanced → Appearance** حالا زبان (۶ زبان)، رنگ‌های امن
کوررنگی و تقویم (خودکار/جلالی/میلادی) دارد؛ **Motion and language** پیش‌نمایش
تقویم دارد؛ **Updates** کانال پایدار/بتا و راهنمای برگشت دارد.
۵. **مرور افزونه‌ها و موارد جامعه:** افزونه‌های نصب‌شده در **Advanced → Packs &
plugins** هستند. افزونه‌های v1 هشدار منسوخ‌شدن دارند؛ v2 امضاشده خودکار تأیید
می‌شود. موارد بدون امضا قبل از نصب/استفاده تأیید اعتماد صریح می‌خواهند.
۶. **خروجی و تست دوباره:** **Export** را باز کن، Python/TypeScript/Rust را
انتخاب کن و تست‌های تولیدشده را اجرا کن (`python -m unittest discover -s tests`،
`npm test` یا `cargo test --locked`). پوشه داده و سکرت‌های `.env` را از کنترل
نسخه دور نگه دار.
۷. **برگشت در صورت نیاز:** نصب‌کننده نسخه قبلی ۱٫x را از GitHub Releases روی
۲٫۰ نصب کن. پروژه‌های ساخته‌شده در ۲٫۰ همان فرمت نسخه ۳ را دارند؛ پروژه‌هایی که
بلوک‌های مخصوص ۲٫۰ دارند را در ۱٫x باز نکن (۱٫x پیام ساده بلوک پشتیبانی‌نشده
نشان می‌دهد). قبل از برگشت از فایل‌های `.botforge` پشتیبان بگیر.

### رفع اشکال

| مشکل | راه‌حل |
| --- | --- |
| هشدار SmartScreen | هش را با `SHA256SUMS.txt` چک کن، سپس More info → Run anyway |
| پروژه بعد از ارتقا پیدا نیست | **Continue** و تب‌ها را ببین؛ از نسخه `.botforge` ذخیره‌شده با **Open file** بازیابی کن |
| هشدار منسوخ‌شدن افزونه قدیمی | هنوز کار می‌کند؛ از نویسنده نسخه امضاشده `botforge.plugin.v2` بخواه یا با اعتماد صریح نصب کن |
| خروجی با ۱٫x فرق دارد | طبیعی است: ۲٫۰ فایل‌های تحلیل/بازیابی/seed/سخت‌سازی runtime را اضافه می‌کند؛ تست‌ها مرجع‌اند |
| بررسی به‌روزرسانی آفلاین است | از لینک دستی GitHub Releases استفاده کن؛ استودیو روی شبکه گیر نمی‌کند |
