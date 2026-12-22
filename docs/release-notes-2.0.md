# BotForge Studio 2.0 — Release Notes / یادداشت انتشار ۲٫۰

تاریخ: ۲۲ دسامبر ۲۰۲۶ · Windows 10/11 x64 · MIT OR Apache-2.0

## English

BotForge Studio 2.0 is the v2 expansion: everything from 1.0 plus reliability,
a claymorphism interface, guided learning, a richer logic engine, verified
three-language export parity, data operations, accessibility and community
trust. The toolbox now has **122 blocks**.

### Highlights

- **Reliable by construction (stages 20–21):** autosave journal + atomic writes,
  opt-in crash reports with secret scrubbing, central error catalog, nightly
  100k fuzz, claymorphism UI, canvas culling/magnets, optional gentle sounds,
  versioned tutorials/quests/gallery data.
- **Learn and build with less effort (stages 22–23):** interactive tours that
  wait for real actions and adapt to mistakes, quests with XP/badges, 22-bot
  example gallery, plugin SDK v2, CLI, importers (BotFather/aiogram/ZIP),
  workspace tabs and shared block libraries.
- **Logic engine upgrade (stage 24):** visual state-machine designer compiling
  to the same IR, error handling (`try_catch`, `retry_backoff`,
  `fallback_reply`, `dead_letter`), async/time-travel blocks with virtual clock,
  scenario runner errors/buttons, validation toolbox.
- **Export parity and runtime hardening (stage 25):** 240-program conformance
  suite across simulator + Python/TypeScript/Rust, load report, webhook/polling
  failover, graceful shutdown, bounded idempotency cache, queue backpressure,
  minimal pins + lockfiles, CycloneDX 1.5 SBOMs, OSV scan with 0 actionable
  vulnerabilities.
- **Data, scale and multi-bot (stage 26):** visual migration designer with
  live diff, rollback safety, MySQL/SQLite/PostgreSQL seed SQL; AES-256-GCM +
  PBKDF2 encrypted backups, scheduled backups, restore drill and admin restore
  endpoint; multi-bot profiles with OS-keychain secrets; privacy-first analytics
  blocks + self-hosted dashboard.
- **Accessibility & i18n deep pass (stage 27):** keyboard-only canvas flow with
  screen-reader live regions, axe-core CI checks (17 screens, 0 serious/critical
  issues), reduced motion, high contrast, colorblind-safe block palette with
  symbols, four community UI languages (Español, Deutsch, Türkçe, العربية),
  mixed-direction isolation, Jalali + Gregorian calendars and an audited
  plain-language pass.
- **Community & marketplace trust (stage 28):** template/plugin signature
  verification (ECDSA P-256), expanded malware/obfuscation scanner, mandatory
  trust dialog with scan result + signature status + permissions (unsigned
  packages require explicit trust), anti-spam reviews and ratings, moderation
  queue with hide/block and committed runbook, remix lineage + plain-language
  license picker, featured monthly spotlight and one-click GitHub showcase ZIP.

### Download and install

