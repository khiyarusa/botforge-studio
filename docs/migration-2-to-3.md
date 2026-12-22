# Migrating from BotForge Studio 2.x to 3.0

## English

### What changes

- **App version:** 2.0.x → 3.0.0. The toolbox grows to **127 blocks** with five
  AI/memory blocks in stage 31; all existing block types, sockets and behavior
  from 2.0 remain supported.
- **Project files:** `.botforge` stays **format v3**, IR stays **v1**. Files
  created in 2.x open directly in 3.0; older v1/v2 files still migrate forward
  automatically with a backup in `localStorage` and a Restore button.
- **Local settings and projects:** all existing `botforge.*` localStorage keys
  are reused (`settings`, `channel-ops`, `fleet`, journal, backups, libraries,
  plugins, community items). New v3 workspaces (`botforge.channel-ops.v2`,
  `botforge.fleet.v1`) start empty/safe when missing.
- **New feature surfaces:** AI memory designer, Shop builder, Mini Apps pro,
  Channel ops and Fleet & team dialogs are reachable from the editor toolbar.
  They store only configuration/metadata; AI keys stay in `.env` and fleet
  profiles store env variable names only.
- **Exports:** generated Python (aiogram 3), TypeScript (grammY) and Rust
  (teloxide) pick up the 3.0 SBOM tool version and the stage 31–32 runtime
  behavior (AI/memory blocks with `BOTFORGE_AI_MAX_CALLS` cap, exact commerce
  helpers). Run existing tests after re-export; review `.env.example` and never
  commit tokens.
- **Language support:** the Advanced language picker now lists **8 languages**
  including Français and Português (community files with English fallback).

### Steps

1. **Back up first:** in 2.x open each project → **Save file** to download
   `.botforge` copies. Optional: use 2.0's Backup center for encrypted backups.
