# BotForge Studio 6.0 — Release Notes / یادداشت انتشار ۶٫۰

Date: 24 December 2026 · Windows 10/11 x64 · MIT OR Apache-2.0

## English

BotForge Studio 6.0 is a focused update to the editing workspace. The canvas is
now the main part of the screen, the menus are calmer, and text no longer breaks
into vertical letters. Existing v5 projects open without changes, and exports
stay byte-identical for the same project.

### What changed

- **More room for blocks (stages 60–62).** A slim 44px top bar, a 48px rail on
  the physical right (also in Persian), and floating panels that open over the
  canvas. The default editing canvas takes 89.85–90.96% of the window across
  1024, 1280, 1440 and 1920 widths in English and Persian; the 85% rule is a
  CI test, not a rough estimate.
- **Lively, clear motion (stage 63).** Blocks settle in, wires draw when they
  connect, valid targets glow while dragging, the Run button pulses once when
  the bot is ready, and a small spark marks the block that answered in the
  simulator. Motion stays at 240ms or less and stops completely with the OS
  reduced-motion setting or the in-app reduced/off switch.
- **No vertical-letter text (stage 64).** Shared text utilities, flexible label
  widths, font/zoom relayout for canvas labels, and a 360-shot regression matrix
  (English/Persian, light/dark, 1024/1280/1440, 100%/125% text size) plus a
  hard-fail DOM guard.
- **Plain words in English and Persian (stage 65).** Removed advertising-style
  copy from the app, READMEs and site; errors now say what happened and what to
  do next. **About** sits at the end of Advanced with the quiet creator line
  `Amin · Telegram @mozrd`.
- **Simpler start (stage 66).** First screens offer at most three main choices;
  extra bot types sit behind a plain disclosure. A timed check reaches a working
  bot in 7.9s (English) and 4.0s (Persian). The visual Database Designer was
  rechecked end to end: build a schema, export Python/TypeScript/Rust, run the
  generated migrations and fake-Telegram tests.
- **Lighter defaults (stage 67).** Total JS gzip budget tightened to 519,000
  bytes (measured 518,371), entry 172,025 bytes, 1,000-block drag median 16.7ms.
- **Hardening (stage 68).** Contracts and property tests cover layout, panels,
  motion timing, text layout, copy parity, tutorials and random schemas.
  Keyboard path, contrast, reduced motion and security/offline checks remain
  green.

### Install

1. Download `BotForge.Studio_6.0.0_x64-setup.exe` and `SHA256SUMS.txt` from the
   GitHub Release.
2. Verify with `Get-FileHash .\BotForge.Studio_6.0.0_x64-setup.exe -Algorithm SHA256`
   if you want, then run the installer (current user, no admin needed).
3. The installer is **not code-signed**. Windows may show SmartScreen: choose
   **More info → Run anyway** only from this official release page, or wait for
   a future signed build.

See [docs/migration-5-to-6.md](migration-5-to-6.md),
[docs/25-windows-install.md](25-windows-install.md), and the real v6 screenshots
in `docs/screenshots/v6-shell/`, `docs/screenshots/v6-text-layout/` and
`docs/screenshots/v6-about/`.

## فارسی

BotForge Studio 6.0 روی فضای ویرایش تمرکز دارد. بوم تقریباً تمام صفحه را گرفته،
منوها آرام‌تر شده‌اند و متن دیگر حرف‌به‌حرف عمودی نمی‌شکند. پروژه‌های نسخه ۵ بدون
تغییر باز می‌شوند و خروجی یک پروژه ثابت بایت‌به‌بایت همان می‌ماند.

### چه چیزهایی عوض شد

- **فضای بیشتر برای بلوک‌ها (مراحل ۶۰–۶۲).** نوار بالا ۴۴ پیکسل، نوار کناری ۴۸
  پیکسلی در سمت راست فیزیکی (در فارسی هم همین سمت) و پنل‌های شناور روی بوم.
  سهم بوم در حالت پیش‌فرض بین ۸۹٫۸۵ تا ۹۰٫۹۶ درصد است و قانون ۸۵٪ با تست CI
  اندازه‌گیری می‌شود.
