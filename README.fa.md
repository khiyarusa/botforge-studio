# BotForge Studio

[English](README.md) · فارسی

BotForge Studio یک برنامه ویندوزی برای ساخت ربات تلگرام با بلوک است. بلوک‌ها را می‌چینی، ربات را در شبیه‌ساز امتحان می‌کنی و خروجی Python، TypeScript یا Rust می‌گیری که خودت اجرا می‌کنی. اوپن‌سورس است و آفلاین کار می‌کند.

## اصل‌های غیرقابل مذاکره
1. **قدرت واقعی** بدون سقف پایین: گروه، کانال، فروشگاه، پرداخت، بازی، دیتابیس، هوش مصنوعی، API و مینی‌اپ.
2. **منوی گوگولی و ساده**؛ عمق پشت دکمه «حرفه‌ای» پنهان می‌شود، حذف نمی‌شود.
3. **بدون باگ با ساختار درست:** سوکت تایپ‌دار، IR نسخه‌دار، شبیه‌ساز و تست مشترک سه زبان.
4. **انگلیسی زبان اصلی، فارسی راست‌چین کامل** با فونت‌های درست، اعداد فارسی و تقویم جلالی.
5. **کد مال خودت است:** تک‌فایلی یا چندفایلی، دیتابیس و هاست به انتخاب خودت.

## دانلود برای ویندوز (نسخه ۶٫۰)

