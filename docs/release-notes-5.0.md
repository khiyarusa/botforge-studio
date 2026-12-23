# BotForge Studio 5.0 — Release Notes / یادداشت انتشار ۵٫۰

تاریخ: ۲۳ دسامبر ۲۰۲۶ · Windows 10/11 x64 · MIT OR Apache-2.0

## English — simpler, stronger, more complete, ready for real work

BotForge Studio 5.0 is our biggest quality release. Projects from 1.x–4.x open
with an automatic raw backup and rollback, exports stay byte-identical, and
the beginner home is calmer than ever. Nothing that worked before was removed.

### What is new for you

- **Three-choice home + goal wizard (stages 51–52).** Make a bot, Continue and
  Learn are the only primary choices. Pick a plain goal (shop, group, quiz,
  booking, channel, game) and get a real working starter. Learn has four full
  quest chains, six animated concept demos and a safe sandbox with undo.
- **Powerful blocks and database pro (stage 53).** 129 blocks including new
  **Send reminder** and **Save web app data**, one-click socket converters,
  rename/usage/duplicate/extract refactor tools that keep behavior identical,
  safe parameterized database queries, relation layout and data-loss warnings.
- **Simulator and debugger pro (stage 54).** Step forward and back in time,
  inspect variable/database diffs, set breakpoints, run personas (admin,
  member, banned, Persian users), record/replay byte-identically, turn a bug
  report into a scenario test, test bursts and Telegram 429/5xx backoff, and
  get plain block-level error traces.
- **One-click export, deploy and operate (stage 55).** Plain export wizard,
  secret scanner that blocks planted tokens before export, OS keychain token
  vault, copy-paste local/Docker/VPS guides with HTTPS webhook help, an
  **Is my bot alive?** report, backup before deploy, dry-run migration warnings
  and one-click rollback that keeps your data.
- **Lighter for weak computers (stage 56).** Cold start ≤1.5s, 2,000-block open
  ≤900ms, 160MB idle budget, 499KiB total JS budget, a tested 4x-CPU/128MB
  offline profile and adaptive reduced-motion/low-end quality.
- **Alive design, accessibility and RTL (stage 57).** Single token source,
  light/dark/high-contrast themes, RTL-mirrored icons, 30 axe-checked screens
  with zero serious issues, 125%/150% scaling checks, and a refreshed 64-image
  screenshot pack with a human-approved hash manifest.
- **Reliability, security and privacy (stage 58).** Kill-tested autosave
  journal, versioned checksummed snapshots and bundles, strict Tauri CSP with
  least-privilege capabilities, zero telemetry, an in-app fa/en privacy page
  and a transparent support bundle that never includes tokens or project files.
- **IR v5 and reproducible codegen (stage 50).** Old IR v1–v4 migrates to v5
  with preview, backup and rollback; unknown fields are preserved; golden tests
  pin byte-identical Python/TypeScript/Rust exports.

### Install

1. Download `BotForge.Studio_5.0.0_x64-setup.exe` and `SHA256SUMS.txt` from
   the GitHub Release.
2. Verify with `Get-FileHash .\BotForge.Studio_5.0.0_x64-setup.exe -Algorithm SHA256`
   if you like, then run the installer (no admin rights needed).
3. Unsigned builds may show SmartScreen: choose **More info → Run anyway** only
   for this official release page.

See [docs/migration-4-to-5.md](migration-4-to-5.md),
[docs/25-windows-install.md](25-windows-install.md) and the screenshot review
pack in `docs/review/v5/README.md`.

## فارسی — ساده‌تر، قوی‌تر، کامل‌تر، آماده کار واقعی

BotForge Studio 5.0 بزرگ‌ترین نسخه کیفیت ماست. پروژه‌های ۱.x تا 4.x با پشتیبان
خام خودکار و امکان برگشت باز می‌شوند، خروجی‌ها بایت‌به‌بایت یکسان می‌مانند و خانه
مبتدی آرام‌تر از همیشه است. هیچ قابلیت قبلی حذف نشد.

### چه چیز تازه‌ای برای تو دارد