1. Download `BotForge Studio_2.0.0_x64-setup.exe` (GitHub asset name `BotForge.Studio_2.0.0_x64-setup.exe`) and `SHA256SUMS.txt` from
   [GitHub Releases](https://github.com/khiyarusa/botforge-studio/releases/tag/v2.0.0)
   (or the download page `site/index.html`).
2. Run the NSIS installer as a normal user (no Administrator needed);
   WebView2 bootstraps automatically when missing.
3. Verify the hash with `Get-FileHash <file> -Algorithm SHA256` against
   `SHA256SUMS.txt`.
4. No production code-signing certificate was available for this build, so
   SmartScreen may show a warning: choose **More info → Run anyway** after
   verifying the hash. The same guidance is in `docs/25-windows-install.md`.

### Updates, channels and rollback

**Advanced → Updates** shows the current version, checks GitHub Releases and
lets you pick **Stable** or **Beta (early builds)**. Stable reports the latest
finished release; Beta also offers newer prerelease tags. To roll back, install
the previous release installer from GitHub Releases — your projects and
migration backups remain intact. No GitHub token or account is needed in the
studio; updates open the matching release page and verify nothing else.

### Migrating from 1.x

No manual project rewrite is needed; see `docs/migration-1-to-2.md`:
`.botforge` format v3 and IR v1 continue to open, old v1/v2 project files
migrate automatically with a backup and restore button, localStorage settings
are preserved with sensible defaults for new fields, and legacy v1 plugins keep
working with a deprecation notice. Re-exported Python/TypeScript/Rust projects
pick up the 2.0 runtime hardening, seeds, analytics and restore methods; review
generated `.env.example` files before deploying.

### Known limits

- The Windows installer is unsigned (no certificate available) and targets
  Windows 10/11 x64 current-user installs.
- Automated clean-install + onboarding/simulate/export smoke runs on the GitHub
  Actions clean Windows runner; a manual physical Win10/Win11 VM checklist is
  documented in `docs/launch-checklist-2.0.md`.
- Reviews and moderation queues are local-first/offline; multi-maintainer sync
  uses GitHub issues as described in `docs/moderation-runbook.md`.
- Community UI languages translate 86 core strings each with English fallback
  for the rest, ready for community contributions.

### Verification

- Full Linux CI (format, lint, typecheck, 315 TS tests, build budgets, 52 EN/FA
  screenshots, axe-core, keyboard-only build, Rust 77 tests/clippy, generated
  Python/TypeScript/Rust examples, conformance/load, supply chain + OSV) and
  Windows build/install are green; see `PROGRESS.md` and `docs/launch-checklist-2.0.md`.
- Release assets include the installer, executable, `SHA256SUMS.txt`, these
  notes, the migration guide, `demo.gif` and key screenshots.

## فارسی

BotForge Studio ۲٫۰ بسط نسخه ۲ است: همه امکانات ۱٫۰ به‌همراه پایداری بیشتر،
رابط کلی‌مانند (claymorphism)، آموزش تعاملی، موتور منطق قوی‌تر، برابری تأییدشده
خروجی سه‌زبانه، عملیات داده، دسترسی‌پذیری و اعتماد جامعه. جعبه‌ابزار اکنون
**۱۲۲ بلوک** دارد.

### نکته‌های برجسته

- **پایداری از پایه (مراحل ۲۰–۲۱):** ژورنال ذخیره خودکار و نوشتن اتمی، گزارش
  خطای اختیاری با حذف سکرت‌ها، کاتالوگ خطای مرکزی، فاز روزانه ۱۰۰ هزارتایی،
  رابط کلی‌مانند، حذف بلوک‌های خارج از بوم/آهنربا، صداهای ملایم اختیاری، داده
  نسخه‌دار آموزش/مأموریت/گالری.
- **یادگیری و ساخت ساده‌تر (مراحل ۲۲–۲۳):** تورهای تعاملی با انتظار برای عمل
  واقعی و اصلاح اشتباه، مأموریت‌ها با XP و نشان، گالری ۲۲ ربات نمونه، Plugin SDK
  نسخه ۲، CLI، واردکننده‌ها (BotFather/aiogram/ZIP)، تب‌های ورک‌اسپیس و
  کتابخانه‌های بلوک مشترک.
- **ارتقای موتور منطق (مرحله ۲۴):** طراح بصری ماشین حالت با کامپایل به همان IR،
  بلوک‌های خطا (`try_catch`، `retry_backoff`، `fallback_reply`، `dead_letter`)،
  بلوک‌های async/سفر زمان با ساعت مجازی، خطا/دکمه سناریوها، جعبه‌ابزار اعتبارسنجی.
- **برابری خروجی و سخت‌سازی runtime (مرحله ۲۵):** مجموعه هم‌ارزی ۲۴۰ برنامه‌ای
  روی شبیه‌ساز + Python/TypeScript/Rust، گزارش بار، fallback وب‌هوک/پولینگ،
  خاموشی ملایم، کش idempotent محدود، backpressure صف، پین‌های حداقلی + lockfileها،
  SBOM CycloneDX 1.5، اسکن OSV با ۰ آسیب‌پذیری اقدام‌پذیر.
- **داده، مقیاس و چند ربات (مرحله ۲۶):** طراح مهاجرت بصری با دیف زنده، امنیت
  برگشت، SQL داده اولیه MySQL/SQLite/PostgreSQL؛ پشتیبان رمزگذاری‌شده
  AES-256-GCM + PBKDF2، پشتیبان زمان‌بندی‌شده، تمرین بازیابی و endpoint بازیابی
  ادمین؛ پروفایل‌های چند ربات با راز گاوصندوق سیستم‌عامل؛ بلوک‌های تحلیلی
  حریم‌خصوصی‌پسند + داشبورد خودمیزبان.
- **دسترسی‌پذیری و بین‌المللی‌سازی (مرحله ۲۷):** ساخت فقط با کیبورد و اعلام‌های
  صفحه‌خوان، بررسی axe-core در CI (۱۷ صفحه، ۰ مشکل serious/critical)، کاهش حرکت،
  کنتراست بالا، پالت امن کوررنگی با نماد، چهار زبان جامعه (Español، Deutsch،
  Türkçe، العربية)، جداسازی متن راست‌به‌چپ/چپ‌به‌راست، تقویم جلالی + میلادی و
  بازبینی زبان ساده.
- **اعتماد جامعه و بازار (مرحله ۲۸):** بررسی امضای قالب/افزونه (ECDSA P-256)،
  اسکنر گسترده بدافزار/مبهم‌سازی، پنجره اعتماد اجباری با نتیجه اسکن + وضعیت امضا
  + مجوزها (بسته بدون امضا فقط با تأیید صریح)، نظر/امتیاز ضداسپم، صف مدیریت با
  پنهان/مسدودکردن و راهنمای مدیریت، اعتبار بازآفرینی + انتخاب مجور ساده، منتخب
  ماهانه و خروجی یک‌کلیکی نمایشگاه GitHub.

### دانلود و نصب

۱. فایل `BotForge Studio_2.0.0_x64-setup.exe` (نام دارایی در GitHub: `BotForge.Studio_2.0.0_x64-setup.exe`) و `SHA256SUMS.txt` را از
[GitHub Releases](https://github.com/khiyarusa/botforge-studio/releases/tag/v2.0.0)
(یا صفحه دانلود `site/index.html`) بگیر.
۲. نصب‌کننده NSIS را به‌عنوان کاربر عادی اجرا کن (بدون Administrator)؛
WebView2 در صورت نبود خودکار نصب می‌شود.
۳. هش فایل را با `Get-FileHash <file> -Algorithm SHA256` با `SHA256SUMS.txt`
مقایسه کن.
۴. برای این بیلد گواهی امضای کد تجاری در دسترس نبود؛ ممکن است SmartScreen هشدار
بدهد: بعد از بررسی هش **More info → Run anyway** را بزن. راهنمای کامل در
`docs/25-windows-install.md` است.

### به‌روزرسانی، کانال‌ها و برگشت

**Advanced → Updates** نسخه فعلی را نشان می‌دهد، GitHub Releases را بررسی می‌کند
و انتخاب **پایدار** یا **بتا (بیلد آزمایشی)** دارد. پایدار آخرین نسخه نهایی را
نشان می‌دهد و بتا تگ‌های پیش‌انتشار جدیدتر را هم. برای برگشت، نصب‌کننده نسخه
قبلی را از GitHub Releases نصب کن — پروژه‌ها و پشتیبان‌های مهاجرت سالم می‌مانند.
هیچ توکن یا حساب GitHub در استودیو لازم نیست؛ به‌روزرسانی صفحه Release را باز
می‌کند.

### مهاجرت از ۱٫x

بازنویسی دستی پروژه لازم نیست؛ `docs/migration-1-to-2.md` را ببین: فرمت
`.botforge` نسخه ۳ و IR نسخه ۱ باز می‌مانند، فایل‌های قدیمی v1/v2 خودکار با
پشتیبان و دکمه برگشت مهاجرت می‌کنند، تنظیمات localStorage حفظ می‌شود و افزونه‌های
v1 با هشدار منسوخ‌شدن کار می‌کنند. خروجی‌های جدید Python/TypeScript/Rust
سخت‌سازی runtime، seedها، تحلیل و متدهای بازیابی ۲٫۰ را می‌گیرند؛ قبل از استقرار
فایل `.env.example` تولیدشده را مرور کن.

### محدودیت‌های شناخته‌شده

- نصب‌کننده ویندوز بدون امضای کد است (گواهی در دسترس نبود) و برای نصب کاربر
  فعلی Windows 10/11 x64 است.
- تست خودکار نصب تمیز + خوش‌آمدگویی/شبیه‌سازی/خروجی روی رانر تمیز ویندوز GitHub
  اجرا می‌شود؛ چک‌لیست دستی VM فیزیکی Win10/11 در `docs/launch-checklist-2.0.md` است.
- نظرها و صف مدیریت محلی/آفلاین‌اند؛ همگام‌سازی چندنگه‌دارنده با ایشوهای GitHub
  در `docs/moderation-runbook.md` توضیح داده شده است.
- زبان‌های جامعه هر کدام ۸۶ رشته هسته را ترجمه می‌کنند و بقیه از انگلیسی می‌آید.

### تأیید

- CI کامل لینوکس (format، lint، typecheck، ۳۱۵ تست TS، بودجه build، ۵۲ اسکرین‌شات
  EN/FA، axe-core، ساخت با کیبورد، ۷۷ تست/کلای Rust، مثال‌های تولیدی سه زبان،
  conformance/load، زنجیره تأمین + OSV) و بیلد/نصب ویندوز سبز است؛
  `PROGRESS.md` و `docs/launch-checklist-2.0.md` را ببین.
- فایل‌های انتشار شامل نصب‌کننده، فایل اجرایی، `SHA256SUMS.txt`، همین یادداشت‌ها،
  راهنمای مهاجرت، `demo.gif` و اسکرین‌شات‌های کلیدی هستند.