۱. [صفحه دانلود](site/index.html) یا [GitHub Releases](https://github.com/khiyarusa/botforge-studio/releases/latest) را باز کن.
۲. فایل `BotForge.Studio_6.0.0_x64-setup.exe` را بگیر (و برای بررسی سلامت فایل `SHA256SUMS.txt` را هم دانلود کن).
۳. نصبی NSIS را اجرا کن — برای کاربر فعلی و بدون Administrator نصب می‌شود و اگر WebView2 نباشد خودکار نصبش می‌کند. بیلد بدون امضای تجاری ممکن است هشدار SmartScreen بدهد: **More info → Run anyway** و هش را با `SHA256SUMS.txt` مقایسه کن.
۴. **حرفه‌ای ← به‌روزرسانی ← بررسی به‌روزرسانی** نسخه‌های GitHub Releases را می‌بیند و لینک نصب‌کننده تازه را می‌دهد؛ نصب نسخه جدید پروژه‌ها و پشتیبان‌های مهاجرت را پاک نمی‌کند. فایل‌های قدیمی `.botforge` نسخه ۱/۲ خودکار با پشتیبان و دکمه بازگرداندن در نسخه ۴ مستقیم باز می‌شوند.

راهنمای کامل در [docs/25-windows-install.md](docs/25-windows-install.md)، [docs/release-notes-6.0.md](docs/release-notes-6.0.md) و [docs/migration-5-to-6.md](docs/migration-5-to-6.md) است.

## از اینجا در نسخه ۶ شروع کن (مبتدی‌اول)

۱. برنامه را باز کن و دکمه بزرگ **ساخت ربات** را بزن.
۲. در **یادگیری ← اولین ربات تو در ۵ دقیقه** مرحله‌به‌مرحله بساز، به `/start` جواب بده، در شبیه‌ساز تست کن و خروجی بگیر. اگر گیر کردی راهنما می‌بینی و **برایم انجام بده** یک کلیک است.
۳. در **خروجی** گزینه «اجرا روی رایانه من» را انتخاب کن. پوشه شامل `README-BEGINNER.md` دوزبانه (توضیح هر فایل، ۳ قدم اجرا، توقف و محل توکن) است؛ **رباتم را اجرا کن** اجرای لازم را بدون ترمینال بررسی می‌کند.
۴. خطای قرمز دیدی؟ **درستش کن** را بزن؛ بررسی می‌گوید چه شد، چرا و مشکل‌های ساده را خودکار درست می‌کند.

اسناد نسخه ۶: [یادداشت انتشار ۶٫۰](docs/release-notes-6.0.md) · [مهاجرت ۵٫x به ۶٫۰](docs/migration-5-to-6.md) · [آموزش‌های واقعی](docs/47-proper-tutorials.md) · [وضوح خروجی](docs/48-export-clarity.md) · [خطاهای انسانی و رفع](docs/52-human-errors-fixit.md) · [اسکرین‌شات‌های نسخه ۶](docs/screenshots/v6-text-layout/).

## روش کار
پروژه در مراحل شماره‌دار داخل [docs/stages](docs/stages) ساخته می‌شود. حالت پیش‌فرض، اجرای پیوسته خودکار است: وقتی همه معیارهای قبول، گیت‌های کیفیت و CI یک مرحله سبز شد، ایجنت گزارش را در [PROGRESS.md](PROGRESS.md) ثبت می‌کند، کامیت و پوش می‌کند و خودش مرحله بعد را شروع می‌کند. مراحل چک‌پوینت‌های جدا هستند و هرگز ادغام یا رد نمی‌شوند. ایجنت فقط هنگام گیر واقعی، انتخاب برگشت‌ناپذیر، نیاز به سکرت/حساب، تغییر مسیر محصول یا پایان همه مراحل از صاحب پروژه می‌پرسد. جزئیات در [AGENTS.md](AGENTS.md).

## شروع سریع (توسعه)

### پیش‌نیازها
- **Node.js نسخه ۲۲ یا بالاتر** و **Corepack** (نسخه pnpm قفل‌شده را خودکار فعال می‌کند)
- **Rust پایدار** همراه `rustfmt` و `clippy` (`rustup toolchain install stable --component rustfmt --component clippy`)
- **بیلد دسکتاپ ویندوز ۱۰/۱۱:** WebView2 Runtime (روی ویندوز ۱۱ از قبل نصب است)، Visual Studio Build Tools با بار کاری **Desktop development with C++** و تولچین **MSVC** راست
- **بیلد دسکتاپ لینوکس:** بسته‌های توسعه WebKitGTK 4.1، GTK 3، Ayatana AppIndicator، librsvg و patchelf

ساختار ورک‌اسپیس:
- `apps/studio` — رابط React + TypeScript + Vite و پوسته Tauri 2 در `apps/studio/src-tauri`
- `crates/core`، `crates/ir`، `crates/export-common`، `crates/codegen-python`، `crates/codegen-typescript`، `crates/codegen-rust` — کریت‌های ورک‌اسپیس Rust
- `packages/ui`، `packages/blocks` — پکیج‌های مشترک فرانت‌اند
- `examples`، `docs` — نمونه‌ها و مستندات

### نصب و اجرا
این دستورها را از ریشه مخزن اجرا کنید:

```bash
corepack enable
pnpm install
pnpm dev          # فقط فرانت‌اند روی http://127.0.0.1:1420
pnpm tauri dev    # پنجره دسکتاپ را باز می‌کند (نیازمند ابزارهای دسکتاپ)
```

### بیلد
```bash
pnpm build        # بیلد فرانت‌اند در apps/studio/dist
pnpm tauri build  # بیلد نصب‌کننده/بسته دسکتاپ برای سیستم‌عامل فعلی
```

بیلد ویندوز در GitHub Actions توسط ورک‌فلوی `Windows build` هم ساخته می‌شود و فایل `botforge-studio.exe` را به‌عنوان آرتیفکت بارگذاری می‌کند. بیلدهای سنگین و ویندوز همیشه در GitHub Actions انجام می‌شوند تا سرور ۲ گیگ‌رمی توسعه سبک بماند.
روی Ubuntu/Debian پیش‌نیازهای Tauri لینوکس را نصب کنید:

```bash
sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev patchelf
```

### کار با ویرایشگر بلوک
- از صفحه خانه روی **پروژه جدید** بزنید یا یک قالب آماده انتخاب کنید (خوش‌آمد، فروشگاه، پشتیبانی، نگهبان گروه، برنامه‌ریز کانال، رزرو نوبت، مسابقه، بازی امتیازی، بازی مسابقه‌ای، فروشگاه کامل، دستیار هوش مصنوعی، مرکز سرویس‌ها، هشدارهای دیسکورد، اتوماسیون JSON، بازی شخصیت دوبعدی، بازی مینی‌اپ). قالب‌ها از بلوک‌های واقعی ساخته شده‌اند و قبل از ویرایش اعتبارسنجی می‌شوند.
- **یاد بگیر** یک مسیر تعاملی شش‌درسی باز می‌کند: اولین ربات در ۱۵ دقیقه، نگهبان گروه، دیتابیس، بازی، فروشگاه و انتشار. شروع هر درس یک پروژه واقعی از قالب همان درس می‌سازد و یک راهنمای همراه با توضیح قدم‌به‌قدم، برجسته‌سازی بلوک روی بوم، نکته، نقطه‌های پیشرفت و نشان پایان درس نشان می‌دهد. پیشرفت در `botforge.learning-progress.v1` ذخیره می‌شود و دکمه «ادامه درس» همان پروژه و مرحله را بعد از بستن اپ برمی‌گرداند. هر درس قدم بعدی روشن دارد و پایان مسیر با نشان جشن گرفته می‌شود.
- **مثال‌ها** (اکو، یادآور روزانه، فروشگاه کوچک) پروژه‌های واقعی بلوکی در `fixtures/templates/` هستند؛ یک کلیک هر مثال را به پروژه قابل ویرایش در ویرایشگر تبدیل می‌کند.
- **هم‌خلبان هوش مصنوعی** (دکمه sparkles در نوار ابزار ویرایشگر) زبان ساده انگلیسی/فارسی را با برنامه‌ریز کاملاً آفلاین و اعتبارسنجی‌شده به بلوک تبدیل می‌کند؛ پیشنهاد تا دکمه «اعمال بلوک‌ها» چیزی را تغییر نمی‌دهد و قبل از اعمال یک نسخه پشتیبان در تاریخچه ذخیره می‌شود. حالت آنلاین اختیاری سازگار با OpenAI کلید را فقط در گاوصندوق سیستم‌عامل (Windows Credential Manager / macOS Keychain) نگه می‌دارد؛ همه قابلیت‌های آفلاین بدون اینترنت و کلید کار می‌کنند.
- **تاریخچه و نظرها** (آیکون ساعت در نوار ابزار) تا ۲۰ نسخه را محلی با برچسب خودکار/دستی نگه می‌دارد، تفاوت بصری Added/Removed/Changed نشان می‌دهد، قبل از بازگرداندن تأیید می‌گیرد و همیشه اول پشتیبان می‌سازد و نظر روی بلوک با حل/باز/حذف پشتیبانی می‌کند.
- **مدیریت باگ و ممیزی (مرحله ۲۰ / نسخه ۲):** BUGLOG دائمی، کاتالوگ خطای مرکزی انگلیسی/فارسی با علت و دکمه اصلاح یک‌کلیکی، ErrorBoundary بدون نمایش پشته خام، ژورنال ذخیره خودکار + نوشتن اتمیک خروجی با بازیابی و اطلاع‌رسانی، گزارش خطای ناشناس اختیاری + دانلود بسته JSON، فازینگ عمیق با گردش‌کار شبانه ۱۰۰ هزار ورودی، تست‌های ویژگی و اسکرین‌شات‌های EN/FA RTL در `docs/screenshots/`. جزئیات در `docs/audit/stage-20-audit.md` و `BUGLOG.md`.
- **رابط اسکرچ‌مانند (مرحله ۲۱ / نسخه ۲):** توکن‌های کلی‌مورفیسم (گردی ۱۶ تا ۲۸ پیکسل و سایه‌های لایه‌ای) با حالت تیره صیقل‌خورده، درخشش چسبیدن/بلندشدن/انیمیشن اتصال بلوک‌ها، هم‌ترازی مغناطیسی، صداهای ملایم اختیاری (پیش‌فرض خاموش در حرفه‌ای)، جست‌وجوی بلوک‌های موجود روی بوم با پرش به آن‌ها، culling دیداری برای بوم‌های ۱٬۰۰۰ تا ۵٬۰۰۰ بلوکی، ماسکوت غیرمسدودکننده و سازگار با کاهش حرکت (جشن/راهنما/نگرانی)، موجودک‌های پیشرفت به‌جای اسپینر، کانفتی اولین خروجی و تور **۱۰ دقیقه اول** قابل ردکردن/ادامه (قالب ← تغییر نام ← خراب‌کردن امن ← اصلاح ← شبیه‌سازی ← خروجی). ۱۴ اسکرین‌شات EN/FA روشن و تیره، walkthrough مبتدی و بنچمارک کشیدن ۱٬۰۰۰ بلوکی در CI اجرا می‌شوند؛ جزئیات در `docs/usability/stage-21-usability.md`، `BENCHMARKS.md` و `docs/screenshots/`.
- **دسترسی‌پذیری و بین‌المللی‌سازی عمیق (مرحله ۳۸ / نسخه ۳):** دو زبان جامعه دیگر (Français، Português؛ اکنون ۸ زبان رابط)، پشتیبانی تاریخ/عدد، ۶۴ اسکرین‌شات EN/FA/جامعه و axe روی ۲۴ صفحه همراه با حفظ بوم کیبورد، live region صفحه‌خوان، کاهش حرکت، کنتراست بالا، پالت کوررنگی، اثبات RTL و دروازه زبان ساده. جزئیات در `docs/45-accessibility-i18n-v3.md`.
- **موتور انعطاف (مرحله ۳۷ / نسخه ۳):** اعتبارسنجی تعریف بلوک سفارشی + رندر امن قالب، escape hatch کد با نوع و importهای مجاز/الگوهای ممنوع، رجیستری فریمورک‌های خروجی (پیش‌نمایش FastAPI/Hono)، نقشه‌برداری ورک‌فلو از بیلدرهای دیگر و پارسر امن فرمان‌های اتوماسیون استودیو. جزئیات در `docs/44-flexibility-engine.md`.
- **عملیات زنده (مرحله ۳۶ / نسخه ۳):** اعتبارسنجی هدف استقرار و نقشه‌های برگشت‌پذیر (VPS/Docker/serverless)، انتشار بدون توقف با برگشت، ارزیابی سلامت وزن‌دار، قواعد هشدار، فیلتر لاگ با حذف سکرت‌ها و نقشه پشتیبان/بازیابی/برگشت. جزئیات در `docs/43-live-ops.md`.
- **امپراتوری چند ربات (مرحله ۳۵ / نسخه ۳):** ناوگان تا ۲۰ پروفایل ربات (فقط نام متغیر env و شناسه دیتابیس مشترک)، نقش‌های تیمی با کمترین دسترسی (مالک/ادمین/سازنده/بیننده)، مسیرهای رویداد بین‌ربات‌ها با محدودسازی payload، برند سفید (نام/رنگ/https پشتیبانی) و دیالوگ EN/FA «ناوگان ربات و تیم». جزئیات در `docs/42-multi-bot-fleet.md`.
- **کانال‌ها و گروه‌های حرفه‌ای (مرحله ۳۴ / نسخه ۳):** ضداسپم (کلمات/لینک/تکراری/سیل)، خوش‌آمد کپچای یک‌بارمصرف منقضی‌شونده، پست زمان‌بندی‌شده با انتشار موعددار، امتیازدهی کوییز/نظرسنجی، آمار کانال و دیالوگ EN/FA «عملیات کانال‌ها»؛ فیکسچر کانال در capability matrix. جزئیات در `docs/41-channels-groups-pro.md`.
- **مینی‌اپ حرفه‌ای (مرحله ۳۳ / نسخه ۳):** چهار پوسته پیش‌نمایش، اندازه گوشی/تبلت/دسکتاپ در طراحی مینی‌اپ، اعتبارسنجی HMAC-SHA256 داده initData تلگرام با تست انقضا/دست‌کاری، کمک‌تابع‌های حافظه آفلاین و سفارش‌های پرداخت داخل مینی‌اپ idempotent با واحد خرد دقیق. جزئیات در `docs/40-miniapps-pro.md`.
- **فروشگاه و پرداخت (مرحله ۳۲ / نسخه ۳):** موتور تجارت دقیق بر حسب سنت (محاسبه عدد صحیح بدون خطای اعشار، کوپن، موجودی، سفارش idempotent، وب‌هوک پرداخت با حذف تکرار، فاکتور، اشتراک با تقویم clamp، تحلیل فروش) + **ساخت فروشگاه** بصری EN/FA؛ فیکسچر commerce در capability matrix. جزئیات در `docs/39-commerce-payments.md`.
- **هوش ربات (مرحله ۳۱ / نسخه ۳):** پنج بلوک بصری هوش مصنوعی/حافظه (`ai_rag_answer`, `ai_moderate`, `ai_intent`, `memory_save`, `memory_recall`) با متن/سند/نمونه EN/FA، جایگزین محلی و ذخیره `memory:<user>:<key>` برای هر کاربر؛ **طراح حافظه هوش مصنوعی** در نوار ابزار؛ کلید فقط از `.env` با سقف هزینه `BOTFORGE_AI_MAX_CALLS` (پیش‌فرض ۴۰) در هر سه زبان؛ تست شبیه‌ساز + رفتار Python تولیدی + codegen TS/Rust؛ جعبه‌ابزار اکنون ۱۲۷ بلوک. جزئیات در `docs/38-bot-intelligence.md`.
- **بازبینی عمیق و سخت‌سازی II (مرحله ۳۰ / نسخه ۳):** اسکریپت بازبینی آفلاین (`scripts/audit/deep_audit.mjs` + `docs/bench/deep-audit-report.json`) برای تضمین صفر بودن P0/P1 در BUGLOG، موجودی ۳۶ SBOM/lockfile، اتصال فاز شبانه و دروازه‌های بودجه/گزارش؛ مجموعه فاز/ویژگی/ایمنی خرابی (`fuzz-stage30.test.ts`) روی پروژه/قالب/افزونه/دیتابیس جهش‌یافته، localStorage خراب و ثابت‌های نظر/امتیاز. جزئیات در `docs/37-v3-deep-audit.md`.
- **انتشار ۳٫۰٫۰ (مرحله ۳۹):** نصب‌کننده ویندوز `BotForge.Studio_6.0.0_x64-setup.exe` با checksum SHA-256، کانال‌های به‌روزرسانی پایدار/بتا با برگشت مستند، یادداشت انتشار EN/FA و راهنمای مهاجرت ۲٫x→۳٫۰، چک‌لیست انتشار و برنامه پایش پس از انتشار، دموی متحرک GIF و دروازه‌های انتشار (۳۵۹ تست TS، axe روی ۲۴ صفحه، ۶۴ اسکرین‌شات). جزئیات در `docs/release-notes-5.0.md`، `docs/migration-4-to-5.md` و `docs/launch-checklist-3.0.md`.
- **انتشار ۲٫۰٫۰ (مرحله ۲۹):** نصب‌کننده ویندوز `BotForge Studio_2.0.0_x64-setup.exe` با checksum SHA-256، کانال‌های به‌روزرسانی پایدار/بتا با برگشت مستند، یادداشت انتشار EN/FA و راهنمای مهاجرت ۱٫x→۲٫۰، چک‌لیست انتشار و برنامه پایش پس از انتشار، دموی متحرک GIF و دروازه‌های انتشار (۳۱۵ تست TS، axe روی ۱۷ صفحه، ۵۲ اسکرین‌شات). جزئیات در `docs/release-notes-2.0.md`، `docs/migration-1-to-2.md` و `docs/launch-checklist-2.0.md`.
- **اعتماد جامعه و بازار (مرحله ۲۸ / نسخه ۲):** بررسی امضای قالب/افزونه (ECDSA P-256 با کلیدهای معتبر + فیکسچر امضاشده)، اسکنر گسترده بدافزار/مبهم‌سازی، پنجره اعتماد اجباری قبل از نصب/استفاده با نتیجه اسکن، وضعیت امضا و مجوزهای استخراج‌شده (بسته بدون امضا فقط با تأیید صریح)، نظرها و امتیازدهی ضداسپم، صف گزارش/مدیریت با پنهان/مسدودکردن و **راهنمای مدیریت**، اعتبار بازآفرینی + انتخاب‌گر مجوز ساده (MIT/Apache/CC BY)، منتخب ماهانه و **خروجی یک‌کلیکی GitHub** (ZIP + لینک ایشو). جزئیات در `docs/36-community-marketplace-trust.md` و `docs/moderation-runbook.md`.
- **دسترسی‌پذیری و بین‌المللی‌سازی (مرحله ۲۷ / نسخه ۲):** **بوم کیبورد** برای افزودن، ویرایش فیلد، اتصال/قطع و حذف بلوک فقط با Tab/Enter/کلیدهای جهت و اعلام‌های `aria-live`؛ لینک پرش به بوم، تمرکز واضح، کنتراست بالا و کاهش حرکت کامل؛ **رنگ‌های امن کوررنگی** با نماد خانواده‌ها؛ **چهار زبان جامعه** (Español، Deutsch، Türkçe، العربية با بازگشت به انگلیسی)؛ جداسازی متن راست‌به‌چپ/چپ‌به‌راست؛ تنظیم **تقویم جلالی + میلادی** با پیش‌نمایش زنده؛ ۴۶ اسکرین‌شات EN/FA/جامعه؛ بررسی **axe-core** و ساخت خودکار ربات خوش‌آمد فقط با کیبورد در CI. جزئیات در `docs/35-accessibility-i18n-deep.md`.
- **داده، مقیاس و چند ربات (مرحله ۲۶ / نسخه ۲):** **طراح مهاجرت** بصری با دیف زنده اسکیما، تحلیل امنیت برگشت، برگشت امن و SQL داده اولیه برای SQLite/PostgreSQL/MySQL؛ **مرکز پشتیبان‌گیری** با پشتیبان رمزگذاری‌شده AES-256-GCM/PBKDF2، بازیابی ادغام/جایگزینی، پشتیبان/بازیابی داده ربات از طریق API ادمین (`/admin/api/restore`)، پشتیبان زمان‌بندی‌شده (۳ مورد آخر محلی) و تمرین بازیابی خودکار (`scripts/audit/restore_drill.mjs`)؛ **پروفایل‌های چند ربات** با راز هر ربات فقط در گاوصندوق سیستم‌عامل؛ **بلوک‌های تحلیلی** حریم‌خصوصی‌پسند (`analytics_track`, `analytics_funnel`, `analytics_count`, `analytics_dau`, `analytics_error_rate`) با هش یک‌طرفه شناسه کاربر، کارت‌های آماری در پنل ادمین و **داشبورد تحلیلی** استودیو (DAU، نمودار رویدادها، ریزش قیف و نرخ خطا). جزئیات در `docs/34-data-scale-multibot.md` و `docs/restore-drill.md`.
- **برابری خروجی و سخت‌سازی runtime (مرحله ۲۵ / نسخه ۲):** مجموعه هم‌ارزی ۲۴۰ برنامه‌ای روی شبیه‌ساز و ربات‌های تولیدی Python/TypeScript/Rust در CI یکسان رفتار می‌کند؛ تست بار ۱٬۰۰۰ و ۱۰٬۰۰۰ به‌روزرسانی با زمان/CPU/RSS منتشر می‌شود؛ ربات‌های تولیدی از `BOTFORGE_TRANSPORT` برای انتخاب پولینگ/وب‌هوک، fallback از وب‌هوک به پولینگ، خاموشی ملایم با SIGINT/SIGTERM، حذف به‌روزرسانی تکراری تا ۲۴ ساعت و backpressure صف Redis با `BOTFORGE_QUEUE_MAX` و پردازش مستقیم پشتیبانی می‌کنند؛ هر خروجی lockfile (`requirements.lock`، `package-lock.json`، `Cargo.lock --locked`)، SBOM استاندارد CycloneDX 1.5، وابستگی‌های حداقلی پین‌شده و اسکن آسیب‌پذیری OSV دارد؛ راهنمای چرخش راز در `docs/33-runtime-hardening.md`.
- **ارتقای موتور منطق (مرحله ۲۴ / نسخه ۲):** طراح بصری **ماشین حالت** حالت‌ها و گذارهای گفتگو را با یک کلیک به بلوک‌های معمولی و معتبر IR تبدیل می‌کند (رفتار یکسان با نسخه بلوکی در تست‌های هم‌ارزی شبیه‌ساز ثابت شده)، به‌همراه بلوک‌های مدیریت خطا (`try_catch`، `retry_backoff`، `fallback_reply`، `dead_letter`)، بلوک‌های async و سفر در زمان (`delay_ms`، `schedule_job`، `rate_limit`، `debounce`، `per_user_lock`) با ساعت مجازی در شبیه‌ساز، بلوک تست (`assert_condition`) با خطای مورد انتظار/دکمه در سناریوها و **اجرای همه سناریوها**، و بلوک‌های اعتبارسنجی داده (`regex_matches`، `text_sanitize`، `text_mask`) با **جعبه ابزار اعتبارسنجی** زنده (سازنده regex، پاک‌سازی متن و ماسک ورودی). هر ۱۳ بلوک جدید متن EN/FA، نمونه آموزشی و برابری خروجی Python/TypeScript/Rust دارند؛ جزئیات در `docs/32-logic-engine.md`.
- **SDK افزونه نسخه ۲، CLI بدون رابط، واردکننده‌ها و تب‌های فضای کاری (مرحله ۲۳ / نسخه ۲):** بسته‌های افزونه نسخه ۲ با امضای ECDSA، بلوک‌های مقدار اعلامی، پوسته‌های دارای بررسی کنتراست WCAG، بسته‌های آموزشی، تأیید دسترسی `network` و سیاست منسوخ‌شدن v1 (`docs/plugin-sdk-v2.md` و نمونه `fixtures/packs/example-plugin-v2.json`)؛ دستور `pnpm cli -- validate|simulate|test|export` بدون رابط گرافیکی با منطق واقعی استودیو و خروجی بایت‌به‌بایت یکسان با GUI از طریق هسته Rust؛ واردکننده لیست دستورهای BotFather، اسکلت پایتون aiogram به‌صورت بهترین‌تلاش و فایل ZIP قالب با اسکن امنیتی؛ تب‌های ماندگار چندپروژه‌ای و کتابخانه بلوک مشترک برای کپی دسته بلوک بین پروژه‌ها؛ و تست‌های golden مهاجرت IR نسخه ۰ و فایل‌های پروژه v1/v2. جزئیات در `docs/31-flexibility-cli-importers.md` و `docs/plugin-sdk-v2.md`.
- **آموزش زنده، مأموریت‌ها و گالری (مرحله ۲۲ / نسخه ۲):** داده نسخه‌دار آموزش EN/FA (`fixtures/tutorials/tutorials.v1.json`)، تورهای همراه تعاملی که UI واقعی را برجسته می‌کنند، منتظر اقدام واقعی در شبیه‌ساز/بوم می‌مانند و به تلاش اشتباه واکنش می‌دهند؛ سه مأموریت با XP، نشان و نقشه پیشرفت؛ راهنمای دقیق ماسکوت با اصلاح یک‌کلیکی (افزودن بلوک شروع، وصل‌کردن سوکت کم، اصلاح خودکار فیلد، افزودن بلوک سازگار بعد از اتصال اشتباه)؛ و گالری ۲۲ ربات کامل که هر کدام قابل بازکردن، کپی/تغییر و دارای تور همراه هستند. همه درس‌ها، مأموریت‌ها و تورهای گالری در تست‌های UI خودکار EN/FA کامل می‌شوند؛ جزئیات در `docs/07-tutorials.md`، `docs/usability/stage-22-beginner.md` و `docs/screenshots/`.
- **کارایی و مقیاس (مرحله ۱۹):** ویرایشگر ۵٬۰۰۰ بلوک را در ~۴۱۰ms و ۱۰٬۰۰۰ بلوک را در ~۴۴۵ms (بودجه headless در CI) بارگذاری می‌کند، Vite بسته Blockly/React/locales را جدا می‌کند تا ورودی اصلی ~۸۰KB gzip باشد، هسته Rust خروجی‌های بدون تغییر را با هش محتوا کش می‌کند و ربات‌های تولیدشده صف اختیاری Redis (`BOTFORGE_REDIS_URL`, `BOTFORGE_WORKERS`، حذف تکراری + FIFO + fallback امن) با `redis:7-alpine` در compose داکر دارند. اسکریپت‌های بودجه در CI اجرا می‌شوند و عددها در [BENCHMARKS.md](BENCHMARKS.md) و [docs/12-performance-and-ci.md](docs/12-performance-and-ci.md) هستند.
- **استقرار** (دکمه هدر) جادوگر انتشار را باز می‌کند: اجرای محلی، Docker، VPS (systemd) یا قالب PaaS (Render، Railway، Fly.io)، زبان و پولینگ/وب‌هوک را انتخاب کن و بسته‌ای شامل `DEPLOY.md`، `deploy/env.production.example`، اسکریپت پشتیبان، Dockerfile/compose/systemd/کانفیگ پلتفرم و manifest بساز. جادوگر توکن/وب‌هوک با `getMe`، `getWebhookInfo` و اختیاری `setWebhook` بررسی زنده انجام می‌دهد و توکن فقط در حافظه می‌ماند (هرگز در پروژه، `localStorage`، خروجی یا لاگ ذخیره نمی‌شود)؛ همچنین می‌تواند سلامت `/health` مستقر را بررسی کند. هر ربات تولیدشده حالا لاگ JSON ساخت‌یافته، شمارنده خطا با حذف توکن، متریک Prometheus در `/metrics`، مسیر `/health`، پنل وب `/admin` و APIهای محافظت‌شده ادمین برای آمار (کاربران، مشترکین، سفارش‌ها، درآمد)، پیام همگانی بخش‌بندی‌شده قابل ادامه (`all`, `users`, `admins`, `subscribers`, `tag:<tag>`) و دانلود پشتیبان JSON دارد؛ جزئیات در [docs/14-deployment-observability.md](docs/14-deployment-observability.md). را باز می‌کند: عنوان، توضیح، رنگ اصلی، زمان دور (۵ تا ۱۲۰ ثانیه)، امتیاز هر لمس، متن دکمه‌ها و ظرفیت جدول امتیاز همراه پیش‌نمایش زنده و آفلاین محدودشده. خروجی هر سه زبان `miniapp/index.html` یعنی بازی HTML5 سکه با جدول امتیاز محلی و ارسال امتیاز با `Telegram.WebApp.sendData` را می‌سازد؛ `send_mini_app`، `event_mini_app` و `mini_app_score` آن را با بررسی سخت‌گیرانه HTTPS، پذیرش فقط پیام سرویس `web_app_data` و اعتبارسنجی JSON/محدوده امتیاز به ربات‌های Python/TypeScript/Rust وصل می‌کنند (امتیاز خراب یا خارج از محدوده ۰ می‌شود). هیچ توکن رباتی وارد مینی‌اپ نمی‌شود؛ جزئیات در [docs/29-mini-apps-widgets.md](docs/29-mini-apps-widgets.md).
- **قالب‌ها ← بازکردن گالری جامعه** قالب‌های منتخب با امتیاز ۱ تا ۵ ستاره را نشان می‌دهد، امکان اشتراک پروژه به‌صورت فایل اسکن‌شده `botforge.template.v1`، واردکردن قالب/افزونه و دیدن چالش‌های ماهانه را می‌دهد. اسکنر سکرت، اسکریپت، آدرس خصوصی، بلوک خطرناک، IR بزرگ/نامعتبر را قبل از انتشار یا افزودن متوقف می‌کند؛ اشتراک‌ها و امتیازها در `localStorage` می‌مانند.\n- **حرفه‌ای ← پک‌ها و افزونه‌ها** سه پک داخلی دیسکورد، اتوماسیون/API و بازی دوبعدی را نشان می‌دهد و افزونه‌های JSON با فرمت `botforge.plugin.v1` را نصب می‌کند. افزونه‌ها فقط ماکرو بلوکی امن از بلوک‌های هسته اضافه می‌کنند — هیچ کد دلخواهی اجرا نمی‌شود؛ افزونه خراب یا ناامن با توضیح ساده رد می‌شود و استودیو را نمی‌خواباند. پک‌های داخلی بدون تغییر شناسه یا رفتار بلوک‌های قدیمی به پروژه‌های قبلی اضافه می‌شوند.
- **حرفه‌ای ← به‌روزرسانی** نسخه فعلی را نشان می‌دهد، GitHub Releases را امن بررسی می‌کند (خطای آفلاین پیام آرام و لینک دانلود دستی دارد) و به پروژه‌ها دست نمی‌زند. **حرفه‌ای ← گزارش باگ** یک گزارش خصوصی (نسخه اپ، تنظیمات، تعداد پروژه‌ها و یادداشت تو) با حذف خودکار اطلاعات محرمانه می‌سازد. هیچ بلوک پروژه، چت یا توکنی داخل آن نیست و می‌توانی متن را کپی یا دانلود کنی.
- دکمه‌های **توضیح بده** روی بلوک‌ها (نوار ابزار، نوار بلوک انتخاب‌شده، نتیجه جست‌وجو و کارت بلوک کانونی درس)، روی هر خطای **بررسی پروژه** و روی هر تنظیم خروجی قرار دارند. توضیح هر بلوک شامل کارکرد، مثال واقعی، اشتباه رایج، بلوک‌های مرتبط قابل کلیک و درس کوتاه دسته است؛ همه به انگلیسی و فارسی.
- بلوک‌ها را از جعبه‌ابزار رنگی بکشید یا با کلمه ساده فارسی/انگلیسی جست‌وجو کنید. جعبه‌ابزار حالا ۱۲۷ بلوک دارد: بلوک‌های هسته، پک تلگرام، دیتابیس، اقتصاد بازی، فروشگاه، API/اینترنت، هوش مصنوعی و بلوک‌های پک‌های توسعه (وب‌هوک/امبد دیسکورد، اتوماسیون JSON، صحنه/شخصیت/برخورد/امتیاز دوبعدی). نتیجه جست‌وجو در مرکز بوم اضافه می‌شود.
- سوکت‌های مقدار گرد تایپ‌دارند (متن، عدد، درست/نادرست، کاربر، پیام، لیست، جدول). قطعه اشتباه وصل نمی‌شود و دلیل ساده همراه راه‌حل نشان می‌دهد.
- بلوک‌های خطرناک (`ban_user`، `broadcast_message`، `set_role`، `db_clear`) قبل از ماندن در بوم تأیید صریح می‌خواهند و پروژه‌های دارای این بلوک‌ها بنر هشدار ساده نشان می‌دهند.
- نوار ابزار واگرد، از نو، بزرگ‌نمایی، کوچک‌نمایی و جای‌دادن بلوک‌ها دارد. با **حرفه‌ای ← نمایش ابزارهای حرفه‌ای** کپی/تکرار، گروه‌بندی و جمع‌کردن، بازکردن، مرتب‌کردن و نقشه کوچک بوم ظاهر می‌شود.
- دکمه **دیتابیس** طراح بصری دیتابیس را باز می‌کند: افزودن جدول و ستون، انتخاب نوع و کلید اصلی/یکتا، ساخت رابطه یک‌به‌چند و چندبه‌چند، ویرایش داده نمونه، دیدن مایگریشن‌های امن، پشتیبان‌گیری/برگرداندن طراحی و هشدار ساده قبل از حذف جدول یا ستون. SQLite پیش‌فرض است و با انتخاب PostgreSQL اسکریپت مایگریشن با لهجه PostgreSQL تولید می‌شود. هر تغییر مایگریشن افزایشی می‌سازد تا سطرهای قبلی سالم بمانند.
- کارها خودکار ذخیره می‌شود و قبل از بسته‌شدن یا مخفی‌شدن صفحه هم نوشته می‌شود. **ذخیره فایل** یک فایل نسخه‌دار `.botforge` می‌دهد و **باز کردن فایل** آن را وارد می‌کند و فایل خراب را با زبان ساده توضیح می‌دهد.

### بررسی و آزمایش بی‌خطر
- کارت **بررسی پروژه** IR نسخه‌دار را اعتبارسنجی می‌کند و هر مشکل را ساده و دوزبانه توضیح می‌دهد: چه شد، کجاست و چطور درست می‌شود. با کلیک روی هر خطا همان بلوک پیدا و برجسته می‌شود.
- شبیه‌ساز **رباتت را امتحان کن** یک چت نمایشی با کاربر فرضی، گزینه گروه/مدیر آزمایشی، دکمه‌ها، متغیرها و سطرهای زنده و اجرای قدم‌به‌قدم است و بلوک فعال را روشن می‌کند. هیچ توکن واقعی یا اینترنتی لازم نیست.
- کارت **تست‌های سناریویی** می‌گذارد بنویسی «این را بفرست، ربات باید این را جواب بدهد»، آن را داخل اپ اجرا کنی و سناریوها در پروژه بمانند.
- `.botforge` نسخه ۳ شامل IR نسخه‌دار (همراه اسکیما و مایگریشن‌های دیتابیس)، سناریوها و workspace ویرایشگر است. فایل‌های نسخه ۱ و ۲ با مهاجرت خودکار، پشتیبان‌گیری و دکمه بازگرداندن باز می‌شوند.

### خروجی گرفتن ربات (Python، TypeScript و Rust)
- در ویرایشگر روی **خروجی** بزن و **Python (aiogram 3)**، **TypeScript (grammY)** یا **Rust (teloxide)** را انتخاب کن. هر سه همین گزینه‌ها را دارند: تک‌فایلی یا چندفایلی (پوشه پکیج یا تخت)، پولینگ یا وب‌هوک، فایل‌های اختیاری Docker، زبان README (انگلیسی، فارسی یا هر دو) و زبان کامنت کد.
- **پیش‌نمایش فایل‌ها** اول پروژه را با هسته Rust اعتبارسنجی می‌کند — پروژه خراب هرگز به خروجی نمی‌رسد — بعد درخت فایل‌ها را نشان می‌دهد و می‌توانی داخل هر فایل را ببینی. **ذخیره در پوشه** فقط در پوشه تازه یا خالی می‌نویسد و فایل‌های موجود را بازنویسی نمی‌کند.
- جدول **سازگاری بلوک‌ها** داخل پنل خروجی هر بلوک را با زبان‌های پشتیبانی‌شده نشان می‌دهد. هر سه زبان هر ۱۰۴ بلوک را پشتیبانی می‌کنند و هر کمبود احتمالی بعدی شفاف نمایش داده می‌شود، نه پنهان.
- پروژه‌های Python از **aiogram 3.34.0**، پروژه‌های TypeScript از **grammY 1.48.0** با TypeScript سخت‌گیرانه، ESM/NodeNext و `node:test`، و پروژه‌های Rust از **teloxide 0.17.0** با Tokio، خطاهای تایپ‌دار (`BotError`)، لاگ با `env_logger`، تنظیمات `.env` و کد خوانای `Logic`/`Transport` بدون انبوه ماکرو استفاده می‌کنند. هر سه سکرت را فقط از `.env` می‌خوانند، `.env.example` با جای‌نگهدار، اسکریپت اجرا، README دوزبانه (با راهنمای قدم‌به‌قدم ویندوز برای Rust) و تست رفتاری با ترابری فرضی تلگرام بدون توکن یا اینترنت دارند.
- بلوک‌های مرحله ۰۷ در هر سه آداپتور هم پیاده شده‌اند: رسانه، کیبورد معمولی، ویرایش/حذف/سنجاق، پست کانال، صف/تأیید/زمان‌بندی محتوا، پیام همگانی به مشترک‌ها و مدیریت گروه. رویداد زمان‌بندی (`event_schedule`) وقتی `BOTFORGE_ADMIN_CHAT_ID` عددی در `.env` باشد در پس‌زمینه اجرا می‌شود؛ اجراکننده‌های مشترک شبیه‌ساز هم `[photo]`، `[file]`، `[join]`، `[reaction] <emoji>`، `[poll]` و `[schedule:<every>]` هستند. کاتالوگ کامل بلوک‌ها با مثال واقعی برای هر بلوک در [docs/03-block-catalog.md](docs/03-block-catalog.md) است.
- پروژه‌های دارای دیتابیس در هر سه زبان `migrations/*.sql`، اجراکننده مایگریشن و لایه دیتابیس را تولید می‌کنند (SQLite با `sqlite3`، `node:sqlite` و `rusqlite`؛ `BOTFORGE_DB_PATH` پیش‌فرض `botforge.db`). تست‌های تولیدی ثابت می‌کنند افزودن ستون پس از درج سطر قدیمی، سطر را نگه می‌دارد و ستون جدید را اضافه می‌کند؛ ذخیره/به‌روزرسانی/پیدا/حذف/شمارش/مرتب‌سازی/رتبه/پاک‌کردن هم تست می‌شوند. برای PostgreSQL فایل‌های مایگریشن با تایپ‌های PostgreSQL (`DOUBLE PRECISION`، `TIMESTAMP`، `BOOLEAN`) ساخته می‌شوند.
- پروژه‌های دارای API/هوش مصنوعی/ایمیل کلیدها را فقط در `.env` نگه می‌دارند؛ بلوک‌ها فقط نام متغیر را ذخیره می‌کنند و `.env.example` فقط جای‌نگهدار دارد. هنگام قطع سرویس پاسخ امن یا `api_error` ساده برمی‌گردد و تست‌ها با `BOTFORGE_OFFLINE=1` بدون شبکه اجرا می‌شوند.\n- پروژه‌های دارای بازی/فروشگاه مایگریشن اقتصاد (`wallets`, `inventory`, `reward_claims`, `orders`) را خودکار می‌سازند؛ جایزه‌ها با کلید یکتا/روزانه اتمی‌اند و خرید با تراکنش فوری انجام می‌شود تا سکه منفی یا دوباره‌خرج‌کردن ممکن نباشد. تست‌های تولیدی در هر سه زبان این رفتارها را مستقیم بررسی می‌کنند.
- نمونه‌های طلایی در [examples/python/welcome-single](examples/python/welcome-single)، [examples/python/welcome-multi](examples/python/welcome-multi)، [examples/typescript/welcome-single](examples/typescript/welcome-single)، [examples/typescript/welcome-multi](examples/typescript/welcome-multi)، [examples/rust/welcome-single](examples/rust/welcome-single) و [examples/rust/welcome-multi](examples/rust/welcome-multi) به‌همراه نمونه‌های دیتابیسی/بازی/فروشگاه [examples/python/score-game](examples/python/score-game)، [examples/typescript/score-game](examples/typescript/score-game)، [examples/rust/score-game](examples/rust/score-game)، [examples/python/quiz-game](examples/python/quiz-game)، [examples/python/shop-store](examples/python/shop-store)، [examples/typescript/quiz-game](examples/typescript/quiz-game)، [examples/typescript/shop-store](examples/typescript/shop-store)، [examples/rust/quiz-game](examples/rust/quiz-game) و [examples/rust/shop-store](examples/rust/shop-store) و نمونه‌های مرحله ۱۰ [examples/python/ai-assistant](examples/python/ai-assistant)، [examples/python/api-hub](examples/python/api-hub)، [examples/typescript/ai-assistant](examples/typescript/ai-assistant)، [examples/typescript/api-hub](examples/typescript/api-hub)، [examples/rust/ai-assistant](examples/rust/ai-assistant) ، [examples/rust/api-hub](examples/rust/api-hub) و نمونه‌های پک‌های مرحله ۱۴ [examples/python/discord-alerts](examples/python/discord-alerts)، [examples/python/automation-demo](examples/python/automation-demo)، [examples/python/game2d-demo](examples/python/game2d-demo)، [examples/typescript/discord-alerts](examples/typescript/discord-alerts)، [examples/typescript/automation-demo](examples/typescript/automation-demo)، [examples/typescript/game2d-demo](examples/typescript/game2d-demo)، [examples/rust/discord-alerts](examples/rust/discord-alerts)، [examples/rust/automation-demo](examples/rust/automation-demo) و [examples/rust/game2d-demo](examples/rust/game2d-demo) و نمونه‌های مینی‌اپ مرحله ۱۷ [examples/python/mini-app-game](examples/python/mini-app-game)، [examples/typescript/mini-app-game](examples/typescript/mini-app-game) و [examples/rust/mini-app-game](examples/rust/mini-app-game) هستند. بررسی سناریوی مشترک هر سه زبان را مقایسه می‌کند: `node scripts/behavior/check_three_lang_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json target/rust-export/debug/botforge-parity-runner`.

### گیت‌های کیفیت
هر مرحله باید همه این‌ها را به‌صورت محلی و در CI سبز کند تا مرحله بعد شروع شود:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm cli -- validate fixtures/ir/valid-welcome.json
pnpm cli -- test fixtures/project/welcome-tests.botforge
pnpm test:screenshots
pnpm test:walkthrough
pnpm test:walkthrough:quest
pnpm test:bench:drag
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
python -m unittest discover -s examples/python/welcome-single/tests -v
python -m unittest discover -s examples/python/welcome-multi/tests -v
python -m unittest discover -s examples/python/score-game/tests -v
python -m unittest discover -s examples/python/quiz-game/tests -v
python -m unittest discover -s examples/python/shop-store/tests -v
python -m unittest discover -s examples/python/ai-assistant/tests -v
python -m unittest discover -s examples/python/api-hub/tests -v
python -m unittest discover -s examples/python/discord-alerts/tests -v
python -m unittest discover -s examples/python/automation-demo/tests -v
python -m unittest discover -s examples/python/game2d-demo/tests -v
python -m unittest discover -s examples/python/mini-app-game/tests -v
(cd examples/typescript/welcome-single && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/welcome-multi && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/score-game && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/quiz-game && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/shop-store && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/ai-assistant && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/api-hub && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/discord-alerts && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/automation-demo && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/game2d-demo && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/welcome-single/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/welcome-single/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/welcome-multi/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/welcome-multi/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/score-game/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/score-game/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/quiz-game/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/quiz-game/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/shop-store/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/shop-store/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/ai-assistant/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/ai-assistant/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/api-hub/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/api-hub/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/discord-alerts/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/discord-alerts/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/automation-demo/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/automation-demo/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/game2d-demo/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/game2d-demo/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo build --manifest-path scripts/behavior/rust_runner/Cargo.toml
node scripts/behavior/check_three_lang_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json target/rust-export/debug/botforge-parity-runner
```

CI روی هر push و pull request اجرا می‌شود: `.github/workflows/ci.yml` مستندات و سکرت‌ها، فرمت/لینت/تایپ‌چک/تست/بیلد فرانت‌اند، فرمت/clippy/تست Rust (شامل تولید مایگریشن PostgreSQL و همه قالب‌های آماده)، تست‌های خروجی Python/TypeScript/Rust شامل تست داده/مایگریشن، اقتصاد امن، فروشگاه، مقاومت آفلاین ai-assistant و api-hub، و هم‌ارزی سناریوی سه‌زبانه را بررسی می‌کند؛ `.github/workflows/windows-build.yml` فایل اجرایی ویندوز را می‌سازد.

## نقشه مستندات
- [چشم‌انداز و اصل‌ها](docs/00-vision-and-principles.md) · [معماری](docs/01-architecture.md) · [تجربه کاربری گوگولی](docs/02-ux-cute-menus.md)
- [کاتالوگ بلوک](docs/03-block-catalog.md) · [موتور خروجی](docs/04-export-engine.md) · [طراح دیتابیس](docs/05-database-designer.md)
- [بازی و همه‌چیز](docs/06-games-and-everything.md) · [آموزش‌ها](docs/07-tutorials.md) · [کیفیت](docs/08-quality-no-bugs.md)
- [امنیت](docs/09-security-privacy.md) · [نقشه راه](docs/10-roadmap.md) · [تلگرام پیشرفته](docs/11-advanced-telegram.md)
- [کارایی](docs/12-performance-and-ci.md) · [هم‌خلبان هوش مصنوعی](docs/13-ai-copilot.md) · [استقرار و مشاهده‌پذیری](docs/14-deployment-observability.md)
- [یادداشت انتشار ۳٫۰](docs/release-notes-5.0.md) · [مهاجرت ۲٫x به ۳٫۰](docs/migration-4-to-5.md) · [چک‌لیست انتشار ۳٫۰](docs/launch-checklist-3.0.md) · [یادداشت انتشار ۲٫۰](docs/release-notes-2.0.md) · [مهاجرت ۱٫x به ۲٫۰](docs/migration-1-to-2.md) · [چک‌لیست انتشار ۲٫۰](docs/launch-checklist-2.0.md) · [اعتماد جامعه و بازار (مرحله ۲۸)](docs/36-community-marketplace-trust.md) · [راهنمای مدیریت](docs/moderation-runbook.md) · [دسترسی‌پذیری و بین‌المللی‌سازی (مرحله ۲۷)](docs/35-accessibility-i18n-deep.md) · [داده، مقیاس و چند ربات (مرحله ۲۶)](docs/34-data-scale-multibot.md) · [تمرین بازیابی](docs/restore-drill.md) · [سخت‌سازی runtime (مرحله ۲۵)](docs/33-runtime-hardening.md) · [موتور منطق (مرحله ۲۴)](docs/32-logic-engine.md) · [افزونه‌ها](docs/15-plugin-system.md) · [زبان و فونت](docs/16-i18n-fonts-rtl.md) · [داده و مقیاس](docs/17-data-and-scale.md) · [ثبت ریسک‌ها](docs/18-risk-register.md) · [مینی‌اپ و ویجت‌ها](docs/29-mini-apps-widgets.md) · [استقرار و مشاهده‌پذیری](docs/14-deployment-observability.md)

## وضعیت
**BotForge Studio ۳٫۰٫۰** منتشر شد: بسط نسخه ۳ (مراحل ۳۰–۳۹) بر پایه ۲٫۰ با هوش ربات، تجارت دقیق، مینی‌اپ حرفه‌ای، عملیات کانال/گروه، ناوگان چند ربات، نقشه‌های عملیات زنده، موتور انعطاف و دسترسی‌پذیری/بین‌المللی‌سازی عمیق‌تر، در قالب نصب‌کننده ویندوز با checksum بررسی‌شده، یادداشت انتشار EN/FA، راهنمای مهاجرت و چک‌لیست انتشار ارائه شد. [docs/release-notes-5.0.md](docs/release-notes-5.0.md)، [docs/migration-4-to-5.md](docs/migration-4-to-5.md) و [docs/launch-checklist-3.0.md](docs/launch-checklist-3.0.md) را ببین.

مرحله ۲۸ (بسط نسخه ۲) اضافه شد: گالری جامعه اکنون نصب/استفاده اسکن‌شده و همراه افشای اعتماد را اجباری می‌کند، امضای قالب و افزونه را بررسی می‌کند، بسته‌های بدون امضا را تا تأیید صریح کاربر مسدود می‌کند، بدافزار/مبهم‌سازی را اسکن می‌کند، نظر و امتیاز را محدود می‌کند، صف گزارش/مدیریت با راهنمای مدیریت دارد، اعتبار بازآفرینی و انتخاب مجوز ساده را نگه می‌دارد و بسته نمایشگاه GitHub را با یک کلیک می‌سازد. گزارش در [PROGRESS.md](PROGRESS.md)، [docs/36-community-marketplace-trust.md](docs/36-community-marketplace-trust.md) و [docs/moderation-runbook.md](docs/moderation-runbook.md).

مرحله ۲۷ (بسط نسخه ۲) اضافه شد: ساخت ربات فقط با کیبورد و اعلام‌های صفحه‌خوان، دسترسی‌پذیری تأییدشده با axe-core در ۱۳ صفحه EN/FA/جامعه، رنگ‌های امن کوررنگی با نماد، چهار زبان جامعه، تقویم جلالی و میلادی و بازبینی زبان ساده برای همه رشته‌های EN/FA. گزارش در [PROGRESS.md](PROGRESS.md) و [docs/35-accessibility-i18n-deep.md](docs/35-accessibility-i18n-deep.md).

مرحله ۲۶ (بسط نسخه ۲) اضافه شد: طراح مهاجرت بصری با برگشت و SQL داده اولیه برای SQLite/PostgreSQL/MySQL، پشتیبان رمزگذاری‌شده/زمان‌بندی‌شده و بازیابی داده ربات با تمرین خودکار، پروفایل‌های چند ربات با راز گاوصندوق سیستم‌عامل، و بلوک‌های تحلیلی حریم‌خصوصی‌پسند با داشبورد خودمیزبان. گزارش در [PROGRESS.md](PROGRESS.md)، [docs/34-data-scale-multibot.md](docs/34-data-scale-multibot.md) و [docs/restore-drill.md](docs/restore-drill.md).

مرحله ۲۵ (بسط نسخه ۲) اضافه شد: مجموعه هم‌ارزی ۲۴۰ برنامه‌ای در شبیه‌ساز و خروجی‌های Python/TypeScript/Rust یکسان است؛ تست بار ۱k/10k زمان/CPU/حافظه را منتشر می‌کند؛ runtime تولیدی خاموشی ملایم، fallback وب‌هوک/پولینگ، جلوگیری از به‌روزرسانی تکراری و backpressure صف دارد؛ و هر خروجی lockfile، SBOM CycloneDX، وابستگی حداقلی و اسکن OSV دارد. گزارش در [PROGRESS.md](PROGRESS.md) و [docs/33-runtime-hardening.md](docs/33-runtime-hardening.md).

مرحله ۲۴ (بسط نسخه ۲) اضافه شد: طراح بصری ماشین حالت با تبدیل به همان IR، بلوک‌های مدیریت خطا (تلاش/جبران، تلاش دوباره با فاصله، جواب جایگزین، صف نامه‌های مرده)، بلوک‌های async با سفر در زمان شبیه‌ساز، بلوک‌های تست + سناریوی خطا/دکمه و جعبه ابزار زنده اعتبارسنجی regex/پاک‌سازی/ماسک. نسخه ماشین حالت و بلوکی در تست‌های هم‌ارزی شبیه‌ساز رفتار یکسان دارند و هر ۱۳ بلوک جدید EN/FA، نمونه آموزشی و برابری خروجی سه زبان دارند. گزارش در [PROGRESS.md](PROGRESS.md) و [docs/32-logic-engine.md](docs/32-logic-engine.md).

مرحله ۲۳ (بسط نسخه ۲) اضافه شد: SDK افزونه نسخه ۲ (بسته‌های امضاشده، ماکرو مقدار، پوسته‌ها، بسته‌های آموزشی، تأیید دسترسی)، مهاجرت golden IR/پروژه، CLI بدون رابط با خروجی بایت‌به‌بایت یکسان با GUI، واردکننده‌های BotFather/aiogram/ZIP با اسکن امنیتی و تب‌های فضای کاری چندپروژه‌ای + کتابخانه بلوک مشترک. گزارش در [PROGRESS.md](PROGRESS.md)، [docs/plugin-sdk-v2.md](docs/plugin-sdk-v2.md) و [docs/31-flexibility-cli-importers.md](docs/31-flexibility-cli-importers.md).

مرحله ۲۲ (بسط نسخه ۲) اضافه شد: داده نسخه‌دار آموزش/مأموریت/گالری EN/FA، تورهای همراه تعاملی با انتظار برای اقدام واقعی و واکنش به اقدام اشتباه، نقشه مأموریت با XP/نشان، اصلاح‌های یک‌کلیکی ماسکوت و گالری ۲۲ ربات کامل با تور همراه؛ همه آموزش‌ها در تست‌های UI EN/FA و walkthrough زمان‌دار کامل می‌شوند. گزارش در [PROGRESS.md](PROGRESS.md)، [docs/usability/stage-22-beginner.md](docs/usability/stage-22-beginner.md) و [docs/07-tutorials.md](docs/07-tutorials.md).

مرحله ۲۱ (بسط نسخه ۲) اضافه شد: ظاهر کلی‌مورفیک و ریزتعامل‌های اسکرچ‌مانند، صداهای ملایم اختیاری، بلوک‌های مغناطیسی و culling دیداری، جست‌وجو/پرش به بلوک‌های موجود، واکنش‌های ماسکوت، موجودک‌های پیشرفت و تور onboarding قابل ادامه «۱۰ دقیقه اول»، همراه با ۱۴ اسکرین‌شات EN/FA RTL، walkthrough خودکار مبتدی و بنچمارک کشیدن ۱٬۰۰۰ بلوکی. گزارش در [PROGRESS.md](PROGRESS.md)، [docs/usability/stage-21-usability.md](docs/usability/stage-21-usability.md) و [BENCHMARKS.md](BENCHMARKS.md).

مرحله ۲۰ (بسط نسخه ۲) اضافه شد: ممیزی عمیق مخزن/وابستگی/لایسنس، مدیریت باگ در BUGLOG، تاکسونومی خطای مرکزی با پیام ساده انگلیسی/فارسی، علت و اصلاح یک‌کلیکی، ژورنال ذخیره خودکار مقاوم به کرش + خروجی اتمیک + صفحه بازیابی، گزارش خطای ناشناس اختیاری و خروجی بسته باگ، فازینگ عمیق + گردش‌کار شبانه ۱۰۰ هزار ورودی + تست‌های ویژگی و تست اسکرین‌شات EN/FA RTL. گزارش در [PROGRESS.md](PROGRESS.md).

مرحله ۱۹ اضافه شد: بودجه‌های کارایی سنجیده‌شده و گیت روند در CI (تقسیم باندل فرانت‌اند، خروجی CLI و پروژه ۱٬۲۰۱ بلوکی، تست ویرایشگر ۵٬۰۰۰/۱۰٬۰۰۰ بلوکی، شروع/حافظه ربات تولیدشده، بررسی ops)، کش خروجی افزایشی محتوامحور، صف به‌روزرسانی Redis با حذف تکراری و چند worker و سرویس Redis در Docker، و انتشار اعداد در BENCHMARKS.md. گزارش کامل در [PROGRESS.md](PROGRESS.md).

مرحله ۱۸ اضافه شد: جادوگر استقرار با بسته‌های محلی/Docker/VPS/PaaS، بررسی زنده توکن/وب‌هوک فقط در حافظه و بررسی سلامت؛ ربات‌های تولیدشده با لاگ JSON ساخت‌یافته، شمارنده/گزارش خطای امن، متریک Prometheus در `/metrics`، `/health`، پنل وب `/admin` و APIهای محافظت‌شده آمار، پیام همگانی بخش‌بندی‌شده قابل ادامه و پشتیبان JSON؛ هیچ سکرتی در پروژه، خروجی، `localStorage` یا لاگ ذخیره نمی‌شود. گزارش کامل در [PROGRESS.md](PROGRESS.md).

مرحله ۱۷ اضافه شد: طراح بصری مینی‌اپ با پیش‌نمایش آفلاین محدودشده، بازی HTML5 سکه با جدول امتیاز محلی در خروجی `miniapp/index.html` هر سه زبان، سه بلوک تازه (`send_mini_app`, `event_mini_app`, `mini_app_score`) با بررسی HTTPS، پذیرش فقط `web_app_data` تلگرام و اعتبارسنجی داده/امتیاز، قالب `mini-app-game` و نمونه‌های طلایی سه‌زبانه، پشتیبانی شبیه‌ساز؛ همه‌چیز همچنان کاملاً آفلاین و بدون توکن کار می‌کند. گزارش کامل در [PROGRESS.md](PROGRESS.md).

مرحله ۱۶ اضافه شد: هم‌خلبان آفلاین دوزبانه با پیش‌نمایش و تأیید اجباری Apply و پشتیبان خودکار؛ حالت آنلاین اختیاری OpenAI-compatible با کلید فقط در گاوصندوق سیستم‌عامل؛ تاریخچه نسخه محلی (۲۰ نسخه، تفاوت Added/Removed/Changed، بازگرداندن با تأیید و پشتیبان) و نظرهای بلوک؛ تمام استودیو بدون اینترنت کار می‌کند. گزارش کامل در [PROGRESS.md](PROGRESS.md).

مرحله ۱۵ اضافه شد: گالری جامعه با قالب‌های منتخب، امتیاز ۱ تا ۵ ستاره محلی، اشتراک امن قالب (`botforge.template.v1`) و واردکردن قالب/افزونه؛ اسکنر امنیتی دوزبانه که سکرت، اسکریپت پنهان، آدرس ناشناس، بلوک خطرناک، IR بزرگ/نامعتبر و فیلد ناشناخته را قبل از انتشار متوقف می‌کند؛ نمایشگاه و چالش ماهانه؛ راهنمای حاکمیت عمومی و چرخش نگه‌دارنده (`COMMUNITY.md` و `docs/27-community-governance.md`)، فرم‌های Issue شروع خوب/ترجمه/قالب و تست‌های اثبات توقف قالب مخرب. گزارش کامل در [PROGRESS.md](PROGRESS.md).

مرحله ۱۴ روی نسخه ۱٫۰ ویندوز اضافه شد: ۱۱ بلوک جدید پک (مجموع ۱۰۱) برای هشدار وب‌هوک/امبد دیسکورد، اتوماسیون JSON و صحنه دوبعدی با حرکت، برخورد AABB و امتیاز؛ سه قالب و نمونه طلایی تازه در هر سه زبان؛ سیستم امن افزونه جامعه (`botforge.plugin.v1`) که ماکروهای اعلامی را به IR هسته معتبر گسترش می‌دهد و افزونه خراب/خطرناک را بدون خواباندن هسته رد می‌کند؛ مدیر پک در پنل حرفه‌ای؛ و مستند کامل ساخت افزونه با مثال نصب‌شدنی. گزارش کامل در [PROGRESS.md](PROGRESS.md).

## مجوز
MIT OR Apache-2.0

- [سفرهای کاربر و حالت‌های لبه‌ای](docs/19-user-journeys-edge-cases.md) · [سیستم زیبایی رابط](docs/20-ui-beauty-system.md) · [راهنمای یادگیری](docs/21-guide-and-learning.md) · [جعبه‌ابزار ایجنت](docs/22-agent-toolkit.md)
