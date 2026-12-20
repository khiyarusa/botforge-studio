# یادداشت انتشار BotForge Studio 1.0 / Release notes 1.0

تاریخ: ۲۰ دسامبر ۲۰۲۶ · Windows 10/11 x64

## چه چیزهای تازه‌ای در ۱٫۰ هست؟

- **استودیوی کامل بدون کد:** ۹۰ بلوک در ۱۱ دسته برای تلگرام، دیتابیس، بازی و اقتصاد، فروشگاه، API، هوش مصنوعی و اتوماسیون.
- **سه خروجی تمیز:** Python (aiogram 3)، TypeScript (grammY) و Rust (teloxide) با گزینه‌های تک‌فایلی/چندفایلی، پولینگ/وب‌هوک، Docker، README دوزبانه و تست‌های ترابری فرضی.
- **شبیه‌ساز، بررسی پروژه و تست سناریو:** بدون توکن امتحان کن؛ خطاها با زبان ساده و راه‌حل؛ اقتصاد اتمی، دیتابیس با مایگریشن امن و سرویس‌های بیرونی مقاوم.
- **آموزش تعاملی:** مسیر شش‌درسی با راهنمای قدم‌به‌قدم، برجسته‌سازی بلوک، نشان، ذخیره پیشرفت و دکمه «توضیح بده» روی هر بلوک/خطا/تنظیم خروجی.
- **ویندوز:** نصبی NSIS با WebView2 خودکار، نصب بدون Administrator، بررسی به‌روزرسانی از GitHub Releases، گزارش باگ خصوصی و مستندات فارسی/انگلیسی.
- **کیفیت:** فازینگ قطعی فایل پروژه/IR/شبیه‌ساز، تست‌های رفتاری سه‌زبانه، بنچمارک‌های منتشرشده با روند و CI سبز اوبونتو/ویندوز.

## به‌روزرسانی و مهاجرت

- پروژه‌های نسخه‌های قبل (`.botforge` v1/v2) خودکار به v3 مهاجرت می‌کنند و فایل اصلی در پشتیبان می‌ماند؛ دکمه بازگرداندن در بنر مهاجرت و در `localStorage` موجود است.
- نصب نسخه ۱٫۰ روی نصب قبلی یا نصب مجدد، پروژه‌ها و پشتیبان‌ها را پاک نمی‌کند. برای انتقال بین کامپیوترها از **Save file** فایل `.botforge` بگیر.
- به‌روزرسانی را از **Advanced → Updates** بررسی کن یا از صفحه Releases فایل نصب و `SHA256SUMS.txt` را بگیر.
- هشدار SmartScreen به‌خاطر نبود امضای کد تجاری طبیعی است: **More info → Run anyway** (هش فایل را می‌توانی با `SHA256SUMS.txt` چک کنی).

## محدودیت‌های شناخته‌شده ۱٫۰

- نصب‌کننده فعلاً برای Windows x64 و کاربر فعلی است؛ نصب‌کننده همه‌کاربره/ARM64 و امضای کد تجاری در نسخه‌های بعدی اضافه می‌شود.
- دریافت وب‌هوک ورودی، بهینه‌سازی شکستن باندل و پک‌های غیرتلگرام در مراحل ۱۴ تا ۱۹ می‌آیند.
- اجرای زنده AI/API در CI عمداً خاموش است و به کلید کاربر در `.env` نیاز دارد.

## English

BotForge Studio 1.0 is the first Windows release: a cute 90-block studio for Telegram bots, databases, games, shops, AI/API automation and automation; clean Python/TypeScript/Rust exports with fake-transport tests; simulator, project check, private bug reports, interactive six-lesson learning path, NSIS installer with WebView2 bootstrap, GitHub Releases update check, deterministic fuzzing and published benchmarks. Old `.botforge` v1/v2 projects migrate automatically with a backup and restore path. The installer is currently unsigned; verify `SHA256SUMS.txt` if desired. Known limits: Windows x64 current-user install only, no commercial code signing yet, inbound webhook runtime and bundle splitting are planned for later stages.
