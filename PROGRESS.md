# پیشرفت

- برنامه‌ریزی اولیه و سند مراحل ساخته شد. مرحله بعد با دستور صاحب پروژه شروع می‌شود.

- برنامه به نسخه دوم ارتقا یافت: معماری کامل‌تر، پوشش Bot API روز، بودجه کارایی، GitHub Actions برای بیلد سنگین و مراحل ۱۶ تا ۱۹.

- نسخه سوم: اسکیل‌های ایجنت و اسناد تجربه کاربر، زیبایی رابط و راهنما اضافه شد و آماده انتشار در گیت‌هاب است.

## مرحله ۰۰ — پی‌ریزی و اسکلت پروژه (تکمیل شد)

### چه ساخته شد
- ساختار monorepo: `apps/studio` (React + TypeScript + Vite و پوسته Tauri 2 در `apps/studio/src-tauri`)، کریت‌های Rust شامل `crates/core`، `crates/ir`، `crates/codegen-python`، `crates/codegen-typescript` و `crates/codegen-rust`، پکیج‌های مشترک `packages/ui` و `packages/blocks`، `examples` و `docs`.
- پوسته خالی Tauri 2 با پنجره اصلی، آیکون‌ها، قابلیت‌های پیش‌فرض (capabilities) و صفحه پایه دوزبانه انگلیسی/فارسی با تغییر جهت RTL؛ طراحی کامل پوسته عمداً به مرحله ۰۱ موکول شد.
- ورک‌اسپیس Rust با `Cargo.lock` و کریت‌های اسکلت با تست نسخه قرارداد.
- ابزار کیفیت: Prettier، ESLint (flat config)، TypeScript strict، Vitest + Testing Library، rustfmt و clippy.
- CI در `.github/workflows/ci.yml`: بررسی مستندات و اسکن پایه سکرت، فرانت‌اند (format/lint/typecheck/test/build) و Rust (fmt/clippy/test).
- بیلد ویندوز در `.github/workflows/windows-build.yml` با خروجی آرتیفکت `botforge-studio.exe`.
- قوانین کامیت و نسخه‌بندی معنایی در `CONTRIBUTING.md`، به‌روزرسانی قالب‌های Issue/PR، `DECISIONS.md`، `CHANGELOG.md`، `README.md` و `README.fa.md` با مسیر دقیق اجرا و بیلد.

### شاهد تست و گیت‌ها (محلی)
- `pnpm install --frozen-lockfile` ✅
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۳ تست اپ (رندر انگلیسی، تغییر به فارسی/RTL، تقارن locale) + ۱ تست `@botforge/ui` + ۱ تست `@botforge/blocks` = ۵ تست پاس.
- `pnpm build` ✅ — خروجی Vite در `apps/studio/dist` ساخته شد.
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅ (کریت Tauri و بیلد ویندوز به‌دلیل محدودیت سرور ۲ گیگ‌رمی محلی اجرا نمی‌شوند و در GitHub Actions اجرا می‌شوند.)
- `cargo test` برای پنج کریت هسته ✅ — ۵ تست پاس.
- اسکن سکرت محلی ✅ — چیزی یافت نشد.

### شاهد CI (commit `aac0b3f`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50604484745](https://github.com/khiyarusa/botforge-studio/actions/runs/50604484745)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50604484743](https://github.com/khiyarusa/botforge-studio/actions/runs/50604484743)؛ آرتیفکت `botforge-studio-windows-x64` شامل `botforge-studio.exe` ساخته شد.

### عمداً به مرحله بعد ماند
- دیزاین‌سیستم، صفحه خانه، حالت ساده/حرفه‌ای، تم روشن/تیره و دسترسی‌پذیری کامل → مرحله ۰۱.
- IR نسخه‌دار، اعتبارسنج و شبیه‌ساز → مرحله ۰۳؛ خروجی‌های Python/TypeScript/Rust → مراحل ۰۴ تا ۰۶.
- انتشار/نصب‌کننده NSIS و به‌روزرسانی خودکار → مرحله ۱۳.

## مرحله ۰۱ — پوسته گوگولی و سیستم طراحی (تکمیل شد)

