# BotForge Studio 3.0 — Release Notes / یادداشت انتشار ۳٫۰

تاریخ: ۲۲ دسامبر ۲۰۲۶ · Windows 10/11 x64 · MIT OR Apache-2.0

## English

BotForge Studio 3.0 is the v3 expansion: everything from 2.0 plus deeper
hardening, practical AI and memory blocks, exact commerce, Mini Apps pro,
channel/group operations, multi-bot fleets, live-ops planning, a flexibility
engine and wider accessibility/i18n. The toolbox now has **127 blocks**.

### Highlights

- **Deep audit & hardening II (stage 30):** repeatable offline deep audit
  (`scripts/audit/deep_audit.mjs`) enforces BUGLOG P0/P1 zero, 36 SBOM/lockfile
  inventory, nightly fuzz wiring and report freshness; expanded deterministic
  fuzz/property/crash-safety tests over mutated projects, templates, plugins,
  databases, settings, corrupt localStorage and reviews.
- **Bot intelligence (stage 31):** five new AI/memory blocks
  (`ai_rag_answer`, `ai_moderate`, `ai_intent`, `memory_save`, `memory_recall`)
  with EN/FA docs/snippets, local deterministic moderation/intent, token-overlap
  RAG with fallback, per-user `memory:<user>:<key>` storage, an EN/FA AI memory
  designer dialog, `.env`-only keys and a default 40-call cost cap
  (`BOTFORGE_AI_MAX_CALLS`) enforced across Python/TypeScript/Rust codegen.
- **Commerce & payments (stage 32):** exact integer minor-unit engine (cents,
  string `parseMajorToMinor`, coupons, stock, idempotent orders, payment webhook
  validation/replay dedupe, invoices, month-clamped subscriptions, sales
  analytics) + EN/FA Shop builder dialog and stage32 commerce fixture in the
  capability matrix.
- **Mini Apps pro (stage 33):** four preview themes, phone/tablet/desktop
  design previews, Telegram `initData` HMAC-SHA256 validation (expiry/tamper
  tests), offline cache helpers and idempotent in-app payment orders via the
  commerce engine; EN/FA MiniAppDialog controls and fixture coverage.
- **Channels & groups pro (stage 34):** anti-spam (blocked words/links/
  duplicates/flood with plain reasons), expiring one-time captcha welcome flows
  with admin approval, scheduled posts with due publishing, validated
  quizzes/polls and channel statistics; EN/FA Channel ops dialog and stage34
  channel fixture.
- **Multi-bot empire (stage 35):** fleet of up to 20 bot profiles (env-only
  token names, shared database ids, never storing token values),
  least-privilege team roles (owner/admin/builder/viewer), validated cross-bot
  event routes with payload truncation and white-label branding validation;
  EN/FA Fleet & team dialog.
- **Live Ops (stage 36):** validated deploy targets and reversible plans for
  VPS/Docker/serverless, zero-downtime rollout with rollback command, weighted
  health evaluation, alert rules, secret-redacting log filtering and encrypted
  backup/restore/rollback run plans alongside existing admin ops endpoints.
- **Flexibility engine (stage 37):** custom block definition validation + safe
  template rendering, typed code escape hatches with allowlisted imports and
  forbidden-pattern checks, preview export-framework registry (adding FastAPI
  and Hono previews), other-builder workflow import mapping and a
  traversal-safe studio automation command parser.
- **Accessibility & i18n deep (stage 38):** two more community locales —
  Français and Português (now **8 UI languages**), locale-aware date/number
  formatting, 64 screenshots and 24 axe-verified screens while keeping keyboard
  canvas, live regions, reduced motion, high contrast, colorblind palettes, RTL
  proof and the plain-language audit green.
- **Release 3.0 (stage 39):** version 3.0.0 aligned in package/Tauri/Cargo/
  app-info/SBOM tool; release assets built from a clean Windows runner with
  checksums, EN/FA notes, migration guide, demo GIF and feature screenshots.

### Download and install