- **حرکت زنده و روشن (مرحله ۶۳).** نشستن بلوک، رسم سیم اتصال، درخشش هدف معتبر،
  پالس یک‌باره دکمه اجرا و جرقه کوچک روی بلوکی که در شبیه‌ساز جواب داده. همه
  حرکت‌ها حداکثر ۲۴۰ میلی‌ثانیه‌اند و با تنظیم سیستم یا کلید کاهش/خاموش‌کردن
  حرکت کامل متوقف می‌شوند.
- **بدون متن عمودی (مرحله ۶۴).** ابزارهای مشترک متن، عرض انعطاف‌پذیر برچسب‌ها،
  اندازه‌گیری دوباره برچسب‌های بوم بعد از بارگذاری فونت و بزرگ‌نمایی، و ماتریس
  ۳۶۰ اسکرین‌شات (انگلیسی/فارسی، روشن/تیره، سه عرض، متن ۱۰۰٪/۱۲۵٪) به‌همراه
  گارد DOM سخت‌گیرانه.
- **زبان ساده در انگلیسی و فارسی (مرحله ۶۵).** متن‌های تبلیغاتی از برنامه،
  READMEها و سایت حذف شدند؛ خطاها می‌گویند چه شد و قدم بعدی چیست. بخش **درباره**
  در انتهای Advanced با امضای آرام `Amin · Telegram @mozrd` قرار دارد.
- **شروع ساده‌تر (مرحله ۶۶).** صفحه‌های اول حداکثر سه انتخاب اصلی دارند و
  گونه‌های دیگر ربات پشت یک بازشو ساده هستند. رسیدن به ربات کارکن در ۷٫۹ ثانیه
  (انگلیسی) و ۴٫۰ ثانیه (فارسی) اندازه‌گیری شد. طراح بصری دیتابیس از ساخت جدول
  تا خروجی سه زبان، مهاجرت‌ها و تست‌های تلگرام ساختگی دوباره تأیید شد.
- **سبک‌تر (مرحله ۶۷).** سقف کل JS به ۵۱۹٬۰۰۰ بایت gzip کم شد (اندازه‌گیری
  ۵۱۸٬۳۷۱)، ورودی ۱۷۲٬۰۲۵ بایت، میانه کشیدن ۱٬۰۰۰ بلوک ۱۶٫۷ میلی‌ثانیه.
- **سخت‌سازی (مرحله ۶۸).** قراردادها و تست‌های ویژگی برای چیدمان، پنل‌ها، زمان
  حرکت، متن، برابری زبان، آموزش و شمای تصادفی؛ مسیر کیبورد، کنتراست، کاهش حرکت
  و بررسی‌های امنیت/آفلاین سبز ماندند.

### نصب

۱. فایل `BotForge.Studio_6.0.0_x64-setup.exe` و `SHA256SUMS.txt` را از GitHub
Release بگیر.
۲. اگر خواستی با `Get-FileHash .\BotForge.Studio_6.0.0_x64-setup.exe -Algorithm SHA256`
بررسی کن، بعد نصب‌کننده را اجرا کن (برای کاربر فعلی، بدون دسترسی مدیر).
۳. این نصب‌کننده **امضای کد ندارد**. ممکن است SmartScreen پیام بدهد: فقط از همین
صفحه رسمی **More info → Run anyway** را بزن یا منتظر بیلد امضاشده بعدی بمان.

راهنماها: [docs/migration-5-to-6.md](migration-5-to-6.md)،
[docs/25-windows-install.md](25-windows-install.md) و اسکرین‌شات‌های واقعی نسخه ۶
در `docs/screenshots/v6-shell/`، `docs/screenshots/v6-text-layout/` و
`docs/screenshots/v6-about/`.