### چه ساخته شد
- دیزاین‌سیستم در `packages/ui`: توکن‌های رنگ برای ۱۴ خانواده بلوک در تم روشن/تیره، تم کنتراست بالا، پالت رابط، فاصله/گردی/سایه/حرکت، آیکون‌های SVG اختصاصی و ابزار محاسبه کنتراست.
- فونت‌های بسته‌بندی‌شده `@fontsource` برای Inter، وزیرمتن، IBM Plex Sans Arabic، Noto Naskh Arabic و JetBrains Mono با انتخابگر فونت در حالت حرفه‌ای.
- صفحه خانه دوزبانه با پنج کارت بزرگ (پروژه جدید، از قالب آماده، ادامه بده، یاد بگیر، نمونه‌ها)، صفحه ساخت پروژه با نام پیش‌پرشده و صفحه آماده‌بودن پروژه به‌عنوان جایگزین حداقلی تا مرحله ۰۲.
- حالت ساده مرتب و بدون تنظیمات عمیق؛ پنل «حرفه‌ای» شامل تم، فونت، اندازه متن، کنتراست بالا، کاهش حرکت، اعداد فارسی و بازگشت به پیش‌فرض.
- RTL کامل فارسی با `dir` روی html/اپ/مین، ویژگی‌های منطقی CSS، تاریخ جلالی و ارقام فارسی با `Intl`.
- دسترسی‌پذیری: لینک پرش به محتوا، فوکوس قابل‌مشاهده، نقش dialog با `aria-modal`، محبوس‌کردن Tab، بستن با Escape، بازگشت فوکوس، احترام به `prefers-reduced-motion`.
- ذخیره تنظیمات و فهرست پروژه‌های اخیر در `localStorage` برای «ادامه بده»؛ فایل `.botforge` و ویرایشگر بلوک عمداً به مراحل بعد موکول شدند.

### شاهد تست و گیت‌ها (محلی)
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۲۰ تست پاس:
  - `apps/studio`: ۹ تست رابط (خانه مرتب، ساخت پروژه با دو کلیک و ادامه بعد از بازنشانی اپ، قالب/نمونه، حالت خالی ادامه و یادگیری، فارسی/RTL، پنل حرفه‌ای و فوکوس/Escape، تنظیمات و پایداری، اعداد فارسی و بازگشت به پیش‌فرض، تقارن locale و placeholder) + ۴ تست کمکی (ارقام فارسی/تاریخ جلالی، نرمال‌سازی تنظیمات، پروژه‌های اخیر).
  - `packages/ui`: ۵ تست کنتراست/توکن + ۱ تست پایه = ۶ تست پاس.
  - `packages/blocks`: ۱ تست پاس.
- `pnpm build` ✅ — بیلد Vite با فونت‌های بسته‌بندی‌شده در `apps/studio/dist`.
- اسکن سکرت محلی ✅ — چیزی یافت نشد.

### شاهد CI (commit `b2457f5`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50608044382](https://github.com/khiyarusa/botforge-studio/actions/runs/50608044382)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50608044383](https://github.com/khiyarusa/botforge-studio/actions/runs/50608044383)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- ویرایشگر بلوک، کشیدن و اتصال سوکت‌ها، ذخیره فایل `.botforge` و بازیابی → مرحله ۰۲.
- IR نسخه‌دار، اعتبارسنج، شبیه‌ساز و خطاهای انسانی → مرحله ۰۳.
- محتوای واقعی قالب‌ها/درس‌های تعاملی و خروجی‌ها → مراحل ۰۴ تا ۱۱.
- تست‌های اسکرین‌شات/بصری کامل → مرحله ۱۲ (در این مرحله کنتراست، RTL و کاهش حرکت تست شدند).

## مرحله ۰۲ — هسته ویرایشگر بلوکی (تکمیل شد)

### چه ساخته شد
- ویرایشگر Blockly 13.5.1 با رندرر Zelos، تم اختصاصی BotForge بر پایه توکن‌های مرحله ۰۱، دسته‌بندی رنگی ۷ دسته و RTL فارسی/انگلیسی.
- کاتالوگ ۲۳ بلوک هسته در `@botforge/blocks` با متادیتای تایپ‌دار و متن‌های دوزبانه در locale؛ جست‌وجوی جمله ساده با نرمال‌سازی حروف فارسی/عربی.
- سوکت‌های تایپ‌دار هفت‌گانه (text، number، boolean، user، message، list، table)، بررسی سخت‌گیرانه اتصال و نمایش دلیل ساده + راه‌حل در هشدار دوزبانه.
- نوار ابزار واگرد/از نو/بزرگ‌نمایی/کوچک‌نمایی/جای‌دادن؛ ابزارهای حرفه‌ای پشت گزینه «نمایش ابزارهای حرفه‌ای»: تکرار/کپی، گروه‌بندی و جمع‌کردن، بازکردن، مرتب‌کردن و مینی‌مپ.
- ذخیره خودکار در `localStorage` با دیبانس ۳۲۰ میلی‌ثانیه و نوشتن فوری در `beforeunload`/`pagehide`/مخفی‌شدن صفحه؛ بازیابی کامل هنگام بازکردن پروژه.
- فایل نسخه‌دار `.botforge` (نسخه ۱) با اعتبارسنجی پوشش، کدهای خطای پایدار، قلاب مهاجرت، ذخیره/دانلود و بازکردن/ورود فایل با پیام‌های ساده.
- استاب‌های تست jsdom برای canvas و SVG تا Blockly واقعی در تست‌ها اجرا شود؛ کد محصول تغییر نکرد.

