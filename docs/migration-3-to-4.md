# Migrate from BotForge Studio 3.x to 4.0 / مهاجرت از ۳٫x به ۴٫۰

## English

1. **Backup first.** In 3.x open Settings → Backup center and save a backup
   (or copy your `.botforge` files). Nothing in 4.0 deletes projects or blocks.
2. **Install 4.0.0.** Run `BotForge Studio_4.0.0_x64-setup.exe`. It installs
   for the current user; no admin rights needed.
3. **Open your project.** Existing v1, v2 and v3 `.botforge` files open directly.
   A raw migration backup is kept automatically the first time an old file is
   opened (`botforge.migration-backup.v1.<id>`).
4. **New defaults.** 4.0 starts in **Beginner** mode with calmer home and
   toolbar. Your data is untouched: switch to **Creator** or **Pro** in
   Settings to see every advanced tool again. The choice is saved and reversible.
5. **Exports.** Pick a plain goal in the export wizard. Every export now also
   contains `README-BEGINNER.md` and `.env.example`; your generated bot code is
   compatible with the 3.x exports (same block behavior).
6. **Your token.** Tokens still belong only in `.env` (or the system keychain
   for bot profiles). 4.0 masks token-like text in checklist checks and
   support logs.

### Rollback / برگشت

If you need 3.0 back: uninstall 4.0 from Windows Settings → Apps, then install
the 3.0.0 installer from the GitHub Release page. Projects saved by 4.0 keep
the same project file format version (3), so they open in 3.0 without data
loss. Local settings stay compatible; new 4.0-only fields are ignored by 3.0.

## فارسی

۱. **اول پشتیبان بگیر.** در نسخه ۳ از تنظیمات ← مرکز پشتیبان یک پشتیبان ذخیره
کن (یا فایل‌های `.botforge` را کپی کن). نسخه ۴ هیچ پروژه یا بلوکی را حذف نمی‌کند.
۲. **نسخه ۴٫۰٫۰ را نصب کن.** فایل `BotForge Studio_4.0.0_x64-setup.exe` را
اجرا کن. برای کاربر فعلی نصب می‌شود؛ دسترسی مدیر لازم نیست.
۳. **پروژه‌ات را باز کن.** فایل‌های نسخه‌های ۱، ۲ و ۳ مستقیم باز می‌شوند. اولین
بار که فایل قدیمی باز شود، یک پشتیبان خام مهاجرت خودکار نگه داشته می‌شود.
۴. **پیش‌فرض‌های تازه.** نسخه ۴ در حالت **مبتدی** با خانه و نوار ابزار آرام‌تر
شروع می‌کند. داده‌ات دست‌نخورده است: در تنظیمات به حالت **سازنده** یا **حرفه‌ای**
برو تا همه ابزارها برگردند. این انتخاب ذخیره و برگشت‌پذیر است.
۵. **خروجی‌ها.** در جادوگر خروجی یک هدف ساده انتخاب کن. هر خروجی حالا
`README-BEGINNER.md` و `.env.example` هم دارد؛ کد ربات ساخته‌شده با خروجی ۳٫x
سازگار است.
۶. **توکن تو.** توکن فقط در `.env` (یا keychain سیستم برای پروفایل ربات‌ها) می‌ماند.
نسخه ۴ متن شبیه توکن را در چک‌لیست و گزارش پشتیبانی ماسک می‌کند.

### برگشت

اگر نسخه ۳٫۰ را خواستی: نسخه ۴ را از Windows Settings ← Apps حذف کن و نصب‌کننده
۳٫۰٫۰ را از صفحه GitHub Release نصب کن. پروژه‌های ذخیره‌شده با ۴٫۰ همان نسخه
فرمت پروژه (۳) را دارند و بدون از دست رفتن داده در ۳٫۰ باز می‌شوند.
