# نصب و به‌روزرسانی ویندوز ۱۰/۱۱

## دانلود و نصب در چند دقیقه

1. از صفحه دانلود [site/index.html](../site/index.html) یا بخش Releases مخزن، فایل نصب NSIS با نام `BotForge Studio_4.0.0_x64-setup.exe` (در صفحه GitHub به‌شکل `BotForge.Studio_4.0.0_x64-setup.exe` نمایش داده می‌شود) و فایل `SHA256SUMS.txt` را بگیر.
2. روی فایل نصب دوبار کلیک کن. نصب‌کننده NSIS برای کاربر فعلی (`currentUser`) نصب می‌کند و به دسترسی Administrator نیاز ندارد؛ زبان English یا Farsi را می‌توانی انتخاب کنی.
3. اگر WebView2 روی سیستم نباشد، نصب‌کننده bootstrapper آن را به‌صورت خودکار و بی‌صدا نصب می‌کند؛ فقط اتصال اینترنت لازم است. (برای نصب کامل آفلاین می‌توان در آینده `offlineInstaller` را انتخاب کرد که حجم نصب‌کننده را حدود ۱۲۷ مگابایت بیشتر می‌کند.)
4. بعد از Finish، BotForge Studio از Start menu یا میان‌بر دسکتاپ باز می‌شود. هیچ Python، Node یا Rust برای استفاده از استودیو لازم نیست؛ فقط برای اجرای خروجی‌های خودت به آن‌ها نیاز داری.

## هشدار SmartScreen و امضای کد

بیلدهای ۳٫۰ هنوز **امضای کد تجاری** ندارند؛ بنابراین ممکن است ویندوز پیام «Windows protected your PC» را نشان دهد. این طبیعی است: روی **More info** بزن و بعد **Run anyway** را انتخاب کن. اگر می‌خواهی مطمئن شوی فایل دست‌کاری نشده، هش فایل را با `SHA256SUMS.txt` مقایسه کن:

```powershell
Get-FileHash .\BotForge\ Studio_4.0.0_x64-setup.exe -Algorithm SHA256
```

اگر در آینده گواهی EV/Code Signing تنظیم شود، همان نصب‌کننده بدون تغییر رفتار کاربر امضا می‌شود؛ تا آن زمان هشدار SmartScreen شفاف در سایت، README و همین راهنما توضیح داده شده است.

## آپدیت خودکار از GitHub Releases

- در استودیو، **Advanced → Updates → Check for updates** نسخه فعلی را با آخرین Release در GitHub مقایسه می‌کند (شبکه فقط برای همین بررسی استفاده می‌شود؛ بقیه اپ آفلاین است).
- اگر نسخه جدید باشد، دکمه **Open download page** مستقیم فایل نصب `.exe` همان Release را باز می‌کند. نصب نسخه جدید روی نسخه قبلی انجام می‌شود و **پروژه‌های ذخیره‌شده در `localStorage` و پشتیبان‌های مهاجرت را پاک نمی‌کند**.
- اگر اتصال قطع یا GitHub در دسترس نبود، پیام ساده نشان داده می‌شود و لینک صفحه Releases همیشه در دسترس است؛ اپ هرگز به‌خاطر خطای شبکه نمی‌خوابد.

## مسیر مهاجرت پروژه‌های قدیمی

- فایل‌های `.botforge` نسخه‌های ۱ و ۲ هنگام باز شدن خودکار به فرمت نسخه ۳ (IR نسخه‌دار + دیتابیس + سناریوها) مهاجرت می‌کنند و یک **پشتیبان** از فایل قدیمی در `localStorage` نگه داشته می‌شود. دکمه بازگرداندن پشتیبان در همان بنر مهاجرت است. راهنمای کامل مهاجرت ۲٫x به ۳٫۰ در `docs/migration-2-to-3.md` است (راهنمای ۱٫x به ۲٫۰ در `docs/migration-1-to-2.md`).
- به‌روزرسانی اپ نسخه ۳٫۰ به بعد هم `formatVersion` فعلی را حفظ می‌کند؛ پروژه‌های ساخته‌شده در ۱٫۰ با نسخه‌های جدیدتر بدون از دست رفتن بلوک‌ها باز می‌شوند (و اگر فایل از نسخه جدیدتر باشد، پیام ساده آپدیت اپ نشان داده می‌شود).
- تست‌های `project-file.test.ts` و `quality/release.test.ts` باز شدن fixture قدیمی، پشتیبان‌گیری و نسخه‌بندی را در CI تضمین می‌کنند.

## حذف، برگشت و گزارش مشکل

- حذف از Settings → Apps → BotForge Studio یا Uninstall منوی Start. پروژه‌های محلی در مرورگر/وب‌ویو دستگاه می‌مانند؛ قبل از حذف کامل، از **Save file** در ویرایشگر فایل `.botforge` بگیر.
- برای برگشت به نسخه قبلی، نصب‌کننده همان Release قبلی را از GitHub Releases نصب کن؛ پروژه‌ها سازگار می‌مانند.
- اگر مشکلی دیدی، **Advanced → Report a bug** گزارش امن (بدون توکن/چت/بلوک) را کپی یا دانلود کن و در Issue بگذار.

## English summary

Download the NSIS setup from [Releases](https://github.com/khiyarusa/botforge-studio/releases/latest). Run it as a normal Windows 10/11 x64 user (no admin needed); WebView2 is bootstrapped automatically when missing. Unsigned builds may show SmartScreen: choose **More info → Run anyway** and verify `SHA256SUMS.txt` if you like. Use **Advanced → Updates** to pick Stable or Beta channel and check GitHub Releases; upgrades keep local projects and migration backups intact. To roll back, install the previous release from GitHub Releases (see `docs/release-notes-4.0.md` and `docs/migration-2-to-3.md`). Old v1/v2 `.botforge` files migrate to v3 with an automatic backup and restore button; 2.x → 4.0 migration is documented in `docs/migration-2-to-3.md` (and 1.x → 2.0 in `docs/migration-1-to-2.md`). Uninstall via Windows Settings; save `.botforge` files first if you want a portable copy.
