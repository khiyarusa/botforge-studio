# Migrate from BotForge Studio 4.x to 5.0 / مهاجرت از ۴٫x به ۵٫۰

## English

1. **Backup first.** In 4.x open Settings → Backup center and save a backup (or
   copy your `.botforge` files). 5.0 never deletes projects or blocks.
2. **Install 5.0.0.** Run `BotForge.Studio_5.0.0_x64-setup.exe`; it installs for
   the current user without admin rights. Your projects, settings and backups
   stay in place.
3. **Open your project.** Project files keep format version 3. IR v1–v4 is
   upgraded to IR v5 automatically; before saving, BotForge stores the raw
   original as `botforge.ir-v5-backup.<projectId>` and shows a dry-run diff.
   Unknown/plugin fields are preserved.
4. **New home.** Home has three choices (Make a bot, Continue, Learn). Templates,
   examples and the first tour are under **More ways**; Ctrl+K searches
   everything. No projects were removed.
5. **Secrets stay secret.** Old tokens in blocks are caught by the export
   scanner. Put your token in the OS vault or `.env` only; exported
   `README-BEGINNER.md` and `.env.example` are added automatically.
6. **Exports.** Generated Python, TypeScript and Rust code is still
   deterministic and behavior-compatible with 4.x. New blocks
   `schedule_reminder` and `webapp_data_save` only appear if you add them.

### Rollback / برگشت

To return to 4.0: uninstall 5.0 from Windows Settings → Apps and install the
4.0.0 installer from GitHub Releases. Project files saved by 4.0 still open in
4.0; projects saved by 5.0 use IR v5, so if you may roll back, restore the raw
IR backup saved at `botforge.ir-v5-backup.<projectId>` (or your 4.0 backup)
before opening in 4.0. Local settings are compatible; new fields are ignored.

## فارسی

۱. **اول پشتیبان بگیر.** در نسخه ۴ از تنظیمات ← مرکز پشتیبان پشتیبان بگیر (یا
فایل‌های `.botforge` را کپی کن). نسخه ۵ هیچ پروژه یا بلوکی را حذف نمی‌کند.
۲. **نسخه ۵٫۰٫۰ را نصب کن.** فایل `BotForge.Studio_5.0.0_x64-setup.exe` را اجرا
کن؛ برای کاربر فعلی و بدون دسترسی مدیر نصب می‌شود. پروژه‌ها، تنظیمات و
پشتیبان‌ها سر جایشان می‌مانند.
۳. **پروژه‌ات را باز کن.** فرمت فایل پروژه همان نسخه ۳ است. IR نسخه ۱ تا ۴
خودکار به v5 ارتقا می‌یابد؛ قبل از ذخیره، نسخه خام اصلی در
`botforge.ir-v5-backup.<projectId>` نگه داشته می‌شود و پیش‌نمایش تفاوت نشان
داده می‌شود. فیلدهای ناشناس/پلاگین حفظ می‌شوند.
۴. **خانه تازه.** خانه سه انتخاب دارد (ساخت ربات، ادامه، یاد بگیر). قالب‌ها،
نمونه‌ها و تور اول زیر «راه‌های بیشتر» هستند؛ Ctrl+K همه‌چیز را می‌گردد.
۵. **رازها محرمانه می‌مانند.** توکن‌های قدیمی داخل بلوک با اسکنر خروجی گرفته
می‌شوند. توکن را فقط در گاوصندوق سیستم یا `.env` بگذار؛
`README-BEGINNER.md` و `.env.example` خودکار به خروجی اضافه می‌شوند.
۶. **خروجی‌ها.** کد پایتون/تایپ‌اسکریپت/راست همچنان قطعی و سازگار با ۴٫x است.
بلوک‌های تازه فقط اگر خودت اضافه کنی ظاهر می‌شوند.

### برگشت

برای برگشت به ۴٫۰: نسخه ۵ را از Windows Settings ← Apps حذف کن و نصب‌کننده
۴٫۰٫۰ را از GitHub Releases نصب کن. پروژه‌های ذخیره‌شده با ۴٫۰ در ۴٫۰ باز
می‌شوند؛ پروژه‌های ذخیره‌شده با ۵٫۰ از IR v5 استفاده می‌کنند، پس اگر ممکن است
برگردی، قبل از باز کردن در ۴٫۰، پشتیبان خام IR ذخیره‌شده در
`botforge.ir-v5-backup.<projectId>` (یا پشتیبان ۴٫۰) را بازیابی کن. تنظیمات
محلی سازگارند و فیلدهای تازه نادیده گرفته می‌شوند.