1. Download `BotForge Studio_3.0.0_x64-setup.exe` (GitHub asset name
   `BotForge.Studio_3.0.0_x64-setup.exe`) and `SHA256SUMS.txt` from
   [GitHub Releases](https://github.com/khiyarusa/botforge-studio/releases/tag/v3.0.0)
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
the previous 2.0 installer from GitHub Releases — your projects and migration
backups remain intact. No GitHub token or account is needed in the studio;
updates open the matching release page.

### Migrating from 2.x

No manual project rewrite is needed; see `docs/migration-2-to-3.md`:
`.botforge` format v3 and IR v1 continue to open, localStorage settings and
projects are preserved, new v3 dialogs (AI memory, Shop builder, Mini Apps pro,
Channel ops, Fleet & team) default safely when settings are missing, and
generated Python/TypeScript/Rust projects pick up the 3.0 SBOM tool version and
runtime behavior already added in stages 31–32. Re-export and run the generated
tests; review `.env.example` and never commit real tokens. SmartScreen guidance
and the manual Win10/11 VM checklist are in `docs/25-windows-install.md` and
`docs/launch-checklist-3.0.md`.

### Known limits

- The Windows installer is unsigned (no certificate available) and targets
  Windows 10/11 x64 current-user installs.
- Automated clean-install + onboarding/simulate/export smoke runs on the GitHub
  Actions clean Windows runner; a manual physical Win10/Win11 VM checklist is
  documented in `docs/launch-checklist-3.0.md`.
- Live Ops produces deterministic deploy/rollout/rollback plans and log
  redaction helpers; it does not call cloud providers or store credentials.
- Escape-hatch code validation is an allowlist guard in the studio; exported
  code remains explicit reviewed source.
- Community UI languages fr/pt translate 71 core strings each with English
  fallback for the rest, ready for community contributions.

### Verification

- Full Linux CI (format, lint, typecheck, 359 TS tests, build budgets, 64
  screenshots, axe-core 24 screens, keyboard-only build, release smoke, Rust
  80 tests/clippy, generated Python/TypeScript/Rust examples, conformance/load,
  supply chain + OSV) and Windows build/install are green; see `PROGRESS.md`
  and `docs/launch-checklist-3.0.md`.
- Release assets include the installer, executable, `SHA256SUMS.txt`, these
  notes, the migration guide, `demo.gif` and key screenshots.

## فارسی

BotForge Studio ۳٫۰ بسط نسخه ۳ است: همه امکانات ۲٫۰ به‌همراه سخت‌سازی عمیق‌تر،
بلوک‌های کاربردی هوش مصنوعی و حافظه، تجارت دقیق، مینی‌اپ حرفه‌ای، عملیات
کانال/گروه، ناوگان چند ربات، نقشه‌های عملیات زنده، موتور انعطاف و
دسترسی‌پذیری/بین‌المللی‌سازی گسترده‌تر. جعبه‌ابزار اکنون **۱۲۷ بلوک** دارد.

### نکته‌های برجسته

- **بازبینی عمیق و سخت‌سازی II (مرحله ۳۰):** بازبینی آفلاین تکرارپذیر
  (`scripts/audit/deep_audit.mjs`) با تضمین صفر بودن P0/P1 در BUGLOG، موجودی ۳۶
  SBOM/lockfile، اتصال فاز شبانه و تازگی گزارش‌ها؛ تست‌های قطعی فاز/ویژگی/ایمنی
  خرابی روی پروژه/قالب/افزونه/دیتابیس/تنظیمات جهش‌یافته، localStorage خراب و
  نظر/امتیاز.
- **هوش ربات (مرحله ۳۱):** پنج بلوک جدید (`ai_rag_answer`, `ai_moderate`,
  `ai_intent`, `memory_save`, `memory_recall`) با متن/سند/نمونه EN/FA،
  مدیریت/قصد محلی قطعی، RAG مبتنی بر اشتراک توکن با fallback، ذخیره
  `memory:<user>:<key>`، طراح حافظه EN/FA، کلید فقط در `.env` و سقف هزینه ۴۰
  فراخوانی (`BOTFORGE_AI_MAX_CALLS`) در خروجی Python/TypeScript/Rust.
- **تجارت و پرداخت (مرحله ۳۲):** موتور دقیق بر حسب سنت (کوپن، موجودی، سفارش
  idempotent، اعتبارسنجی/حذف تکرار وب‌هوک پرداخت، فاکتور، اشتراک با clamp
  ماهانه، تحلیل فروش) + دیالوگ EN/FA ساخت فروشگاه و فیکسچر commerce در
  capability matrix.
- **مینی‌اپ حرفه‌ای (مرحله ۳۳):** چهار پوسته پیش‌نمایش، اندازه گوشی/تبلت/دسکتاپ،
  اعتبارسنجی HMAC-SHA256 داده initData تلگرام با تست انقضا/دست‌کاری، کمک‌تابع‌های
  کش آفلاین و سفارش‌های پرداخت idempotent با موتور تجارت؛ کنترل‌های EN/FA
  MiniAppDialog و پوشش فیکسچر.
- **کانال‌ها و گروه‌های حرفه‌ای (مرحله ۳۴):** ضداسپم (کلمات/لینک/تکراری/سیل با
  دلایل ساده)، خوش‌آمد کپچای یک‌بارمصرف منقضی‌شونده با تأیید ادمین، پست
  زمان‌بندی‌شده با انتشار موعددار، کوییز/نظرسنجی معتبر و آمار کانال؛ دیالوگ
  EN/FA عملیات کانال و فیکسچر کانال.
- **امپراتوری چند ربات (مرحله ۳۵):** ناوگان تا ۲۰ ربات (فقط نام متغیر env و
  دیتابیس مشترک، بدون ذخیره توکن)، نقش‌های تیم با کمترین دسترسی
  (مالک/ادمین/سازنده/بیننده)، مسیرهای رویداد بین‌ربات‌ها با محدودسازی payload و
  اعتبارسنجی برند سفید؛ دیالوگ EN/FA ناوگان و تیم.
- **عملیات زنده (مرحله ۳۶):** هدف استقرار معتبر و نقشه‌های برگشت‌پذیر
  VPS/Docker/serverless، انتشار بدون توقف با دستور rollback، ارزیابی سلامت
  وزن‌دار، قواعد هشدار، فیلتر لاگ با حذف سکرت‌ها و نقشه پشتیبان/بازیابی/برگشت
  همراه endpointهای موجود ops/admin.
- **موتور انعطاف (مرحله ۳۷):** اعتبارسنجی تعریف بلوک سفارشی + رندر امن قالب،
  escape hatch کد با نوع و importهای مجاز و رد الگوهای خطرناک، رجیستری
  فریمورک‌های خروجی (پیش‌نمایش FastAPI و Hono)، نقشه‌برداری ورک‌فلو بیلدرهای
  دیگر و پارسر امن فرمان‌های اتوماسیون در برابر traversal/تزریق.
- **دسترسی‌پذیری و بین‌المللی‌سازی عمیق (مرحله ۳۸):** دو زبان جامعه دیگر —
  Français و Português (اکنون **۸ زبان رابط**)، قالب‌بندی تاریخ/عدد، ۶۴
  اسکرین‌شات و axe روی ۲۴ صفحه همراه با حفظ بوم کیبورد، live region، کاهش
  حرکت، کنتراست بالا، پالت کوررنگی، اثبات RTL و دروازه زبان ساده.
- **انتشار ۳٫۰ (مرحله ۳۹):** هم‌ترازی نسخه ۳٫۰٫۰ در package/Tauri/Cargo/
  app-info/ابزار SBOM؛ دارایی‌های انتشار از رانر تمیز ویندوز با checksum،
  یادداشت EN/FA، راهنمای مهاجرت، دموی GIF و اسکرین‌شات‌های ویژگی.

### دانلود و نصب

۱. فایل `BotForge Studio_3.0.0_x64-setup.exe` (نام دارایی در GitHub:
`BotForge.Studio_3.0.0_x64-setup.exe`) و `SHA256SUMS.txt` را از
[GitHub Releases](https://github.com/khiyarusa/botforge-studio/releases/tag/v3.0.0)
(یا صفحه دانلود `site/index.html`) بگیر.
۲. نصب‌کننده NSIS را به‌عنوان کاربر عادی اجرا کن (بدون Administrator)؛ WebView2
در صورت نبود خودکار نصب می‌شود.
۳. هش فایل را با `Get-FileHash <file> -Algorithm SHA256` با `SHA256SUMS.txt`
مقایسه کن.
۴. برای این بیلد گواهی امضای کد تجاری در دسترس نبود؛ ممکن است SmartScreen هشدار
بدهد: بعد از بررسی هش **More info → Run anyway** را بزن. راهنمای کامل در
`docs/25-windows-install.md` است.

### به‌روزرسانی، کانال‌ها و برگشت

**Advanced → Updates** نسخه فعلی را نشان می‌دهد، GitHub Releases را بررسی می‌کند
و انتخاب **پایدار** یا **بتا (بیلد آزمایشی)** دارد. پایدار آخرین نسخه نهایی را
نشان می‌دهد و بتا تگ‌های پیش‌انتشار جدیدتر را هم. برای برگشت، نصب‌کننده نسخه
قبلی ۲٫۰ را از GitHub Releases نصب کن — پروژه‌ها و پشتیبان‌های مهاجرت سالم
می‌مانند. هیچ توکن یا حساب GitHub در استودیو لازم نیست؛ به‌روزرسانی صفحه Release
را باز می‌کند.

### مهاجرت از ۲٫x

بازنویسی دستی پروژه لازم نیست؛ `docs/migration-2-to-3.md` را ببین: فرمت
`.botforge` نسخه ۳ و IR نسخه ۱ باز می‌مانند، تنظیمات و پروژه‌های localStorage
حفظ می‌شوند، دیالوگ‌های جدید نسخه ۳ (حافظه هوش مصنوعی، ساخت فروشگاه، مینی‌اپ
حرفه‌ای، عملیات کانال، ناوگان و تیم) در صورت نبود تنظیمات مقدار امن می‌گیرند و
خروجی‌های Python/TypeScript/Rust نسخه ابزار SBOM ۳٫۰ و رفتار runtime مراحل
۳۱–۳۲ را می‌گیرند. خروجی را دوباره بگیر و تست‌های تولیدشده را اجرا کن؛
`.env.example` را مرور کن و توکن واقعی را کامیت نکن. راهنمای SmartScreen و
چک‌لیست دستی VM ویندوز ۱۰/۱۱ در `docs/25-windows-install.md` و
`docs/launch-checklist-3.0.md` است.

### محدودیت‌های شناخته‌شده

- نصب‌کننده ویندوز بدون امضای کد است (گواهی در دسترس نبود) و برای نصب کاربر
  فعلی Windows 10/11 x64 است.
- تست خودکار نصب تمیز + خوش‌آمدگویی/شبیه‌سازی/خروجی روی رانر تمیز ویندوز GitHub
  اجرا می‌شود؛ چک‌لیست دستی VM فیزیکی Win10/11 در `docs/launch-checklist-3.0.md`
  است.
- عملیات زنده نقشه‌های قطعی استقرار/انتشار/برگشت و کمک‌تابع‌های حذف سکرت لاگ را
  تولید می‌کند و به ارائه‌دهنده ابری متصل نمی‌شود یا اعتبارنامه ذخیره نمی‌کند.
- اعتبارسنجی escape hatch یک guard با allowlist در استودیو است؛ کد خروجی همچنان
  سورس صریح و بازبینی‌شده است.
- زبان‌های جامعه fr/pt هر کدام ۷۱ رشته هسته را ترجمه می‌کنند و بقیه از انگلیسی
  می‌آید.

### تأیید

- CI کامل لینوکس (format، lint، typecheck، ۳۵۹ تست TS، بودجه build، ۶۴
  اسکرین‌شات، axe-core روی ۲۴ صفحه، ساخت با کیبورد، release smoke، ۸۰ تست/کلای
  Rust، مثال‌های تولیدی سه زبان، conformance/load، زنجیره تأمین + OSV) و
  بیلد/نصب ویندوز سبز است؛ `PROGRESS.md` و `docs/launch-checklist-3.0.md` را
  ببین.
- فایل‌های انتشار شامل نصب‌کننده، فایل اجرایی، `SHA256SUMS.txt`، همین
  یادداشت‌ها، راهنمای مهاجرت، `demo.gif` و اسکرین‌شات‌های کلیدی هستند.
