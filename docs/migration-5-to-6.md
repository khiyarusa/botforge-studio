# Migrate from BotForge Studio 5.x to 6.0 / مهاجرت از ۵٫x به ۶٫۰

## English

1. **Backup first.** Open Advanced → Backup center in 5.x and save a backup, or
   copy your `.botforge` files. 6.0 does not delete projects, blocks or settings.
2. **Install 6.0.0.** Run `BotForge.Studio_6.0.0_x64-setup.exe`. It installs for
   the current user without admin rights and keeps existing projects, backups
   and local settings.
3. **Open your project.** Project format version 3 and IR version 5 are
   unchanged; v1–v5 `.botforge` files still open through the existing raw
   backup/migration path. No new IR migration is needed for a 5.0 file.
4. **What looks different.** The editor now uses a slim top bar, a slim right
   rail (physical right in Persian too), floating panels, and an About section
   at the end of Advanced. Text buttons truncate with a tooltip instead of
   wrapping into narrow columns.
5. **New project dialog.** The first screen shows three main bot goals; the
   other three are under “More bot types / گونه‌های دیگر ربات”. All six
   templates are still present.
6. **Secrets and exports.** Tokens stay in `.env` or the OS keychain. Exports
   remain deterministic Python, TypeScript and Rust with database migrations
   and tests; the visual Database Designer workflow is unchanged.

### Rollback

To return to 5.0: uninstall 6.0 from Windows Settings → Apps and install the
5.0.0 installer from GitHub Releases. Projects saved in 6.0 still use the same
project format (v3) and IR v5, so they open in 5.0.0. Local settings are
compatible; newer fields are ignored by older builds.

## فارسی

۱. **اول پشتیبان بگیر.** در نسخه ۵ از Advanced ← مرکز پشتیبان پشتیبان بگیر یا
فایل‌های `.botforge` را کپی کن. نسخه ۶ پروژه، بلوک یا تنظیمات را حذف نمی‌کند.
۲. **نسخه ۶٫۰٫۰ را نصب کن.** فایل `BotForge.Studio_6.0.0_x64-setup.exe` را اجرا
کن؛ برای کاربر فعلی و بدون دسترسی مدیر نصب می‌شود و پروژه‌ها، پشتیبان‌ها و
تنظیمات محلی سر جایشان می‌مانند.
۳. **پروژه‌ات را باز کن.** فرمت پروژه نسخه ۳ و IR نسخه ۵ عوض نشده‌اند؛ فایل‌های
v1 تا v5 از همان مسیر پشتیبان خام و مهاجرت باز می‌شوند. برای فایل نسخه ۵ مهاجرت
تازه‌ای لازم نیست.
۴. **چه چیزی فرق کرده؟** ویرایشگر نوار بالای باریک، نوار کناری باریک در سمت راست
   فیزیکی (در فارسی هم راست)، پنل‌های شناور و بخش درباره در انتهای Advanced دارد.
   دکمه‌های متنی به‌جای شکستن عمودی با سه‌نقطه کوتاه می‌شوند.
۵. **پنجره پروژه تازه.** صفحه اول سه هدف اصلی ربات را نشان می‌دهد؛ سه هدف دیگر
   زیر «گونه‌های دیگر ربات» هستند. هر شش قالب سر جایشان هستند.
۶. **رازها و خروجی‌ها.** توکن‌ها فقط در `.env` یا گاوصندوق سیستم می‌مانند.
   خروجی Python، TypeScript و Rust با مهاجرت دیتابیس و تست‌ها همان‌طور قطعی است
   و جریان طراح بصری دیتابیس تغییری نکرده است.

### برگشت

برای برگشت به ۵٫۰: نسخه ۶ را از Windows Settings ← Apps حذف کن و نصب‌کننده
۵٫۰٫۰ را از GitHub Releases نصب کن. پروژه‌های ذخیره‌شده در ۶ همچنان فرمت نسخه ۳ و
IR نسخه ۵ دارند و در ۵٫۰٫۰ باز می‌شوند. تنظیمات محلی سازگارند و فیلدهای تازه در
نسخه قدیمی نادیده گرفته می‌شوند.