### شاهد تست و گیت‌ها (محلی)
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۴۷ تست پاس:
  - `@botforge/ui`: ۶ تست (کنتراست/توکن‌ها)
  - `@botforge/blocks`: ۴ تست (کاتالوگ، سوکت‌ها، جست‌وجو)
  - `apps/studio`: ۳۷ تست شامل رابط اپ (۹)، ویرایشگر و بازیابی/ایمپورت/خطای اتصال/RTL (۶)، عملیات ورک‌اسپیس (۳)، تعریف بلوک‌ها و تم (۵)، فایل پروژه (۴)، بررسی اتصال (۴)، کارایی (۲)، کمکی فرمت/تنظیمات/پروژه (۴).
- `pnpm build` ✅ — بیلد Vite در `apps/studio/dist` (هشدار اندازه چانک Blockly > 500KB ثبت شد).
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` برای پنج کریت هسته ✅
- اسکن سکرت محلی ✅ — چیزی یافت نشد.

### شاهد بنچمارک (محلی، ۲ هسته/۲GB)
- ۵٬۰۰۰ بلوک headless: بارگذاری ۴۳۳ تا ۱٬۱۰۲ms، ذخیره ۲۰٫۶ تا ۶۰٫۴ms، رفت‌وبرگشت `.botforge` ۱۲٫۹ تا ۱۶٫۰ms.
- ۲۰٬۰۰۰ بررسی سوکت تایپ‌دار با ۴٬۰۰۰ بلوک: ۶۰٫۹ تا ۷۷٫۸ms.
- جزئیات و محدوده‌ها در `BENCHMARKS.md`؛ آستانه‌های CI با حاشیه امن در تست کارایی هستند.

### شاهد CI (commit `e997e92`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50619110630](https://github.com/khiyarusa/botforge-studio/actions/runs/50619110630)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50619110612](https://github.com/khiyarusa/botforge-studio/actions/runs/50619110612)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- IR نسخه‌دار JSON، اعتبارسنج، مهاجرت، شبیه‌ساز چت و سناریوهای تست → مرحله ۰۳ (فایل `.botforge` نسخه ۱ فعلاً workspace بلوکی را نگه می‌دارد و مرحله ۰۳ IR را به پوشش اضافه/مهاجرت می‌کند).
- پک کامل تلگرام و بلوک‌های پیشرفته → مرحله ۰۷ به بعد؛ محتوای واقعی قالب‌ها/آموزش‌ها → مرحله ۱۱.
- دیالوگ بومی فایل در Tauri و نصب‌کننده → مرحله ۱۳؛ مجازی‌سازی کامل بوم/بنچمارک ۶۰fps و بهینه‌سازی باندل → مراحل ۱۲ و ۱۹.
- تست‌های اسکرین‌شات و بصری CI → مرحله ۱۲.
- خروجی TypeScript و Rust → مراحل ۰۵ و ۰۶.

## مرحله ۰۳ — IR نسخه‌دار، اعتبارسنج و شبیه‌ساز (تکمیل شد)

### چه ساخته شد
- IR نسخه ۱ در `crates/ir` (مدل، طرح‌واره ۲۵ بلوک، اعتبارسنج کامل، مهاجرت v0→v1) و نمای `validate_project_json` در `crates/core` + فرمان Tauri `validate_ir`.
- تبدیل `blocklyStateToIr` در TS از وضعیت سریالایز Blockly با شناسه‌های پایدار و شناسه جایگزین قطعی برای بلوک‌های قدیمی بدون شناسه.
- اعتبارسنج TS هم‌قاعده با Rust و تست‌شده با fixtureهای مشترک `fixtures/ir/` (پروژه معتبر، سوکت اشتباه، ورودی کم، v0 قدیمی و فهرست انواع بلوک).
- تشخیص ساختاریافته با کد، شدت، بلوک، ورودی/فیلد، مورد انتظار و یافته؛ متن‌های انگلیسی/فارسی «چه شد/کجا/راه‌حل» در locale؛ پنل بررسی پروژه با وضعیت زنده و کلیک روی خطا برای انتخاب، وسط‌چین‌کردن و برجسته‌سازی بلوک.
- فایل `.botforge` نسخه ۲ شامل `ir`، `tests.scenarios` و `editor.workspace`؛ مهاجرت خودکار v1→v2 با پشتیبان در `botforge.migration-backup.v1.<id>`، بنر اطلاع مهاجرت و دکمه بازگرداندن پشتیبان؛ تست با fixture واقعی `fixtures/project/v1-editor-only.botforge`.
- شبیه‌ساز چت بدون توکن با کاربر فرضی، گزینه گروه/مدیر، دکمه‌های `event_button`/`send_buttons`، پاسخ به پیام، متغیرهای زنده، جدول‌ها، مقایسه/شرط/لیست، اجرای قدم‌به‌قدم با روشن‌شدن بلوک فعال و محافظ ۲۰۰۰ قدم.
- تست سناریویی داخل اپ: افزودن/ویرایش/حذف سناریو و قدم‌ها، اجرا با IR جاری، مقایسه پاسخ ربات بدون حساسیت به حروف بزرگ/کوچکی و نمایش پاسخ واقعی؛ ذخیره سناریوها در فایل پروژه.
- پنل کناری کنار بوم (بررسی پروژه، شبیه‌ساز، سناریوها) با چیدمان واکنش‌گرا و RTL.

### شاهد تست و گیت‌ها (محلی)
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۸۰ تست TS پاس:
  - `apps/studio`: ۷۰ تست شامل IR/مهاجرت/اعتبارسنجی/تشخیص‌ها (۱۴)، موتور شبیه‌ساز و سناریو (۱۳)، ویرایشگر و پنل‌ها/ایمپورت/مهاجرت/خطا (۱۰)، اپ (۹)، کارایی (۳)، عملیات ورک‌اسپیس (۳)، تعریف بلوک/تم (۵)، فرمت/تنظیمات/پروژه (۹)، بررسی اتصال (۴).
  - `@botforge/ui`: ۶ تست؛ `@botforge/blocks`: ۴ تست.
- `pnpm build` ✅ — بیلد Vite موفق.
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir --all-targets -- -D warnings` ✅ (کریت‌های Tauri و بیلد ویندوز در CI)
- `cargo test -p botforge-core -p botforge-ir` ✅ — ۱۶ تست Rust پاس (۳ core + ۱۳ ir/ fixture)؛ مجموع تست‌های Rust ورک‌اسپیس ۱۹.
- اسکن سکرت محلی ✅ — چیزی یافت نشد.