2. **Install 3.0.0:** download `BotForge Studio_3.0.0_x64-setup.exe` and
   `SHA256SUMS.txt` from
   [Releases](https://github.com/khiyarusa/botforge-studio/releases/tag/v3.0.0).
   Verify the SHA-256 hash (`Get-FileHash <file> -Algorithm SHA256`). On
   SmartScreen choose **More info → Run anyway** (unsigned build).
3. **Open your projects:** the Home **Continue** card, workspace tabs and recent
   projects are preserved. If an old `.botforge` file asks to migrate, the
   original is backed up under `botforge.migration-backup.v1.*` and a Restore
   button appears in the banner.
4. **Try the new workspaces:** editor toolbar buttons open AI memory, Shop
   builder, Mini Apps pro, Channels & groups ops and Bot fleet & team. Existing
   projects do not need to use them; unknown optional settings fall back safely.
5. **Review plugins and community items:** installed plugins remain listed in
   **Advanced → Packs & plugins**. Legacy v1 plugins still show a deprecation
   notice; signed v2 plugins verify automatically; unsigned items require
   explicit trust before install/use.
6. **Re-export and test:** open **Export**, choose Python/TypeScript/Rust and
   run the generated tests (`python -m unittest discover -s tests`,
   `npm test`, or `cargo test --locked`). Keep your data directory and `.env`
   secrets out of version control.
7. **Rollback if needed:** install the previous 2.x release from GitHub Releases
   over 3.0. Projects written by 3.0 still use format v3; avoid opening projects
   that use the five new 3.0-only AI/memory blocks in 2.x (it will show a plain
   unsupported-block message). Back up `.botforge` files before rolling back.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| SmartScreen warning | Verify `SHA256SUMS.txt`, then More info → Run anyway |
| Missing project after upgrade | Check **Continue** and workspace tabs; restore from your saved `.botforge` copy via **Open file** |
| Old plugin deprecation notice | It still works; ask the author for a signed `botforge.plugin.v2` version or re-install with explicit trust |
| Export differs from 2.x | Expected: 3.0 updates the SBOM tool version to 3.0.0 and includes stage 31–32 AI/commerce helpers; tests are the source of truth |
| Update check says offline | Use the manual GitHub Releases link; the studio never blocks on network |
| New dialog starts empty | 3.0 workspaces start from safe defaults; existing projects/settings are untouched |

## فارسی

### چه تغییر می‌کند

- **نسخه برنامه:** ۲٫۰.x ← ۳٫۰.۰. جعبه‌ابزار با پنج بلوک هوش مصنوعی/حافظه در
  مرحله ۳۱ به **۱۲۷ بلوک** می‌رسد؛ همه شناسه‌ها، سوکت‌ها و رفتار بلوک‌های قبلی
  ۲٫۰ حفظ شده‌اند.
- **فایل پروژه:** `.botforge` همان **فرمت نسخه ۳** و IR همان **نسخه ۱** است.
  فایل‌های ساخته‌شده در ۲٫x مستقیم در ۳٫۰ باز می‌شوند؛ فایل‌های قدیمی v1/v2
  همچنان خودکار با پشتیبان در `localStorage` و دکمه بازگرداندن مهاجرت می‌کنند.
- **تنظیمات و پروژه‌های محلی:** همه کلیدهای قبلی `botforge.*` در localStorage
  استفاده می‌شوند (`settings`، `channel-ops`، `fleet`، ژورنال، پشتیبان‌ها،
  کتابخانه‌ها، افزونه‌ها، موارد جامعه). فضای کاری‌های جدید نسخه ۳
  (`botforge.channel-ops.v2`، `botforge.fleet.v1`) در صورت نبود، خالی/امن شروع
  می‌شوند.
- **بخش‌های جدید:** طراح حافظه هوش مصنوعی، ساخت فروشگاه، مینی‌اپ حرفه‌ای،
  عملیات کانال و ناوگان و تیم از نوار ابزار ویرایشگر در دسترس‌اند و فقط
  تنظیمات/متادیتا ذخیره می‌کنند؛ کلیدهای هوش مصنوعی در `.env` و پروفایل‌های
  ناوگان فقط نام متغیر env را نگه می‌دارند.
- **خروجی‌ها:** خروجی‌های Python (aiogram 3)، TypeScript (grammY) و Rust
  (teloxide) نسخه ابزار SBOM ۳٫۰ و رفتار runtime مراحل ۳۱–۳۲ (بلوک‌های
  هوش مصنوعی/حافظه با سقف `BOTFORGE_AI_MAX_CALLS` و کمک‌تابع‌های تجارت دقیق) را
  می‌گیرند. بعد از خروجی مجدد تست‌ها را اجرا کن؛ `.env.example` را مرور کن و
  توکن واقعی را کامیت نکن.
- **زبان‌ها:** انتخاب‌گر زبان Advanced اکنون **۸ زبان** شامل Français و Português
  (فایل‌های جامعه با بازگشت به انگلیسی) نشان می‌دهد.

### مراحل

۱. **اول پشتیبان بگیر:** در ۲٫x هر پروژه را باز کن و **Save file** بزن تا نسخه
`.botforge` ذخیره شود. اختیاری: از مرکز پشتیبان ۲٫۰ پشتیبان رمزگذاری‌شده بگیر.
۲. **نصب ۳٫۰.۰:** فایل `BotForge Studio_3.0.0_x64-setup.exe` و
`SHA256SUMS.txt` را از [Releases](https://github.com/khiyarusa/botforge-studio/releases/tag/v3.0.0)
بگیر. هش SHA-256 را بررسی کن (`Get-FileHash <file> -Algorithm SHA256`). در
SmartScreen **More info → Run anyway** را بزن (بیلد بدون امضای تجاری).
۳. **بازکردن پروژه‌ها:** کارت **Continue**، تب‌های ورک‌اسپیس و پروژه‌های اخیر
حفظ شده‌اند. اگر فایل `.botforge` قدیمی درخواست مهاجرت کرد، فایل اصلی در
`botforge.migration-backup.v1.*` پشتیبان می‌شود و دکمه بازگرداندن در بنر می‌آید.
۴. **امتحان بخش‌های جدید:** دکمه‌های نوار ابزار ویرایشگر حافظه هوش مصنوعی، ساخت
فروشگاه، مینی‌اپ حرفه‌ای، عملیات کانال و ناوگان و تیم را باز می‌کنند. پروژه‌های
قبلی لازم نیست از آن‌ها استفاده کنند؛ تنظیمات اختیاری ناشناخته مقدار امن
می‌گیرند.
۵. **مرور افزونه‌ها و موارد جامعه:** افزونه‌های نصب‌شده در **Advanced → Packs &
plugins** هستند. افزونه‌های v1 هشدار منسوخ‌شدن دارند؛ v2 امضاشده خودکار تأیید
می‌شود. موارد بدون امضا قبل از نصب/استفاده تأیید اعتماد صریح می‌خواهند.
۶. **خروجی و تست دوباره:** **Export** را باز کن، Python/TypeScript/Rust را
انتخاب کن و تست‌های تولیدشده را اجرا کن (`python -m unittest discover -s tests`،
`npm test` یا `cargo test --locked`). پوشه داده و سکرت‌های `.env` را از کنترل
نسخه دور نگه دار.
۷. **برگشت در صورت نیاز:** نصب‌کننده نسخه قبلی ۲٫x را از GitHub Releases روی
۳٫۰ نصب کن. پروژه‌های ساخته‌شده در ۳٫۰ همان فرمت نسخه ۳ را دارند؛ پروژه‌هایی که
پنج بلوک جدید هوش مصنوعی/حافظه ۳٫۰ را دارند در ۲٫x باز نکن (پیام ساده بلوک
پشتیبانی‌نشده نشان می‌دهد). قبل از برگشت از فایل‌های `.botforge` پشتیبان بگیر.

### رفع اشکال

| مشکل | راه‌حل |
| --- | --- |
| هشدار SmartScreen | هش را با `SHA256SUMS.txt` چک کن، سپس More info → Run anyway |
| پروژه بعد از ارتقا پیدا نیست | **Continue** و تب‌ها را ببین؛ از نسخه `.botforge` ذخیره‌شده با **Open file** بازیابی کن |
| هشدار منسوخ‌شدن افزونه قدیمی | هنوز کار می‌کند؛ از نویسنده نسخه امضاشده `botforge.plugin.v2` بخواه یا با اعتماد صریح نصب کن |
| خروجی با ۲٫x فرق دارد | طبیعی است: ۳٫۰ نسخه ابزار SBOM را به ۳٫۰.۰ و کمک‌تابع‌های هوش مصنوعی/تجارت مراحل ۳۱–۳۲ را اضافه می‌کند؛ تست‌ها مرجع‌اند |
| بررسی به‌روزرسانی آفلاین است | از لینک دستی GitHub Releases استفاده کن؛ استودیو روی شبکه گیر نمی‌کند |
| دیالوگ جدید خالی است | فضای کاری‌های ۳٫۰ از مقدار امن شروع می‌شوند؛ پروژه‌ها/تنظیمات قبلی دست‌نخورده‌اند |