- **خانه سه‌انتخابی + جادوگر هدف (مراحل ۵۱–۵۲).** فقط ساخت ربات، ادامه و یاد
  بگیر اصلی هستند. یک هدف ساده (فروشگاه، گروه، کوییز، نوبت، کانال، بازی) را
  انتخاب کن تا ربات واقعی آماده بگیری. یادگیری چهار زنجیره کامل، شش نمایش
  انیمیشنی مفهوم و جعبه تمرین امن با برگشت دارد.
- **بلوک‌های قدرتمند و دیتابیس حرفه‌ای (مرحله ۵۳).** ۱۲۹ بلوک شامل
  **یادآوری بفرست** و **ذخیره داده وب‌اپ**، مبدل یک‌کلیکی سوکت، ابزار تغییر نام/
  کاربرد/کپی/تابع قابل‌استفاده با رفتار یکسان، پرس‌وجوی پارامتری امن، گراف
  رابطه و هشدار از دست رفتن داده.
- **شبیه‌ساز و دیباگر حرفه‌ای (مرحله ۵۴).** سفر در زمان، تفاوت متغیر/دیتابیس،
  نقطه توقف، شخصیت‌های مدیر/عضو/مسدود/فارسی‌زبان، ضبط و بازپخش بایت‌یکسان،
  سناریو از گزارش باگ، تست انبوه و تلاش دوباره ۴۲۹/۵xx تلگرام، رد خطای بلوکی
  با زبان ساده.
- **خروجی، استقرار و بهره‌برداری یک‌کلیکی (مرحله ۵۵).** جادوگر ساده، اسکنر راز
  که توکن کاشته‌شده را قبل از خروجی می‌گیرد، گاوصندوق توکن سیستم‌عامل، راهنمای
  کپی‌پیست رایانه/داکر/VPS با HTTPS، گزارش «رباتم زنده است؟»، پشتیبان قبل از
  استقرار، هشدار مهاجرت خشک و برگشت یک‌کلیکی با حفظ داده.
- **سبک‌تر برای سیستم‌های ضعیف (مرحله ۵۶).** شروع سرد ≤۱٫۵ ثانیه، بازکردن ۲۰۰۰
  بلوک ≤۹۰۰ms، سقف حافظه بی‌کار ۱۶۰MB، بودجه کل JS ۴۹۹KiB، پروفایل آفلاین با
  ۴ برابر کندی CPU و ۱۲۸MB و کیفیت تطبیقی.
- **دیزاین زنده، دسترسی‌پذیری و RTL (مرحله ۵۷).** منبع واحد توکن، تم روشن/تیره/
  کنتراست بالا، آیکون‌های قرینه RTL، ۳۰ صفحه بررسی‌شده axe بدون خطای جدی، بررسی
  بزرگ‌نمایی ۱۲۵٪/۱۵۰٪ و بسته تازه ۶۴ تصویری با مانیفست هش و تأیید انسانی.
- **قابلیت اطمینان، امنیت و حریم خصوصی (مرحله ۵۸).** ژورنال autosave با تست
  kill واقعی، snapshot و بسته نسخه‌دار با checksum، CSP سخت‌گیرانه Tauri با
  حداقل دسترسی، تلمتری صفر، صفحه حریم خصوصی دوزبانه و بسته پشتیبانی شفاف که
  هرگز توکن یا فایل پروژه را ندارد.
- **IR نسخه ۵ و خروجی قطعی (مرحله ۵۰).** IR قدیمی v1–v4 با پیش‌نمایش، پشتیبان و
  برگشت به v5 می‌رود؛ فیلدهای ناشناس حفظ می‌شوند؛ تست طلایی خروجی بایت‌یکسان
  پایتون/تایپ‌اسکریپت/راست را تضمین می‌کند.

### نصب

۱. فایل `BotForge.Studio_5.0.0_x64-setup.exe` و `SHA256SUMS.txt` را از GitHub
Release بگیر.
۲. اگر خواستی با `Get-FileHash` بررسی کن، بعد نصب‌کننده را اجرا کن (دسترسی مدیر
لازم نیست).
۳. بیلدهای بدون امضا ممکن است SmartScreen نشان دهند: فقط در همین صفحه رسمی
«More info ← Run anyway» را بزن.

راهنمای کامل در [docs/migration-4-to-5.md](migration-4-to-5.md)،
[docs/25-windows-install.md](25-windows-install.md) و بسته بررسی اسکرین‌شات
`docs/review/v5/README.md`.