### شاهد بنچمارک (محلی)
- تبدیل IR و اعتبارسنجی ۵٬۰۰۰ بلوک: نمونه ۱۲٫۲ms تبدیل + ۵۱٫۵ms اعتبارسنجی (۵٬۰۰۰ تشخیص)؛ ثبت در `BENCHMARKS.md`.
- بنچمارک‌های مرحله ۰۲ همچنان پاس‌اند.

### شاهد CI (commit `5248bcd`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50624476743](https://github.com/khiyarusa/botforge-studio/actions/runs/50624476743)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50624476748](https://github.com/khiyarusa/botforge-studio/actions/runs/50624476748)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- خروجی Python/TypeScript/Rust و دروازه خروجی که IR معتبر را الزام می‌کند → مراحل ۰۴ تا ۰۶ (در این مرحله اعتبارسنج/فرمان Rust آماده است و مرحله ۰۴ آن را قبل از خروجی صدا می‌زند).
- پک کامل تلگرام و بلوک‌های پیشرفته/دکمه‌های واقعی → مرحله ۰۷ به بعد.
- محتوای قالب‌ها و آموزش‌های تعاملی → مرحله ۱۱؛ پیش‌نمایش کامل مهاجرت/تاریخچه نسخه‌ها → مراحل ۱۲/۱۵.
- دیالوگ بومی فایل Tauri و نصب‌کننده → مرحله ۱۳.

## مرحله ۰۴ — خروجی Python (تکمیل شد)

### چه ساخته شد
- کرات `crates/codegen-python`: تولید قطعی فایل‌های Python/aiogram 3 از IR معتبر با `validate_project` قبل از تولید (پروژه خراب هرگز خروجی نمی‌گیرد)، گزینه‌های تک‌فایلی/چندفایلی، ساختار `package`/`flat`، پولینگ/وب‌هوک، Docker، زبان README (`en`/`fa`/`both`) و زبان کامنت (`en`/`fa`).
- منطق خالص `Logic` + پروتکل `Transport` جدا از آداپتور aiogram؛ همان منطق در تک‌فایلی و چندفایلی؛ آداپتور aiogram 3.34.0 با پولینگ یا وب‌هوک aiohttp، تلاش دوباره `TelegramRetryAfter`، فاصله ارسال قابل‌تنظیم، لاگ خطا بدون سکرت و بارگذاری `.env` با کتابخانه استاندارد.
- خروجی شامل `tests/test_bot.py` با `FakeTelegramTransport` و `unittest` (بدون توکن/اینترنت/aiogram)، `.env.example` فقط با جای‌نگهدار، `run.sh`/`run.bat`، README دوزبانه، `Dockerfile`/`.dockerignore` (نادیده‌گرفتن `.env`).
- نمای `crates/core` و فرمان‌های Tauri `generate_python_export` و `write_export_files` با رد پوشه غیرخالی/مسیر ناامن (`.env` یا فایل موجود بازنویسی نمی‌شود)؛ CLI `botforge-python-export` برای بازتولید نمونه‌ها.
- دیالوگ خروجی در ویرایشگر با انتخاب زبان (فعلاً Python)، ساختار، اتصال، Docker، زبان README/کامنت، دکمه پیش‌نمایش با اعتبارسنجی اولیه، درخت فایل و پیش‌نمایش محتوا، مقصد پیش‌فرض پوشه Downloads در Tauri و پیام‌های خطای ساده دوزبانه؛ در مرورگر توسعه پیام فقط-دسکتاپ.
- نمونه‌های طلایی `examples/python/welcome-single` و `examples/python/welcome-multi` با تست هم‌گامی Rust و جاب `python-export` در CI (تست‌های unittest، `compileall`، نصب aiogram و بررسی ساخت آداپتور/وب‌هوک).

### شاهد تست و گیت‌ها (محلی)
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۸۵ تست TS پاس:
  - `apps/studio`: ۷۵ تست شامل رابط اپ (۹)، ویرایشگر و پنل‌ها/ایمپورت/مهاجرت/خطا/خروجی (۱۲)، API خروجی (۳)، کارایی (۳)، موتور شبیه‌ساز/سناریو (۱۳)، IR (۱۴)، عملیات ورک‌اسپیس (۳)، تعریف بلوک/تم (۵)، فرمت/تنظیمات/پروژه (۹)، بررسی اتصال (۴).
  - `@botforge/ui`: ۶ تست؛ `@botforge/blocks`: ۴ تست.
- `pnpm build` ✅ — بیلد Vite موفق.
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` برای کریت‌های هسته ✅ — ۲۷ تست Rust پاس (۵ core، ۱۳ ir/fixture، ۷ تولیدکننده Python شامل تست‌های تولید و اجرای واقعی Python، ۱ TS stub، ۱ Rust stub).
- `python3 -m unittest discover` روی هر دو نمونه طلایی ✅ (۲ تست در هر کدام)؛ `py_compile` همه فایل‌های تولیدی ✅؛ ساخت آداپتور aiogram 3.34.0 و اتصال وب‌هوک در venv موقت ✅.
- `cargo run ... botforge-python-export` نمونه‌ها را تولید و تست هم‌گامی Rust تأیید کرد ✅.
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فایل‌های تولیدی هم در تست‌ها اسکن می‌شوند و فقط `.env.example` با جای‌نگهدار وجود دارد.

### شاهد CI (commit `46bb916`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50629444826](https://github.com/khiyarusa/botforge-studio/actions/runs/50629444826)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
  - Generated Python export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50629444767](https://github.com/khiyarusa/botforge-studio/actions/runs/50629444767)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- تولیدکننده‌های TypeScript (grammY) و Rust (teloxide) و تست‌های رفتاری مشترک سه زبان → مراحل ۰۵ و ۰۶ (در UI فعلاً فقط Python فعال است و راهنمای مراحل بعد نشان داده می‌شود).
- پک کامل تلگرام/دکمه‌های واقعی و میان‌افزارهای پیشرفته → مرحله ۰۷ به بعد.
- انتخابگر بومی پوشه (native folder dialog)، نصب‌کننده و انتشار → مرحله ۱۳؛ تست ساخت واقعی ایمیج Docker و استقرار → مرحله ۱۸.
- قالب‌بندی/لینت اجباری کد تولیدشده با ابزارهای زبان و مقایسه رفتاری سه‌زبانه → مراحل ۰۵/۰۶/۱۲.
