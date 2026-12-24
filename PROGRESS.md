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

## مرحله ۰۵ — خروجی TypeScript (تکمیل شد)

### چه ساخته شد
- کرات مشترک `crates/export-common`: نوع‌های `ExportOptions`، `ExportFile`، `ExportResponse` و `ExportError` به‌علاوه پل JSON مشترک `generate_response` که اول IR را مهاجرت و اعتبارسنجی می‌کند، سپس گزینه‌ها را می‌خواند و فقط در صورت معتبربودن پروژه تولید را اجرا می‌کند. `codegen-python` هم دوباره همین نوع‌ها را export می‌کند تا دو تولیدکننده یک قرارداد داشته باشند.
- کرات `crates/codegen-typescript` با grammY `1.48.0` و TypeScript `5.7.2` (ESM/NodeNext، `strict` و `noUncheckedIndexedAccess`) با همان گزینه‌های Python: تک‌فایلی/چندفایلی، ساختار `package`/`flat`، پولینگ/وب‌هوک، Docker، README (`en`/`fa`/`both`) و کامنت (`en`/`fa`).
- منطق `Logic` و قرارداد `Transport` مستقل از آداپتور grammY؛ آداپتور با `Bot.start()` در پولینگ و `webhookCallback(bot, "http", ...)` روی `node:http` در وب‌هوک، تلاش دوباره روی `retry_after`، فاصله ارسال قابل‌تنظیم، لاگ خطای بدون سکرت و بارگذاری `.env` با `node:fs`. خروجی‌ها فقط نوع‌های استفاده‌شده را import می‌کنند (بدون import بی‌استفاده).
- خروجی TypeScript شامل `tests/bot.test.ts` با `node:test` و `FakeTelegramTransport`، `.env.example` فقط با جای‌نگهدار، `.gitignore`، `run.sh`/`run.bat`، `tsconfig.json` سخت‌گیرانه، README دوزبانه و در صورت انتخاب `Dockerfile`/`.dockerignore`.
- نمای `crates/core` و فرمان Tauri `generate_typescript_export`؛ CLI `botforge-typescript-export` برای بازتولید نمونه‌ها.
- دیالوگ خروجی: انتخاب زبان Python/TypeScript فعال شد و Rust با برچسب «به‌زودی» غیرفعال است؛ همان گزینه‌ها، پیش‌نمایش درخت/محتوا و ذخیره امن در پوشه تازه/خالی برای هر دو زبان.
- جدول شفاف **سازگاری بلوک‌ها** داخل دیالوگ خروجی از `packages/blocks` و `export/compatibility.ts`: هر ۲۵ بلوک برای Python و TypeScript پشتیبانی می‌شود و نبود Rust تا مرحله ۰۶ صریحاً با «—» و برچسب دوزبانه نمایش داده می‌شود. تست Rust هر دو تولیدکننده همه انواع کاتالوگ را پوشش می‌دهد تا افزودن بلوک بعدی بی‌صدا حذف نشود.
- هم‌ارزی رفتاری مشترک: fixture `fixtures/behavior/greeting-scenario.json`، اجراکننده Python `scripts/behavior/run_python_scenario.py` و بررسی‌کننده `scripts/behavior/check_python_ts_parity.mjs` که پاسخ‌ها، دکمه‌ها، متغیرها و جدول‌های هر دو خروجی را مقایسه می‌کند.
- نمونه‌های طلایی `examples/typescript/welcome-single` و `examples/typescript/welcome-multi` با تست هم‌گامی Rust (`committed_examples_match_generator`).
- جاب جدید CI با نام `typescript-export` شامل `npm run typecheck` و `npm test` هر دو نمونه TypeScript، بررسی ساخت آداپتور grammY و اجرای سناریوی مشترک Python/TypeScript.

### شاهد پذیرش
- [x] سناریوی مشترک Python و TypeScript نتیجه یکسان داد: `Shared behavior scenario matches between Python and TypeScript (2 steps).`
- [x] typecheck و تست خروجی TypeScript محلی و در جاب CI `typescript-export` سبز است (دو نمونه، هر کدام ۲ تست).
- [x] هیچ قابلیتی بی‌صدا حذف نشد: همه ۲۵ نوع بلوک در هر دو تولیدکننده پشتیبانی و تست شده‌اند و جدول سازگاری داخل اپ کمبودها را شفاف نشان می‌دهد.
- [x] تست‌ها اضافه/به‌روز شدند: تست‌های تولیدکننده TypeScript (تولید تک/چندفایلی، وب‌هوک/Docker/README/کامنت، رد IR خراب، هم‌گامی نمونه‌ها)، تست سازگاری بلوک‌ها، تست API خروجی برای فرمان TS و تست UI برای انتخاب زبان و جدول سازگاری.
- [x] مستندات، README/README.fa، DECISIONS، CHANGELOG و BENCHMARKS به‌روز شدند.
- [x] گزارش پایان مرحله ثبت شد.

### شاهد تست و گیت‌ها (محلی)
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۸۷ تست TS پاس:
  - `apps/studio`: ۷۷ تست شامل ویرایشگر و خروجی/سازگاری (۱۳)، اپ (۹)، کارایی (۳)، موتور شبیه‌ساز/سناریو (۱۳)، IR (۱۴)، API خروجی (۳)، سازگاری بلوک‌ها (۱)، عملیات ورک‌اسپیس (۳)، تعریف بلوک/تم (۵)، فرمت/تنظیمات/پروژه (۹)، بررسی اتصال (۴).
  - `@botforge/ui`: ۶ تست؛ `@botforge/blocks`: ۴ تست.
- `pnpm build` ✅ — بیلد Vite موفق.
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` برای کریت‌های هسته ✅ — ۳۳ تست Rust پاس (۵ core، ۱۳ ir/fixture، ۷ Python، ۷ TypeScript (۲ واحد + ۵ تولیدکننده)، ۱ Rust stub).
- نمونه‌های Python ✅ (۲ تست در هر کدام)، `py_compile` ✅، آداپتور aiogram در venv موقت ✅.
- نمونه‌های TypeScript ✅ (typecheck و ۲ تست در هر کدام)، ساخت آداپتور grammY ✅.
- `node scripts/behavior/check_python_ts_parity.mjs ...` ✅.
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ خروجی‌ها فقط `.env.example` با جای‌نگهدار دارند.

### شاهد بنچمارک (محلی)
- تولید خروجی `multi_file/package` با Docker و README دوزبانه از `fixtures/ir/valid-welcome.json`: TypeScript به‌طور میانگین ۱۴٫۵ms (کمینه ۹٫۰ms، ۱۵ فایل، ۱۱٬۲۹۲ بایت) و Python میانگین ۱۸٫۶ms (کمینه ۷٫۳ms، ۱۵ فایل، ۹٬۸۵۹ بایت) در ۱۰ اجرا؛ ثبت در `BENCHMARKS.md`.
- بیلد فرانت‌اند Vite: JS ۱٬۱۲۳٫۰۹ کیلوبایت / gzip ۳۰۷٫۷۱ کیلوبایت؛ CSS ۵۵٫۶۰ کیلوبایت / gzip ۱۴٫۵۱ کیلوبایت.

### شاهد CI (commit `e35e5c4`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50636078217](https://github.com/khiyarusa/botforge-studio/actions/runs/50636078217)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
  - Generated Python export checks ✅
  - Generated TypeScript export checks (typecheck, tests, grammY adapter, shared Python/TypeScript scenario) ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50636078268](https://github.com/khiyarusa/botforge-studio/actions/runs/50636078268)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- تولیدکننده Rust (teloxide) و سناریوی رفتاری مشترک سه‌زبانه + بنچمارک سه‌زبانه → مرحله ۰۶ (در UI Rust با برچسب «به‌زودی» و ستون «—» در جدول سازگاری آماده است).
- پک کامل تلگرام، دکمه‌های واقعی و میان‌افزارهای پیشرفته → مرحله ۰۷ به بعد.
- قالب‌بندی/لینت اجباری کد تولیدشده با ابزارهای بیرونی، انتخابگر بومی پوشه و استقرار Docker واقعی → مراحل ۱۲/۱۳/۱۸.

---

## خلاصه نقطه عطف — پایان مرحله ۰۵ (مراحل ۰۰ تا ۰۵)

- **پایه محصول:** مونوریپو Tauri 2 + React/TypeScript/Vite + کریت‌های Rust و بسته‌های مشترک UI/بلوک؛ CI کامل (مستندات/سکرت، فرانت‌اند، Rust، خروجی‌های Python و TypeScript) و بیلد ویندوز با آرتیفکت.
- **تجربه کاربر:** صفحه خانه گوگولی دوزبانه انگلیسی/فارسی با RTL کامل، سیستم طراحی، تم روشن/تیره، حالت ساده و عمق پشت Advanced، دسترسی‌پذیری.
- **ویرایشگر:** Blockly 13.5.1 با سوکت‌های تایپ‌دار، ۲۵ بلوک هسته‌ای، جست‌وجو، ابزارهای قدرتمند، ذخیره خودکار و `.botforge`.
- **هسته معنایی:** IR نسخه ۱ با اعتبارسنج و طرح‌واره مشترک Rust/TS، مهاجرت‌ها، تشخیص‌های ساده دوزبانه، شبیه‌ساز چت بدون توکن و سناریوهای تست ذخیره‌شده در پروژه.
- **خروجی‌ها:** Python/aiogram 3.34.0 و TypeScript/grammY 1.48.0 از یک IR و یک مجموعه گزینه، با تست‌های رفتاری بدون توکن، README/کامنت دوزبانه، Docker اختیاری، نمونه‌های طلایی هم‌گام با تولیدکننده و سناریوی رفتاری مشترک با نتیجه یکسان.
- **کیفیت:** ۸۷ تست TS، ۳۳ تست Rust، تست‌های واقعی Python و TypeScript تولیدشده و بررسی هم‌ارزی رفتاری؛ همه در CI سبز (به‌روزرسانی لینک‌ها پس از push همین مرحله).
- **گام بعدی:** مرحله ۰۶ خروجی Rust/teloxide و هم‌ارزی سه‌زبانه؛ سپس مرحله ۰۷ پک تلگرام تا ۱۰ هوش مصنوعی/API در نقطه عطف بعدی.

## مرحله ۰۶ — خروجی Rust (تکمیل شد)

### چه ساخته شد
- کرات `crates/codegen-rust` با نوع‌های مشترک `crates/export-common`: تولید قطعی پروژه Cargo مستقل از IR معتبر (اعتبارسنجی با `validate_project` قبل از هر تولید) با همان گزینه‌های Python/TS: تک‌فایلی/چندفایلی، ساختار `package`/`flat`، پولینگ/وب‌هوک، Docker، README (`en`/`fa`/`both`) و کامنت (`en`/`fa`).
- خروجی Rust با **teloxide 0.17.0 + Tokio**: در `single_file` همه منطق ربات در `src/lib.rs` و نقطه ورود Cargo/آداپتور در `src/main.rs` است؛ `package` ماژول‌های `src/<package>/{mod,runtime,logic}.rs` و `flat` ماژول‌های `src/{runtime,logic}.rs` را می‌سازد؛ تست‌ها در `tests/bot.rs` با `FakeTelegramTransport` و `#[tokio::test]`.
- منطق خوانای `Logic` و قرارداد `Transport` جدا از آداپتور، بدون انبوه ماکرو؛ هر بلوک متد مستقیم `value_*`/`run_*` می‌گیرد. خطاهای تایپ‌دار `BotError { Config, Telegram(RequestError), Webhook }` و `BotResult<T>`؛ آداپتور `Dispatcher`/`dptree` برای پیام و دکمه، `retry_after` با سقف ۳۰ ثانیه و حداکثر ۳ تلاش، فاصله ارسال قابل‌تنظیم، بارگذاری `.env` با کتابخانه استاندارد، لاگ `env_logger` و محافظت از سکرت‌ها. پولینگ با `polling_default` و وب‌هوک با `webhooks::axum` و پشتیبانی از `WEBHOOK_SECRET`/`PORT`.
- وابستگی‌های قفل‌شده: `teloxide 0.17.0` با `default-features = false` و `rustls` (وب‌هوک: `webhooks-axum` + `url`)، `tokio`, `async-trait`, `thiserror`, `log`, `env_logger`.
- README ساده دوزبانه با راهنمای قدم‌به‌قدم نصب Rust و اجرا در ویندوز (`rustup-init.exe`، PowerShell/CMD و `run.bat`)، اسکریپت‌های `run.sh`/`run.bat`، `.env.example` فقط با جای‌نگهدار، `.gitignore`، `Dockerfile`/`.dockerignore` اختیاری.
- فرمان Tauri `generate_rust_export` در `crates/core` و `apps/studio/src-tauri`؛ انتخاب زبان Rust (teloxide) در دیالوگ خروجی فعال شد و جدول سازگاری بلوک‌ها هر ۲۵ بلوک را برای هر سه زبان پشتیبانی می‌کند (بدون ستون «—»).
- نمونه‌های طلایی `examples/rust/welcome-single` و `examples/rust/welcome-multi` با تست هم‌گامی Rust.
- هم‌ارزی رفتاری سه‌زبانه: اجراکننده مستقل TypeScript (`scripts/behavior/run_ts_scenario.mjs`)، کریت مستقل `scripts/behavior/rust_runner` با path dependency به نمونه Rust و اسکریپت `scripts/behavior/check_three_lang_parity.mjs` که پاسخ‌ها، دکمه‌ها، متغیرها و جدول‌های هر سه خروجی را روی یک سناریوی مشترک مقایسه می‌کند.
- جاب جدید CI با نام `rust-export`: clippy و تست هر دو نمونه Rust (بدون توکن/شبکه)، بیلد نمونه TypeScript، بیلد Rust parity runner و اجرای سناریوی مشترک سه‌زبانه. قالب `docs/templates/ci.yml` هم‌گام شد.

### شاهد پذیرش
- [x] همان پروژه نمونه در هر سه زبان تست مشترک را پاس کرد: `Shared behavior scenario matches across Python, TypeScript and Rust (2 steps).`
- [x] بنچمارک‌ها (اندازه، سرعت شروع، مصرف حافظه) اندازه‌گیری و در `BENCHMARKS.md` منتشر شدند.
- [x] خروجی Rust بدون دست‌کاری کامپایل و اجرا شد: `cargo clippy --all-targets -- -D warnings` و `cargo test` روی هر دو نمونه موفق؛ بیلد release نمونه تک‌فایلی ساخته شد و اجرای باینری بدون `.env` خطای تایپ‌دار `configuration error: Missing TELEGRAM_BOT_TOKEN...` با کد خروج ۱ داد (بدون panic و بدون سکرت).
- [x] تست‌ها اضافه/به‌روز شدند: تست‌های تولیدکننده Rust (تک/چندفایلی package و flat، وب‌هوک/Docker/README/کامنت، رد IR خراب، هم‌گامی نمونه‌ها)، تست‌های Rust خروجی، تست‌های API/UI برای زبان Rust و جدول سازگاری سه‌زبانه.
- [x] مستندات، README/README.fa، DECISIONS، CHANGELOG، BENCHMARKS و examples/README به‌روز شدند.
- [x] گزارش پایان مرحله ثبت شد.

### شاهد تست و گیت‌ها (محلی)
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۸۷ تست TS پاس (۷۷ `apps/studio` شامل API خروجی Rust و جدول سازگاری سه‌زبانه، ۶ `@botforge/ui`، ۴ `@botforge/blocks`).
- `pnpm build` ✅ — بیلد Vite موفق.
- `cargo fmt --all -- --check` ✅ و `cargo fmt --manifest-path scripts/behavior/rust_runner/Cargo.toml -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` برای کریت‌های هسته ✅ — ۳۹ تست Rust پاس (۵ core، ۱۳ ir/fixture، ۷ Python، ۷ TypeScript، ۷ Rust).
- نمونه‌های Python ✅ (۲ تست هر کدام + `compileall`).
- نمونه‌های TypeScript ✅ (`typecheck` و ۲ تست هر کدام).
- نمونه‌های Rust ✅ (`clippy -D warnings` و ۲ تست هر کدام).
- `node scripts/behavior/check_three_lang_parity.mjs ...` ✅ و `check_python_ts_parity.mjs` ✅.
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ همه `.env.example`ها فقط جای‌نگهدار دارند.

### شاهد بنچمارک (محلی)
- اندازه خروجی (تک‌فایلی، بدون Docker): Python ۹ فایل / ۹٬۴۳۱ بایت؛ TypeScript ۱۰ فایل / ۱۰٬۶۲۰ بایت با `dist/bot.js` ۶٬۲۲۶ بایت؛ Rust ۱۰ فایل / ۱۴٬۲۵۱ بایت با `src/lib.rs` ۳٬۱۶۹ بایت و باینری release ۱۰٬۳۳۱٬۸۴۸ بایت (~۹٫۸۵ مگابایت).
- سناریوی مشترک (میانه ۱۰ اجرا پس از warmup): Python ۱۰۵٫۳ms / RSS ۲۰٬۷۶۸KB؛ TypeScript ۱۶۳٫۴ms / RSS ۷۱٬۰۱۲KB؛ Rust ۳٫۴ms / RSS ۲٬۹۲۶KB؛ روش و جزئیات در `BENCHMARKS.md`.

### شاهد CI (commit `f5146c7`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50643883252](https://github.com/khiyarusa/botforge-studio/actions/runs/50643883252)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
  - Generated Python export checks ✅
  - Generated TypeScript export checks ✅
  - Generated Rust export checks (clippy/tests both examples + three-language shared scenario) ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50643883167](https://github.com/khiyarusa/botforge-studio/actions/runs/50643883167)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- پک کامل تلگرام و بلوک‌های پیشرفته/دکمه‌های واقعی، رسانه و گروه → مرحله ۰۷ به بعد.
- طراح بصری دیتابیس، بازی/اقتصاد/فروشگاه، هوش مصنوعی/API/اتوماسیون → مراحل ۰۸ تا ۱۰.
- آموزش تعاملی/قالب‌ها و بازارچه، سخت‌گیری کیفیت/شکار باگ، انتشار ویندوز/نصب‌کننده → مراحل ۱۱ تا ۱۵.
- استقرار واقعی Docker/وب‌هوک، مشاهده‌پذیری و کارایی افراطی → مراحل ۱۴/۱۸/۱۹.

## مرحله ۰۷ — پک غول تلگرام (تکمیل شد)

### چه ساخته شد
- **۲۴ بلوک جدید (مجموع ۴۹ بلوک)** هم‌زمان در `crates/ir`، `packages/blocks` و `fixtures/ir/block-types.json`:
  - رویدادها: `event_photo`, `event_file`, `event_join`, `event_reaction`, `event_poll`, `event_schedule`.
  - پیام‌ها و محتوا: `send_media`, `send_reply_keyboard`, `edit_message`, `delete_message`, `pin_message`, `send_channel_post`, `queue_post`, `approve_post`, `schedule_post`, `content_stats`, `subscribe_user`, `broadcast_message`.
  - گروه و مدیریت: `warn_user`, `mute_user`, `ban_user`, `set_role`.
  - کمکی‌ها: `text_contains`, `user_id`.
- **قرارداد ترابری گسترده در هر سه خروجی:** `Transport` علاوه بر `send_message` عملیات `send_media`, `send_keyboard`, `edit_message`, `delete_message`, `pin_message`, `send_to_channel`, `warn_user`, `mute_user`, `ban_user`, `set_role` را دارد. آداپتورهای واقعی aiogram 3.34.0 (هندلر پیام ترکیبی برای متن/عکس/فایل/عضویت، callback، reaction، poll_answer و زمان‌بند)، grammY 1.48.0 (`bot.on("message")` ترکیبی، `callback_query:data`، `message_reaction`، `poll_answer` و زمان‌بند) و teloxide 0.17.0 (`Dispatcher` با فیلترهای message/callback/reaction/poll و زمان‌بند Tokio) همه عملیات را پیاده می‌کنند. `event_schedule` با `BOTFORGE_ADMIN_CHAT_ID` عددی در `.env` در پس‌زمینه اجرا می‌شود و triggerهای مشترک `[photo]`, `[file]`, `[join]`, `[reaction] <emoji>`, `[poll]`, `[schedule:<every>]` بین Logic، شبیه‌ساز و آداپتورها یکسان‌اند.
- **بلوک‌های خطرناک:** `ban_user`, `broadcast_message`, `set_role` با پرچم `dangerous` در کاتالوگ؛ دیالوگ تأیید ساده هنگام افزودن (با لغو = حذف بلوک و تأیید = نگه‌داشتن)، بنر «نیاز به احتیاط» برای پروژه‌های دارای بلوک خطرناک و توضیح خطرناک در locale دوزبانه. هنگام بازکردن پروژه/قالب موجود دیالوگ اضافه مزاحم نمی‌شود.
- **هفت قالب آماده فقط با بلوک** در `fixtures/templates/`: welcome، shop (فروشگاه)، support (پشتیبانی)، group (نگهبان گروه با خوش‌آمد، حذف لینک و بن ادمین‌محور)، channel (برنامه‌ریز کانال با صف/تأیید/زمان‌بندی/آمار)، appointment (رزرو نوبت) و contest (مسابقه با ثبت مشترک و اعلام همگانی). `templates.ts` آن‌ها را به workspace قابل بارگذاری Blockly تبدیل می‌کند و ساخت پروژه از قالب واقعاً همان بلوک‌ها را در ویرایشگر می‌آورد.
- **شبیه‌ساز:** پشتیبانی از همه رویدادها و بلوک‌های جدید شامل صف/تأیید/زمان‌بندی، ذخیره مشترک و پیام همگانی، اخطار/سکوت/بن/نقش، رسانه/کیبورد، متن شامل و شناسه کاربر؛ حذف جدول هم در `SimulationStep` و پنل شبیه‌ساز پشتیبانی می‌شود.
- **مستندات بلوک:** `docs/03-block-catalog.md` برای هر ۴۹ بلوک نام فارسی/انگلیسی، دسته، توضیح فیلدها و یک مثال واقعی دارد و بخش بلوک‌های خطرناک و نمونه ترکیب واقعی ضمیمه شد؛ تست `docs.test.ts` وجود همه انواع کاتالوگ در مستند را تضمین می‌کند.
- **اعتبارسنجی/تولید:** `supports_block` در هر سه تولیدکننده همه ۴۹ نوع را می‌پذیرد و بلوک ناشناخته را به‌جای حذف بی‌صدا رد می‌کند؛ تست `crates/core` همه قالب‌ها را اعتبارسنجی و در هر سه زبان تولید می‌کند. همه ۷ قالب به‌صورت محلی در Python (تست‌ها + آداپتور aiogram)، TypeScript (`tsc --noEmit` + تست‌ها) و Rust (`cargo clippy -D warnings` + تست‌ها) بدون خطا کامپایل/اجرا شدند.
- **README/README.fa/DECISIONS/CHANGELOG/examples/README** به‌روز شدند.

### شاهد پذیرش
- [x] هر قالب آماده بدون کد و فقط با بلوک ساخته شد: هر ۷ قالب IR معتبر با صفر تشخیص‌اند، رفت‌وبرگشت IR↔Blockly حفظ می‌شود، در تست `crates/core` در هر سه زبان تولید می‌شوند و همه در تست‌های TS/Python/Rust کامپایل و تست‌هایشان پاس شد.
- [x] بلوک‌های خطرناک تأیید و هشدار ساده دارند: تست UI افزودن `ban_user` (لغو/تأیید) و بنر هشدار، تست قالب contest بدون دیالوگ مزاحم و تست کاتالوگ برای `dangerous`؛ locale دوزبانه.
- [x] مستند هر بلوک مثال واقعی دارد: جدول ۴۹ بلوکی `docs/03-block-catalog.md` با مثال و تست `docs.test.ts`.
- [x] تست‌ها اضافه/به‌روز شدند: `templates.test.ts` (۴ تست)، `docs.test.ts`، تست شبیه‌ساز مرحله ۰۷، دو تست UI (خطرناک و قالب contest)، تست `crates/core` برای همه قالب‌ها و سه زبان، تست `supports_every_catalog_block_type` در Python و به‌روزرسانی تست جست‌وجو/جدول سازگاری.
- [x] مستندات و CHANGELOG به‌روز شدند.
- [x] گزارش پایان مرحله ثبت شد.

### شاهد تست و گیت‌ها (محلی)
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۹۵ تست TS پاس (۸۵ `apps/studio` شامل ۴ تست قالب، مستندات، شبیه‌ساز و ۱۵ تست ویرایشگر/UI؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅ و `cargo fmt --manifest-path scripts/behavior/rust_runner/Cargo.toml -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۱ تست Rust پاس (۶ core شامل همه قالب‌ها، ۱۳ ir/fixture، ۸ Python، ۷ TypeScript، ۷ Rust).
- نمونه‌های طلایی Python (۲+۲ تست، `compileall`، ساخت آداپتور aiogram)، TypeScript (typecheck و ۲+۲ تست) و Rust (clippy `-D warnings` و ۲+۲ تست) ✅.
- هم‌ارزی سه‌زبانه: `Shared behavior scenario matches across Python, TypeScript and Rust (2 steps).` ✅
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار در خروجی‌ها.

### شاهد بنچمارک (محلی)
- بنچمارک عملکردی جدیدی در این مرحله لازم نبود؛ بنچمارک‌های مراحل ۰۲ تا ۰۶ (از جمله اندازه/شروع/حافظه سه خروجی) پابرجا هستند و بیلد فرانت‌اند بدون رگرسیون انجام شد.

### شاهد CI (commit `b6d3b59`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50656715199](https://github.com/khiyarusa/botforge-studio/actions/runs/50656715199)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
  - Generated Python export checks ✅
  - Generated TypeScript export checks ✅
  - Generated Rust export checks (clippy/tests both examples + three-language shared scenario) ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50656715137](https://github.com/khiyarusa/botforge-studio/actions/runs/50656715137)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- طراح بصری دیتابیس، SQLite/PostgreSQL، مایگریشن خودکار و بلوک‌های داده پیشرفته → مرحله ۰۸.
- بازی/اقتصاد/فروشگاه کامل و پرداخت واقعی → مرحله ۰۹.
- هوش مصنوعی، API و اتوماسیون → مرحله ۱۰.
- آموزش تعاملی/قالب‌های بیشتر و بازارچه، سخت‌گیری کیفیت/شکار باگ، انتخابگر بومی پوشه و انتشار ویندوز → مراحل ۱۱ تا ۱۵.
- اتصال واقعی به Telegram (توکن/شبکه) در تست‌ها هرگز انجام نمی‌شود؛ آداپتورها فقط با ساخت/کامپایل و ترابری فرضی بررسی می‌شوند.

## مرحله ۰۸ — طراح بصری دیتابیس (تکمیل شد)

### چه ساخته شد
- **مدل دیتابیس در IR و فایل پروژه:** `ProjectIr.database` اختیاری با موتور (`sqlite`/`postgres`)، `schemaVersion`، جدول‌ها/ستون‌ها (نوع، کلید اصلی، یکتا، ارجاع)، رابطه‌ها (`one_to_many`/`many_to_many` + جدول واسط)، مایگریشن‌های ساختاری و `sampleData`؛ هم‌شکل در Rust (`crates/ir`) و TypeScript (`apps/studio/src/database/model.ts`). `.botforge` به نسخه ۳ ارتقا یافت؛ فایل‌های v1 و v2 با پشتیبان مهاجرت می‌کنند و تست‌های v1/v2/v3 و رفت‌وبرگشت دیتابیس اضافه شدند.
- **دیالوگ طراح دیتابیس (ERD):** دکمه **دیتابیس** در هدر ویرایشگر `DatabaseDesigner` را باز می‌کند: انتخاب SQLite (پیش‌فرض) یا PostgreSQL، افزودن/تغییرنام/حذف جدول، افزودن/حذف ستون با انتخاب نوع و کلید اصلی/یکتا، نمایش ارجاع‌ها، ساخت رابطه یک‌به‌چند (ستون `<parent>_id` با REFERENCES) و چندبه‌چند (جدول واسط `<first>_<second>` با کلید اصلی و دو ارجاع)، ویرایش داده نمونه، نمایش نسخه اسکیما و لیست مایگریشن‌ها، اعتبارسنجی ساده محلی با پیام‌های دوزبانه، پشتیبان‌گیری/برگرداندن طراحی در localStorage (`botforge.database-backup.v1.<projectId>`) و دیالوگ هشدار قبل از حذف جدول/ستون که فقط با تأیید ops حذف را در مایگریشن می‌سازد.
- **مایگریشن افزایشی امن:** `applySchemaChange`/`diffSchema` ops `create_table`, `add_column`, `rename_column`, `rename_table`, `drop_column`, `drop_table` را تولید و نسخه‌دار ذخیره می‌کند؛ افزودن/تغییرنام جدول و ستون داده قبلی را حفظ می‌کند. `crates/export-common/src/database.rs` برای هر موتور SQL تولید می‌کند (SQLite و PostgreSQL با `DOUBLE PRECISION`, `TIMESTAMP`, `BOOLEAN`) و برای پروژه‌های دیتابیسی `migrations/0000_data_items.sql` + `migrations/NNNN_*.sql` می‌سازد.
- **لایه دیتابیس در هر سه خروجی:** Python با `sqlite3`، TypeScript با `node:sqlite` (Node 22) و Rust با `rusqlite` ویژگی `bundled`. کلاس/ساختار `Database` جدول `schema_migrations` را نگه می‌دارد، مایگریشن‌ها را خودکار و idempotently اجرا می‌کند و `set/update/get/delete/clear/count/sort/rank` دارد. در تک‌فایلی داخل همان فایل و در چندفایلی در ماژول `database` قرار می‌گیرد؛ مسیر با `BOTFORGE_DB_PATH` (پیش‌فرض `botforge.db`) کنترل می‌شود و README خروجی بخش دیتابیس/مایگریشن دوزبانه دارد.
- **۸ بلوک داده (مجموع ۵۷ بلوک):** `db_set`, `db_update`, `db_get`, `db_delete`, `db_clear` (خطرناک با تأیید)، `db_count`, `db_sort` (صعودی/نزولی) و `db_rank` در کاتالوگ، IR، locale، شبیه‌ساز (حالت `data` با نمایش زنده)، هر سه تولیدکننده و مستندات. `fixtures/ir/block-types.json` و `docs/03-block-catalog.md` هم‌گام شدند.
- **قالب و نمونه‌های طلایی بازی امتیازی:** `fixtures/templates/score-game.json` با جدول `players`، مایگریشن ۱ (ساخت جدول) و مایگریشن ۲ (`ADD COLUMN note`)، دو سطر نمونه و بلوک‌های `db_*`؛ در UI قالب «بازی امتیازی» اضافه شد. نمونه‌های طلایی `examples/python/score-game`، `examples/typescript/score-game` و `examples/rust/score-game` با تست هم‌گامی Rust ساخته و در CI تست می‌شوند.
- **تست حفظ داده در مایگریشن:** `migration_preservation_check` از ops واقعی، سناریو می‌سازد؛ تست تولیدشده در هر سه زبان مایگریشن‌ها را تا قبل از `ADD COLUMN` اجرا می‌کند، سطر قدیمی را در `players` درج می‌کند، بقیه مایگریشن‌ها را اجرا می‌کند و وجود همان سطر و ستون `note` را می‌سنجد. تست داده هم `set/update/get/count/sort/rank/delete/clear` را در هر سه زبان می‌آزماید. تست Rust SQL موتور PostgreSQL (`DOUBLE PRECISION`) و تولید موفق همه قالب‌ها در هر سه زبان را بررسی می‌کند.
- **README/README.fa/DECISIONS/CHANGELOG/docs/05/examples README** به‌روز شدند.

### شاهد پذیرش
- [x] بازی امتیازی کامل بدون SQL ساخته شد: قالب `score-game` فقط از بلوک‌های `db_*` و رویدادها ساخته شده، جدول و مایگریشن‌ها از طراح آمده‌اند و تست‌های داده/رویداد/مایگریشن آن در هر سه زبان پاس می‌شوند.
- [x] تغییر جدول داده قبلی را خراب نکرد: تست‌های مایگریشن هر سه خروجی سطر قدیمی را پس از `ADD COLUMN note` حفظ می‌کنند؛ `diffSchema` برای تغییرنام/افزودن ops افزایشی می‌سازد و حذف فقط بعد از هشدار/تأیید ops حذف می‌سازد.
- [x] مایگریشن‌ها در هر سه خروجی تست شدند: ۹ تست در هر نمونه score-game (۲ تست داده/مایگریشن + رویدادها) در Python/TypeScript/Rust محلی و جاب‌های CI.
- [x] تست‌های مرتبط اضافه/به‌روز شدند: مدل دیتابیس (۴ تست)، UI طراح (۲ تست شامل هشدار حذف/پشتیبان/قالب)، شبیه‌ساز بلوک‌های داده، پروژه نسخه ۳/مهاجرت‌ها، تولیدکننده‌های سه زبان، هم‌گامی نمونه‌ها و PostgreSQL.
- [x] مستندات و CHANGELOG به‌روز شدند.
- [x] گزارش پایان مرحله ثبت شد.

### شاهد تست و گیت‌ها (محلی)
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۰۳ تست TS پاس (۹۳ `apps/studio` شامل ۴ مدل دیتابیس، ۲ رابط طراح و ۱ شبیه‌ساز جدید؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۳ تست Rust پاس (۷ core، ۱ export-common، ۱۳ ir/fixture، ۸ Python، 7 TypeScript، 7 Rust).
- نمونه‌های طلایی Python (welcome-single/multi ۲+۲ و score-game ۹ تست، `compileall`، ساخت آداپتور aiogram score-game) ✅؛ TypeScript (typecheck و ۲+۲+۹ تست) ✅؛ Rust (clippy `-D warnings` و ۲+۲+۹ تست) ✅.
- هم‌ارزی سه‌زبانه روی نمونه‌های welcome: `Shared behavior scenario matches across Python, TypeScript and Rust (2 steps).` ✅
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد بنچمارک (محلی)
- بنچمارک عملکردی جدیدی لازم نبود؛ بنچمارک‌های مراحل ۰۲ تا ۰۶ پابرجا هستند. اولین بیلد `rusqlite` با SQLite داخلی روی سرور محلی حدود ۲۰ ثانیه اضافه کرد (فقط وابستگی دیتابیس؛ در پروژه‌های بدون دیتابیس اضافه نمی‌شود).

### شاهد CI (commit `79c674e`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50667570887](https://github.com/khiyarusa/botforge-studio/actions/runs/50667570887)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
  - Generated Python export checks (welcome + score-game database/migration tests) ✅
  - Generated TypeScript export checks (welcome + score-game database/migration tests) ✅
  - Generated Rust export checks (welcome + score-game database/migration tests + three-language scenario) ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50667570827](https://github.com/khiyarusa/botforge-studio/actions/runs/50667570827)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- اجرای زنده بلوک‌های داده روی سرور PostgreSQL (درگاه/درایور زنده) و استقرار واقعی → مرحله ۱۸؛ در این مرحله SQL مایگریشن/اسکیما با تایپ‌های PostgreSQL تولید و تست می‌شود و لایه محلی بدون تنظیم SQLite است.
- بازی/اقتصاد/فروشگاه کامل و پرداخت واقعی → مرحله ۰۹.
- هوش مصنوعی، API و اتوماسیون → مرحله ۱۰.
- آموزش تعاملی/قالب‌های بیشتر، سخت‌گیری کیفیت/شکار باگ، انتخابگر بومی پوشه و انتشار ویندوز → مراحل ۱۱ تا ۱۵.

## مرحله ۰۹ — بازی، اقتصاد و فروشگاه

### کارهای انجام‌شده
- **بلوک‌ها:** ۱۹ بلوک جدید (مجموع ۷۶) در `crates/ir`، `packages/blocks`، localeها، `fixtures/ir/block-types.json`، شبیه‌ساز و هر سه تولیدکننده: کمکی‌های `text_equals`, `number_to_text`؛ اقتصاد `game_coins`, `game_xp`, `game_level`, `game_lives`, `game_set_lives`, `game_add_xp`, `game_reward_once`, `game_daily_reward`؛ فروشگاه `shop_buy`, `shop_purchase_ok`, `shop_inventory_count`, `shop_inventory_add`, `shop_inventory_remove`, `shop_sales_report`, `shop_receipt`, `shop_payment_status`, `shop_set_payment_status`.
- **مایگریشن و SQL مشترک:** `crates/export-common/src/database.rs` با `has_economy_blocks` و `economy_core_sql` برای SQLite/PostgreSQL؛ مایگریشن `0000_stage09_economy.sql` با جدول‌های `wallets`, `inventory`, `reward_claims`, `orders`. شمارش مایگریشن هسته برای تست حفظ داده قدیمی اصلاح شد.
- **تولیدکننده‌ها:** منطق و متدهای دیتابیس اقتصاد/فروشگاه در `crates/codegen-{python,typescript,rust}` پیاده شد؛ تست تولیدی اتمی/ضد تکرار (`test_economy_is_atomic_and_replay_safe` و معادل‌ها) به پروژه‌های اقتصادی اضافه می‌شود. باگ‌های compile/clippy خروجی (نوع `Vec<String>` خالی در Rust، فیلد بدون استفاده `last_purchase_ok`، unused imports/`Button`/`transport` در TS و نوع‌های main) رفع شد و همه نمونه‌ها با `-D warnings`/typecheck سبز هستند.
- **شبیه‌ساز و UI:** `GameState`/`GameWallet`/`GameOrder` با سکه، تجربه، سطح، جان، کوله، سفارش و claimها؛ همه ۱۹ بلوک در شبیه‌ساز؛ پنل شبیه‌ساز بخش‌های اقتصاد، کوله و لیدربورد را نشان می‌دهد. تست‌های سناریویی `quiz-game` و `shop-store` ضد تکرار جایزه، جایزه روزانه، خرید ناکافی/دوباره‌خرج‌کردن، کوله، رسید، وضعیت پرداخت، گزارش فروش و لیدربورد را می‌آزمایند.
- **قالب‌ها و نمونه‌ها:** `fixtures/templates/quiz-game.json` و `fixtures/templates/shop-store.json` فقط با بلوک؛ ثبت در `templates.ts`، `TemplatesView` و localeها؛ نمونه‌های طلایی `examples/{python,typescript,rust}/{quiz-game,shop-store}` و به‌روزرسانی نمونه‌های قبلی با تولیدکننده جدید. تست‌های هم‌گامی Rust هر سه زبان این قالب‌ها را بررسی می‌کنند.
- **CI:** جاب‌های `python-export`, `typescript-export` و `rust-export` اکنون تست‌های `quiz-game` و `shop-store` را هم اجرا می‌کنند؛ `.github/workflows/ci.yml` و `docs/templates/ci.yml` همگام‌اند.
- **مستندات:** `docs/03-block-catalog.md` برای هر ۷۶ بلوک، `docs/06-games-and-everything.md`، `README.md`، `README.fa.md`، `CHANGELOG.md`، `DECISIONS.md` و `examples/README.md` به‌روز شدند.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۰۵ تست TS پاس (۹۵ `apps/studio` شامل ۲ تست جدید شبیه‌ساز بازی/فروشگاه؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۳ تست Rust پاس (شامل تست‌های هم‌گامی نمونه‌های جدید در هر سه تولیدکننده).
- نمونه‌های طلایی Python (welcome-single/multi ۲+۲ و score-game/quiz-game/shop-store ۹+۱۲+۱۳ تست، `compileall`) ✅؛ TypeScript (typecheck و ۲+۲+۹+۱۲+۱۳ تست) ✅؛ Rust (clippy `-D warnings` و ۲+۲+۹+۱۲+۱۳ تست) ✅.
- هم‌ارزی سه‌زبانه روی نمونه‌های welcome: ✅
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `5a89a3b`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50674272688](https://github.com/khiyarusa/botforge-studio/actions/runs/50674272688)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
  - Generated Python export checks (welcome + score-game/quiz-game/shop-store database, migration and economy tests) ✅
  - Generated TypeScript export checks (welcome + score-game/quiz-game/shop-store database, migration and economy tests) ✅
  - Generated Rust export checks (welcome + score-game/quiz-game/shop-store database, migration and economy tests + three-language scenario) ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50674272690](https://github.com/khiyarusa/botforge-studio/actions/runs/50674272690)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- درگاه پرداخت واقعی، بازی‌های چندنفره/نوبتی پیشرفته و پک‌های غیرتلگرام (Discord، اتوماسیون، API، بازی دوبعدی) → مراحل بعد طبق نقشه راه؛ این مرحله هسته بازی/اقتصاد/فروشگاه، امنیت ضد تقلب، قالب‌های کامل و تست‌های سه‌زبانه را تحویل داد.
- هوش مصنوعی و API/اتوماسیون → مرحله ۱۰.
- آموزش تعاملی/قالب‌های بیشتر، سخت‌گیری کیفیت/شکار باگ، انتخابگر بومی پوشه و انتشار ویندوز → مراحل ۱۱ تا ۱۵.

## مرحله ۱۰ — هوش مصنوعی، API و اتوماسیون

### کارهای انجام‌شده
- **بلوک‌ها و اعتبارسنجی:** ۱۴ بلوک جدید (مجموع ۹۰) در دسته‌های `internet-api` و `ai` از طریق `crates/ir`, `packages/blocks`, localeها، `fixtures/ir/block-types.json` و شبیه‌ساز. قوانین `ir.invalid_env_name` و `ir.secret_in_block` در Rust و TS جلوی کلید داخل هدر و نام متغیر نامعتبر را می‌گیرند؛ پیام‌های ساده انگلیسی/فارسی اضافه شد.
- **لایه سرویس بیرونی مشترک:** ماژول `crates/export-common/src/services.rs` برای تشخیص بلوک‌های بیرونی، AI/ایمیل/RSS و جمع‌آوری نام متغیرهای `auth_env`؛ `.env.example` در هر سه زبان فقط نام متغیر + جای‌نگهدار `replace-me` دارد.
- **تولیدکننده‌ها:** پیاده‌سازی `http_get`, `http_post`, `http_request_advanced`, `api_*`, `ai_*`, `rss_fetch`, `rss_latest`, `send_email` در `crates/codegen-{python,typescript,rust}` با مهلت ۱۰ ثانیه، تلاش دوباره، محدودیت نرخ `BOTFORGE_EXTERNAL_MIN_INTERVAL`، پاسخ جایگزین امن، خطای ساده و حالت `BOTFORGE_OFFLINE=1`. Rust از `reqwest` (rustls، از قبل در قفل teloxide) و `serde_json` استفاده می‌کند؛ TS از `fetch`/`AbortController` داخلی و Python از `urllib.request` استاندارد.
- **تست‌های تولیدی:** وقتی بلوک بیرونی وجود دارد تست `external_services_fail_safely`/`external services fail safely offline`/`test_external_services_fail_safely` روی اولین رویداد متصل به بلوک بیرونی اجرا می‌شود و تست‌های رویدادها هم با `BOTFORGE_OFFLINE=1` بدون شبکه سبز می‌شوند.
- **شبیه‌ساز و UI:** `ServiceState` با موفق/ناموفق، کد وضعیت، پاسخ، خطا، آخرین RSS و تعداد درخواست؛ همه بلوک‌های جدید محلی شبیه‌سازی می‌شوند؛ URL/متن حاوی `offline` مسیر خطای امن را تمرین می‌دهد. پنل شبیه‌ساز بخش «آخرین درخواست API» و localeهای دوزبانه را دارد.
- **قالب‌ها و نمونه‌ها:** `fixtures/templates/ai-assistant.json` و `fixtures/templates/api-hub.json` فقط با بلوک؛ ثبت در `templates.ts`, `TemplatesView` و localeها؛ نمونه‌های طلایی `examples/{python,typescript,rust}/{ai-assistant,api-hub}` با تست هم‌گامی Rust و CI.
- **CI و مستندات:** جاب‌های Python/TypeScript/Rust اکنون `ai-assistant` و `api-hub` را هم تست می‌کنند؛ `.github/workflows/ci.yml` و `docs/templates/ci.yml` همگام‌اند. `docs/03-block-catalog.md` برای ۹۰ بلوک، `docs/23-ai-api-automation.md`، `README.md`, `README.fa.md`, `CHANGELOG.md`, `DECISIONS.md` و `examples/README.md` به‌روز شدند.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۰۸ تست TS پاس (۹۸ `apps/studio` شامل ۲ تست جدید شبیه‌ساز AI/API، ۲ تست جدید اعتبارسنجی سکرت و ۱ تست هر بلوک؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۳ تست Rust پاس (شامل هم‌گامی نمونه‌های `ai-assistant` و `api-hub`).
- نمونه‌های طلایی Python (۷ نمونه، `compileall`) ✅؛ TypeScript (typecheck و ۲+۲+۹+۱۲+۱۳+۷+۷ تست) ✅؛ Rust (clippy `-D warnings` و همان شمارش تست) ✅.
- هم‌ارزی سه‌زبانه روی نمونه‌های welcome: ✅ (پس از بازسازی runner).
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `bee7357`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50683582440](https://github.com/khiyarusa/botforge-studio/actions/runs/50683582440)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
  - Generated Python export checks (welcome + score-game/quiz-game/shop-store/ai-assistant/api-hub) ✅
  - Generated TypeScript export checks (welcome + score-game/quiz-game/shop-store/ai-assistant/api-hub) ✅
  - Generated Rust export checks (welcome + score-game/quiz-game/shop-store/ai-assistant/api-hub + three-language scenario) ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50683582421](https://github.com/khiyarusa/botforge-studio/actions/runs/50683582421)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- دریافت وب‌هوک ورودی روی سرور جدا، فراخوانی زنده سرویس‌ها با کلید واقعی در CI و هم‌خلبان هوش مصنوعی داخل استودیو → مراحل بعد؛ در این مرحله API ساده/پیشرفته، AI سازگار با OpenAI، RSS، وب‌هوک خروجی، ایمیل، مقاومت در برابر قطعی و مدیریت امن نام کلیدها تحویل شد.
- آموزش تعاملی/قالب‌های بیشتر، سخت‌گیری کیفیت/شکار باگ، انتخابگر بومی پوشه و انتشار ویندوز → مراحل ۱۱ تا ۱۵.

## مرور نقطه عطف — پایان مرحله ۱۰ (مراحل ۰۶ تا ۱۰)

- **از خروجی تا استودیوی کامل:** پس از سه خروجی Python/TypeScript/Rust و پک تلگرام (مراحل ۰۴–۰۷)، طراح بصری دیتابیس با مایگریشن امن و SQLite/PostgreSQL (۰۸)، اقتصاد امن ضد تقلب و فروشگاه کامل با قالب‌های بازی/فروشگاه (۰۹) و اتصال امن API/هوش مصنوعی/RSS/ایمیل با مدیریت نام کلید در `.env` و مقاومت در برابر قطعی (۱۰) اضافه شد.
- **پوشش بلوک‌ها:** از ۲۵ بلوک مرحله ۰۶ به ۹۰ بلوک در ۱۱ دسته رسیدیم؛ هر سه زبان همه بلوک‌ها را با رفتار یکسان پشتیبانی می‌کنند و جدول سازگاری شفاف است.
- **تضمین کیفیت:** ۱۰۳→۱۱۴ تست TS، ۴۳ تست Rust، تست‌های تولیدشده اتمی/آفلاین در سه زبان، ۹ مجموعه نمونه طلایی (welcome ×۲، score/quiz/shop، ai/api) و CI سبز روی Ubuntu و Windows در هر مرحله.

## مرحله ۱۱ — آموزش تعاملی و قالب‌ها

### کارهای انجام‌شده
- **مسیر یادگیری:** شش درس تعاملی (`first-bot`, `group`, `database`, `games`, `shop`, `publish`) با متن کامل انگلیسی/فارسی، هر درس حداقل سه مرحله، بلوک کانونی و قدم بعدی روشن؛ `nextLessonAfter`/`nextIncompleteLesson` و حالت پایان مسیر.
- **راهنمای همراه:** `LessonCoach` در ویرایشگر با شمارنده قدم، نقطه‌های پیشرفت، عنوان/توضیح/نکته، دستور آزمایشی `/start`، کارت بلوک کانونی با دکمه توضیح و دکمه‌های قبلی/بعدی/پایان/توقف؛ برجسته‌سازی بلوک کانونی روی بوم (`botforge-tutorial-block`) با احترام به کاهش حرکت.
- **ذخیره و ادامه پیشرفت:** `apps/studio/src/learning/progress.ts` با کلید `botforge.learning-progress.v1`، اعتبارسنجی/محدودسازی امن، شروع/قدم/تکمیل درس، کارت «از همان‌جا که بودی ادامه بده» در `LearnView` و بازگشایی پروژه/مرحله بعد از بستن اپ.
- **کتابخانه مثال:** `fixtures/templates/{echo,reminder,mini-shop}.json` و ثبت در `templates.ts`؛ `ExamplesView` با یک کلیک پروژه واقعی می‌سازد و مستقیماً ویرایشگر را باز می‌کند (`sourceKind: "example"`, `sourceId`).
- **توضیح بده:** `learning/block-explain.ts` و `components/ExplainDialog.tsx` با توضیح همه ۹۰ بلوک (کارکرد، مثال واقعی، اشتباه رایج، بلوک‌های مرتبط قابل کلیک، درس کوتاه دسته) در دو زبان؛ دکمه روی نوار ابزار، نوار بلوک انتخاب‌شده، نتایج جست‌وجو و کارت درس؛ توضیح تاشو روی هر خطای `ValidationPanel`؛ دکمه توضیح روی هر هشت تنظیم `ExportDialog` (زبان، حالت خروجی، ساختار، روش اجرا، زبان README، زبان کامنت، Docker، مقصد).
- **UI و دسترسی‌پذیری:** استایل‌های گوگولی مسیر یادگیری، کارت درس، راهنمای همراه، دیالوگ توضیح و نوارهای توضیح با پشتیبانی RTL و کاهش حرکت؛ متن‌های جدید در `en.json` و `fa.json` با تقارن کامل.
- **مستندات:** `docs/07-tutorials.md`، `README.md`، `README.fa.md`، `CHANGELOG.md` و `DECISIONS.md` به‌روز شدند.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۱۴ تست TS پاس (۱۰۴ `apps/studio` شامل ۳ تست مسیر/پیشرفت/توضیح بلوک و ۳ تست جریان تعاملی؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۳ تست Rust پاس (شامل اعتبار و تولید همه قالب‌های جدید `echo`, `reminder`, `mini-shop` در هر سه زبان).
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `22ee5d1`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50688262683](https://github.com/khiyarusa/botforge-studio/actions/runs/50688262683)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅
  - Generated Python export checks ✅
  - Generated TypeScript export checks ✅
  - Generated Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50688262655](https://github.com/khiyarusa/botforge-studio/actions/runs/50688262655)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- سخت‌گیری کیفیت و شکار باگ (fuzzing، لبه‌ها، کارایی)، انتخابگر بومی پوشه و انتشار ویندوز → مراحل ۱۲ تا ۱۵؛ در این مرحله مسیر یادگیری تعاملی، قالب/مثال‌های بازی‌پذیر و دکمه‌های توضیح روی بلوک/خطا/تنظیمات تحویل شد.

## مرحله ۱۲ — سخت‌گیری کیفیت و شکار باگ

### کارهای انجام‌شده
- **فازینگ TS:** `apps/studio/src/quality/fuzz.test.ts` با PRNG قطعی: ۳۰۰ فایل پروژه جهش‌یافته/بریده/تصادفی، ۳۰۰ IR تصادفی/جهشی، فایل خراب ۲۰۰KB در localStorage، ۱۲۰ workspace تصادفی و ۲۴۰ اجرای شبیه‌ساز با ورودی تصادفی؛ همه خطاها `ProjectFileError` با کد مجاز یا گزارش `validateIrJson` ساختاریافته‌اند.
- **فازینگ Rust:** `crates/ir/tests/fuzz.rs` با ۲۵۰ متن تصادفی، ۲۵۰ IR جهش‌یافته و ۲۵۰ مقدار شبیه‌JSON؛ `validate_json`/`migrate_json` هرگز panic نمی‌کنند و همیشه گزارش ساختاریافته می‌دهند.
- **گزارش باگ داخل اپ:** `app-info.ts`، `quality/bug-report.ts` (با `scrubSecrets`), `components/BugReportDialog.tsx` و دکمه «گزارش باگ» در پنل حرفه‌ای؛ پیش‌نمایش گزارش بدون محتوای پروژه/چت/توکن، کپی/دانلود و Escape بدون بستن پنل حرفه‌ای. آیکون `bug` به `@botforge/ui` اضافه شد.
- **چک‌لیست و سیاست کیفیت:** `docs/24-release-checklist.md` (انگلیسی/فارسی) شامل چک‌لیست انتشار، مهاجرت نسخه‌ها، امنیت، دسترسی‌پذیری، بنچمارک و مسیر برگشت؛ `docs/08-quality-no-bugs.md`, `docs/12-performance-and-ci.md`, `docs/18-risk-register.md` به‌روز شدند.
- **بنچمارک و روند:** `BENCHMARKS.md` بخش مرحله ۱۲ شامل باندل فرانت‌اند (JS خام ۱٬۲۸۳٬۰۷۲ / gzip ۳۴۴٬۷۵۱ بایت؛ CSS ۶۶٬۶۲۰ / gzip ۱۶٬۲۷۸)، زمان خروجی CLI (میانگین Python ۱۱٫۳ms، TS ۸٫۹ms، Rust ۷٫۵ms؛ شش قالب با فایل/بایت)، شروع/حافظه سناریوی مشترک (Python ۱۱۸٫۶ms/۲۰٬۷۹۲KB، TS ۱۶۰٫۶ms/۷۲٬۹۰۰KB، Rust ۳٫۲ms/۲٬۹۴۰KB)، کارایی ۵٬۰۰۰ بلوک (بارگذاری ۴۰۹٫۹ms، ذخیره ۵۶٫۱ms، رفت‌وبرگشت ۳۴ms، ۲۰٬۰۰۰ سوکت ۱۱۷ms) و آرتیفکت ویندوز (۲٬۳۷۱٬۰۴۷ بایت). اسکریپت `scripts/bench/export_bench.py` اضافه شد.
- **مستندات:** `README.md`, `README.fa.md`, `CHANGELOG.md`, `DECISIONS.md` و `docs/24-release-checklist.md` به‌روز شدند.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۲۱ تست TS پاس (۱۱۱ `apps/studio` شامل ۵ تست فازینگ و ۲ تست گزارش باگ؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۶ تست Rust پاس (شامل ۳ تست فازینگ `crates/ir/tests/fuzz.rs`).
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `a440f93`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50691035831](https://github.com/khiyarusa/botforge-studio/actions/runs/50691035831)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅
  - Rust format, clippy and tests ✅ (شامل فازینگ Rust)
  - Generated Python/TypeScript/Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50691035821](https://github.com/khiyarusa/botforge-studio/actions/runs/50691035821)؛ آرتیفکت `botforge-studio-windows-x64` ساخته شد.

### عمداً به مرحله بعد ماند
- نصب‌کننده ویندوز/انتشار رسمی، انتخابگر بومی پوشه و بهینه‌سازی شکستن باندل Blockly → مرحله‌های ۱۳ و ۱۹؛ در این مرحله فازینگ، گزارش باگ داخل اپ، چک‌لیست/سیاست رگرسیون و بنچمارک‌های روند تحویل شد.

## مرحله ۱۳ — انتشار ویندوز

### کارهای انجام‌شده
- **نسخه ۱٫۰:** نسخه در `Cargo.toml`, `package.json`, `apps/studio/package.json`, `tauri.conf.json`, `apps/studio/src/app-info.ts` و تست‌های `contract_version` به `1.0.0` هماهنگ شد؛ یادداشت انتشار `docs/release-notes-1.0.md` و مسیر مهاجرت v1/v2→v3 با پشتیبان مستند شد.
- **نصبی NSIS و WebView2:** `apps/studio/src-tauri/tauri.conf.json` با هدف `nsis`، `installMode: currentUser`، زبان‌های English/Farsi، `webviewInstallMode: embedBootstrapper` بی‌صدا، publisher/copyright/category و توضیحات؛ نصبی بدون Administrator و با نصب خودکار WebView2.
- **ورک‌فلوهای ویندوز/انتشار:** `windows-build.yml` اکنون `tauri build --bundles nsis` می‌سازد، تست دود نصب بی‌صدا در پوشه تمیز (`/S /D=...`)، بررسی وجود فایل اجرایی، ساخت `SHA256SUMS.txt` و آپلود آرتیفکت‌های `botforge-studio-windows-x64` و `botforge-studio-windows-installer`. ورک‌فلوی جدید `release.yml` با تگ `v*` یا دستی، فایل‌های `.exe` و checksum را در GitHub Release منتشر می‌کند.
- **به‌روزرسانی از GitHub Releases:** `apps/studio/src/updates.ts` با `parseVersion`/`compareVersions`/`isNewerVersion`/`checkForUpdates` و بخش Updates در پنل حرفه‌ای؛ نمایش نسخه فعلی، تشخیص نسخه جدید، انتخاب `setup.exe`، لینک دانلود و پیام آرام در خطای شبکه/آفلاین. تست‌های `updates.test.tsx` unit و UI.
- **سایت/دانلود/راهنما:** صفحه دوزبانه `site/index.html` + `site/styles.css` + انیمیشن `site/demo.svg` با دکمه دانلود، توضیح SmartScreen و راهنمای نصب؛ `docs/25-windows-install.md` و `docs/release-notes-1.0.md`؛ به‌روزرسانی چک‌های `ci.yml`/`docs/templates/ci.yml` برای وجود این فایل‌ها.
- **تست کیفیت انتشار:** `apps/studio/src/quality/release.test.ts` هم‌گامی نسخه‌ها، پیکربندی NSIS/WebView2/زبان‌ها، ورک‌فلوها، سایت/انیمیشن/مستندات و مسیر مهاجرت `.botforge` قدیمی را بررسی می‌کند.
- **مستندات:** `README.md`, `README.fa.md`, `CHANGELOG.md`, `DECISIONS.md`، `docs/24-release-checklist.md` (لینک/به‌روزرسانی) و `docs/25-windows-install.md`/`docs/release-notes-1.0.md` به‌روز شدند.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۲۹ تست TS پاس (۱۱۹ `apps/studio` شامل ۴ تست به‌روزرسانی و ۴ تست بسته انتشار؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۶ تست Rust پاس (نسخه contract به ۱٫۰ به‌روز شد).
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `86a1970`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50693624699](https://github.com/khiyarusa/botforge-studio/actions/runs/50693624699)
  - Docs and repository checks ✅ (شامل وجود ورک‌فلوی انتشار، سایت و مستندات ۱٫۰)
  - Format, lint, typecheck, test and build (Node) ✅ — ۱۲۹ تست TS
  - Rust format, clippy and tests ✅ — ۴۶ تست Rust با نسخه contract 1.0.0
  - Generated Python/TypeScript/Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50693624748](https://github.com/khiyarusa/botforge-studio/actions/runs/50693624748)
  - Build Tauri app and NSIS installer ✅
  - Clean silent install smoke test ✅ (نصب در پوشه تازه و پیدا شدن `botforge-studio.exe` نصب‌شده)
  - آرتیفکت‌ها: `botforge-studio-windows-x64` (۳٬۴۳۹٬۳۵۷ بایت) و `botforge-studio-windows-installer` (۸٬۱۸۵٬۲۵۳ بایت شامل `BotForge Studio_1.0.0_x64-setup.exe` ۴٬۷۶۴٬۵۹۶ بایت، `botforge-studio.exe` ۸٬۲۳۰٬۴۰۰ بایت و `SHA256SUMS.txt`).

### عمداً به مرحله بعد ماند
- امضای کد تجاری (نیازمند گواهی/سکرت واقعی خارج از مخزن)، نصب‌کننده perMachine/ARM64 و انتشار تگ `v1.0.0` واقعی در GitHub Releases (ورک‌فلوی `release.yml` آماده است و با تگ/دستی اجرا می‌شود) → بعد از دریافت گواهی/تأیید انتشار.
- پک‌های توسعه، جامعه/بازارچه، هم‌خلبان AI، مینی‌اپ، استقرار و بهینه‌سازی باندل → مراحل ۱۴ تا ۱۹.

## مرحله ۱۴ — پک‌های توسعه

### کارهای انجام‌شده
- **بلوک‌های بومی پک‌ها:** ۱۱ بلوک جدید (مجموع ۱۰۱) در دسته‌های جدید `discord`, `automation`, `game2d` در Rust IR، کاتالوگ TS، `fixtures/ir/block-types.json`، localeها، شبیه‌ساز و هر سه تولیدکننده. پک دیسکورد `discord_webhook`/`discord_embed` با وب‌هوک `.env` (`webhook_env` و اعتبارسنجی نام متغیر)؛ پک اتوماسیون `json_get`/`json_make`؛ پک دوبعدی `scene_set_background`, `sprite_create`, `sprite_move`, `sprite_touching`, `sprite_position`, `scene_add_score`, `scene_score`.
- **شبیه‌ساز و UI:** `SceneState` (پس‌زمینه، شخصیت‌ها، برخورد AABB، امتیاز) در `SimulatorState`/`SimulationStep`، بخش صحنه دوبعدی در پنل شبیه‌ساز، شبیه‌سازی Discord/JSON/بازی و تست‌های سناریویی؛ رنگ‌های جدید خانواده بلوک در `@botforge/ui` و توکن‌های CSS (۱۷ خانواده، کنتراست AA در دو تم).
- **قالب‌ها و نمونه‌ها:** `fixtures/templates/{discord-alerts,automation-demo,game2d-demo}.json`، ثبت در TemplatesView و localeها؛ نمونه‌های طلایی در `examples/{python,typescript,rust}/` و افزودن آن‌ها به CI و تست‌های هم‌گامی سه تولیدکننده.
- **سیستم افزونه امن:** `packages/blocks/src/plugins.ts` با `BUILTIN_PACKS`, `validatePluginManifest`, `pluginBlockDefinitions`, `pluginLocaleEntries`؛ مانیفست `botforge.plugin.v1` فقط ماکرو statement اعلامی؛ بررسی کامل فرمت/ID/بلوک تکراری/سوکت/ارجاع/بلوک خطرناک/محدودیت اندازه در برابر null/عدد/آرایه/JSON خراب بدون پرتاب استثنا. ثبت/نصب در `apps/studio/src/packs/registry.ts` با `localStorage` و اعتبارسنجی مجدد؛ گسترش ماکرو و rewiring در `packs/macro.ts`؛ ادغام در `project-file.ts` و `EditorView.tsx` (Blockly/جعبه‌ابزار/جست‌وجو/IR گسترش‌یافته برای اعتبارسنجی/شبیه‌ساز/خروجی) و دیالوگ `PackManagerDialog` در پنل Advanced با نمایش پک‌های داخلی، نصب/حذف افزونه، بارگذاری مثال و خطاهای ساده.
- **مستندات:** `docs/15-plugin-system.md` با راهنمای کامل ساخت افزونه و مثال JSON قابل نصب، `docs/26-extension-packs.md`، `docs/03-block-catalog.md` برای ۱۰۱ بلوک، `README.md`, `README.fa.md`, `examples/README.md`, `CHANGELOG.md` و `DECISIONS.md`.
- **تست‌ها:** `packs.test.ts` (اعتبارسنجی/رد ۱۵ نوع افزونه خراب/ذخیره‌سازی/گسترش ماکرو/مانیفست خراب)، `packs-ui.test.tsx` (نصب مثال، جست‌وجوی بلوک سفارشی، ذخیره workspace، خطای JSON خراب)، تست شبیه‌ساز سه پک و به‌روزرسانی تست‌های قالب/Blockly/کاتالوگ/توکن.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۳۸ تست TS پاس (۱۲۸ `apps/studio` شامل ۶ تست افزونه، ۲ تست UI مدیر پک و ۱ تست شبیه‌ساز پک‌ها؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۶ تست Rust پاس (شامل تولید/اعتبار همه قالب‌های جدید پک در سه زبان).
- نمونه‌های طلایی جدید `discord-alerts`, `automation-demo`, `game2d-demo` در Python/TypeScript/Rust (تست‌های ۵+۳+۲ هر زبان) ✅.
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `0552258`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50700897641](https://github.com/khiyarusa/botforge-studio/actions/runs/50700897641)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۱۳۸ تست TS
  - Rust format, clippy and tests ✅ — ۴۶ تست Rust
  - Generated Python/TypeScript/Rust export checks ✅ (شامل `discord-alerts`, `automation-demo`, `game2d-demo`، ۵+۳+۲ تست در هر زبان)
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50700897535](https://github.com/khiyarusa/botforge-studio/actions/runs/50700897535)؛ آرتیفکت‌های exe و نصب‌کننده NSIS ساخته و تست نصب تمیز سبز شد.

### عمداً به مرحله بعد ماند
- پشتیبانی کامل Discord Gateway/Slash Commands (نیاز به توکن زنده و کتابخانه discord)، بازی دوبعدی پیشرفته‌تر/رندر گرافیکی واقعی و بازارچه/امضای افزونه‌ها → مراحل ۱۵ و ۱۶؛ در این مرحله پک‌های وب‌هوک دیسکورد، JSON، بازی دوبعدی AABB و سیستم افزونه ماکروی امن با مستند کامل تحویل شد.

## مرور نقطه عطف — پایان مرحله ۱۵ (مراحل ۱۱ تا ۱۵)

- **از یادگیری تا انتشار و جامعه:** مسیر یادگیری تعاملی و توضیح بلوک/خطا/تنظیمات (۱۱)، فازینگ/گزارش باگ/چک‌لیست و بنچمارک (۱۲)، نصبی NSIS ویندوز ۱٫۰ و به‌روزرسانی از GitHub Releases (۱۳)، ۱۱ بلوک پک دیسکورد/JSON/بازی دوبعدی و سیستم افزونه امن (۱۴) و گالری جامعه با اشتراک قالب دارای اسکنر امنیتی، امتیاز، نمایشگاه/چالش و حاکمیت عمومی (۱۵) اضافه شد.
- **وضعیت محصول:** ۱۰۱ بلوک در ۱۴ دسته و سه پک داخلی؛ سه خروجی Python/TypeScript/Rust؛ شبیه‌ساز، طراح دیتابیس، آموزش، افزونه و جامعه؛ ویندوز ۱٫۰ با نصبی ۴٫۵۴ MiB و ۲۲ قالب/نمونه.
- **کیفیت:** ۱۴۸ تست TS، ۴۶ تست Rust، فازینگ قطعی، بنچمارک‌های منتشره، Windows CI با تست نصب تمیز و CI سبز در هر مرحله.

## مرحله ۱۵ — جامعه و بازارچه قالب

### کارهای انجام‌شده
- **مدل گالری و اسکن امنیتی:** `apps/studio/src/community/model.ts` با `validateTemplatePackage`, `createTemplatePackage`, `scanSharedText`, `load/saveCommunityItems`, `rateItem`, `averageRating`, `slugId`؛ فرمت `botforge.template.v1` شامل فقط متادیتا و IR معتبر؛ رد فیلد ناشناخته، حجم >۴۰۰KB/۵۰۰ بلوک، بلوک خطرناک، سکرت/Bearer/کلید خصوصی، `<script>`/HTML/`eval`، آدرس با رمز یا `file://`؛ اسکن مشترک برای افزونه `botforge.plugin.v1`؛ اعتبارسنجی مجدد هنگام بارگذاری `localStorage`.
- **گالری جامعه UI:** `apps/studio/src/components/CommunityView.tsx` با پنج قالب منتخب و امتیاز اولیه، ستاره‌دهی ۱–۵ ذخیره‌شده در `botforge.community.ratings.v1`، استفاده یک‌کلیکی از قالب به‌عنوان پروژه واقعی (`irToWorkspaceState` + `createProjectFile`)، اشتراک پروژه فعلی (انتخاب پروژه، نویسنده/توضیح، آماده‌سازی/دانلود/کپی/انتشار محلی در `botforge.community.items.v1`)، واردکردن قالب/افزونه از متن یا فایل، کارت‌های نمایشگاه/چالش و لینک‌های حاکمیت؛ دسترسی از `TemplatesView` با دکمه «بازکردن گالری جامعه» و view جدید `community` در App.
- **نصب افزونه اشتراکی:** کارت افزونه گالری با همان `onInstallPlugin` امن App (اعتبارسنج مرحله ۱۴) نصب می‌شود.
- **حاکمیت/مشارکت:** `COMMUNITY.md`, `docs/27-community-governance.md`, `docs/28-community-showcase.md`, به‌روزرسانی `CONTRIBUTING.md` و سه فرم Issue در `.github/ISSUE_TEMPLATE/` (`good-first-issue`, `template_proposal`, `translation`)؛ نقشه راه عمومی و `DECISIONS.md` مرجع تصمیم‌ها؛ مسیر ادامه بدون صاحب‌یگانه.
- **مستندات:** `README.md`, `README.fa.md`, `CHANGELOG.md`, `DECISIONS.md` و `PROGRESS.md` به‌روز شدند.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۴۸ تست TS پاس (۱۳۷ `apps/studio` شامل ۹ تست مدل/UI/حاکمیت جامعه؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۶ تست Rust پاس.
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `6baca9d`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50704063553](https://github.com/khiyarusa/botforge-studio/actions/runs/50704063553)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۱۴۸ تست TS
  - Rust format, clippy and tests ✅ — ۴۶ تست Rust
  - Generated Python/TypeScript/Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50704063756](https://github.com/khiyarusa/botforge-studio/actions/runs/50704063756)؛ نصب‌کننده NSIS و تست نصب تمیز سبز شد.

### عمداً به مرحله بعد ماند
- بازارچه آنلاین چندکاربره با سرور/حساب کاربری و دانلود مستقیم بسته‌ها، امضای افزونه‌ها و ویرایش جمعی ترجمه‌ها → بعد از فراهم‌شدن زیرساخت/حساب؛ در این مرحله گالری/اشتراک/اسکن امنیتی/امتیاز/حاکمیت کاملاً محلی و آفلاین تحویل شد.
- هم‌خلبان هوش مصنوعی و همکاری، مینی‌اپ/ویجت، استقرار و بهینه‌سازی شدید → مراحل ۱۶ تا ۱۹.

## مرحله ۱۶ — هم‌خلبان هوش مصنوعی و همکاری

### کارهای انجام‌شده
- **هم‌خلبان آفلاین:** `apps/studio/src/copilot/planner.ts` برای دستورهای ساده انگلیسی/فارسی (دستور `/x`، پیام، عضویت) با دکمه‌های اختیاری، خروجی IR و اعتبارسنجی `validateIr`؛ `CopilotDialog` با مثال‌ها، پیش‌نمایش بلوک‌ها، دکمه Apply/Discard و پیام آفلاین؛ هیچ تغییری قبل از Apply اعمال نمی‌شود.
- **AI آنلاین اختیاری و گاوصندوق:** `copilot/provider.ts` برای endpoint سازگار با OpenAI با اعتبارسنجی JSON/IR؛ `copilot/keychain.ts` و فرمان‌های Tauri `copilot_keychain_available`, `copilot_save_key`, `copilot_load_key`, `copilot_has_key`, `copilot_delete_key` با crate `keyring` روی ویندوز/مک و مسیر جایگزین پیام ساده روی سایر پلتفرم‌ها؛ کلید هرگز در پروژه/`localStorage` ذخیره نمی‌شود.
- **تاریخچه و تفاوت:** `collab/history.ts` با ذخیره حداکثر ۲۰ نسخه، dedupe بر اساس امضا+برچسب، ثبت خودکار در autosave و تفاوت Added/Removed/Changed؛ `HistoryDialog` با لیست نسخه‌ها، تاریخ، تعداد بلوک، نمایش diff، بازگرداندن دو مرحله‌ای و پشتیبان قبل از بازگرداندن؛ `EditorView` هنگام Apply هم‌خلبان و بازگرداندن پشتیبان می‌گیرد و workspace را با `irToWorkspaceState` بارگذاری می‌کند.
- **نظر روی بلوک:** `collab/comments.ts` و تب Comments در `HistoryDialog` با انتخاب بلوک، نویسنده، متن، حل/باز و حذف؛ ذخیره امن در `localStorage`.
- **Tauri/کامپایل:** `apps/studio/src-tauri/Cargo.toml` وابستگی‌های هدف‌مند `keyring 3.6.3` را گرفت و `Cargo.lock` به‌روز شد؛ فرمان‌ها در `invoke_handler` ثبت شدند.
- **تست‌ها و مستندات:** ۱۱ تست جدید (`planner`, `keychain`, `history`, `CopilotHistory`)؛ به‌روزرسانی `docs/13-ai-copilot.md`, `README.md`, `README.fa.md`, `CHANGELOG.md`, `DECISIONS.md`.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۵۹ تست TS پاس (۱۴۹ `apps/studio` شامل ۱۱ تست هم‌خلبان/تاریخچه/نظر؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۴۶ تست Rust پاس.
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `29eaa67`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50708571063](https://github.com/khiyarusa/botforge-studio/actions/runs/50708571063)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۱۵۹ تست TS
  - Rust format, clippy and tests ✅ — ۴۶ تست Rust + کامپایل Tauri با مسیر جایگزین
  - Generated Python/TypeScript/Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50708571128](https://github.com/khiyarusa/botforge-studio/actions/runs/50708571128)؛ نصب‌کننده NSIS، `keyring`/Windows Credential Manager و تست نصب تمیز سبز شد.
- نکته: دو اجرای اول CI به‌خاطر فرمت و ثابت‌های بدون استفاده در مسیر لینوکس ارور دادند و با `02d6f0a`/`29eaa67` اصلاح شدند؛ تست‌ها تضعیف نشدند.

### عمداً به مرحله بعد ماند
- اجرای زنده AI آنلاین با کلید واقعی در CI (تست‌ها با fetch ساختگی/آفلاین‌اند و هیچ سکرتی در CI نیست)، ذخیره کلید در گاوصندوق روی لینوکس و همکاری هم‌زمان چندکاربره/سرور → مراحل بعد؛ در این مرحله برنامه‌ریز آفلاین، گاوصندوق ویندوز/مک، تاریخچه/تفاوت/نظر و تأیید اجباری Apply تحویل شد.

## مرحله ۱۷ — مینی‌اپ و ویجت

### کارهای انجام‌شده
- **مدل مینی‌اپ و بلوک‌ها:** `ProjectMiniApp` اختیاری در `crates/ir/src/model.rs` و `apps/studio/src/ir/types.ts` با اعتبارسنجی هم‌ارز TS/Rust (رنگ hex، زمان دور ۵–۱۲۰، امتیاز هر لمس ۱–۱۰۰، ظرفیت جدول ۱–۲۰، طول متن‌ها) و نرمال‌سازی امن `miniapp/model.ts`؛ سه بلوک جدید `send_mini_app`, `event_mini_app`, `mini_app_score` در Rust IR/کاتالوگ TS/localeها/فهرست ۱۰۴ بلوکی و fixture `block-types.json`.
- **طراح بصری:** `apps/studio/src/components/MiniAppDialog.tsx` در هدر ویرایشگر با فیلدهای کامل، خطاهای دوزبانه، Reset/Escape و پیش‌نمایش زنده `renderMiniAppPreviewHtml` در `iframe sandbox="allow-scripts"` با CSP سخت‌گیرانه، escape کامل و بدون شبکه/اسکریپت خارجی/توکن؛ ذخیره در `IR.miniApp`، `.botforge` و تاریخچه نسخه‌ها (`createProjectFile`/`EditorView`/`templates.ts`/`App.tsx`).
- **بازی HTML5:** تولید مشترک `crates/export-common/src/miniapp.rs` (`render_miniapp_html`, `has_mini_app_blocks`) و درج `miniapp/index.html` در هر سه تولیدکننده وقتی `miniApp.enabled` باشد؛ بازی self-contained با بوم سکه، امتیاز، زمان، دکمه‌ها، جدول امتیاز محلی و `Telegram.WebApp.sendData` فقط داخل تلگرام؛ CSP، escape، رنگ معتبر و محدودسازی امتیاز؛ بدون هیچ توکن/سکرت.
- **اتصال امن سه زبان:** آداپتورهای Python/TypeScript/Rust فقط `message.web_app_data` را می‌پذیرند و متن چت/دکمه/callback نمی‌تواند `event_mini_app` را جعل کند؛ ترابری `sendMiniApp`/`send_mini_app` فقط آدرس `https://` عمومی تا ۲۰۴۸ کاراکتر بدون فاصله را می‌فرستد (WebAppInfo/webApp)؛ اعتبارسنجی JSON/اندازه/محدوده امتیاز و زمان در `validateMiniAppData`/`validate_mini_app_data`/`validate_mini_app_data` و شبیه‌ساز یکسان است؛ `mini_app_score` نامعتبر را ۰ می‌دهد.
- **قالب/نمونه/شبیه‌ساز:** قالب `fixtures/templates/mini-app-game.json` و ثبت در TemplatesView/locales؛ نمونه‌های طلایی جدید `examples/{python,typescript,rust}/mini-app-game` با `miniapp/index.html` و تست‌های رفتاری؛ شبیه‌ساز با `miniAppData`، دکمه web_app و کنترل «ارسال امتیاز مینی‌اپ» با اعتبارسنجی و رد جعل `[mini_app]` و آدرس ناامن؛ ورودی‌های CI برای تست/کامپایل نمونه‌ها اضافه شد.
- **تست‌ها و مستندات:** تست‌های `miniapp/model.test.ts` (۳)، `components/MiniAppDesigner.test.tsx` (۲)، تست جدید شبیه‌ساز (۱) و تست‌های تولیدکننده‌ها/`export-common` (۵ Rust)؛ مستند `docs/29-mini-apps-widgets.md`، به‌روزرسانی `docs/03-block-catalog.md` (۱۰۴ بلوک)، `docs/11-advanced-telegram.md`, `README.md`, `README.fa.md`, `CHANGELOG.md`, `DECISIONS.md`, `.prettierignore` (معاف‌کردن نمونه‌های طلایی Python/Rust از فرمت‌دهی HTML).

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۶۵ تست TS پاس (۱۵۵ `apps/studio` شامل ۶ تست جدید مینی‌اپ/شبیه‌ساز؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۵۱ تست Rust پاس.
- نمونه `mini-app-game`: تست‌های Python (۴)، TypeScript (typecheck + ۴ تست) و Rust (clippy `-D warnings` + ۴ تست) محلی ✅.
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example` با جای‌نگهدار.

### شاهد CI (commit `cac8536`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50720968558](https://github.com/khiyarusa/botforge-studio/actions/runs/50720968558)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۱۶۵ تست TS
  - Rust format, clippy and tests ✅ — ۵۱ تست Rust
  - Generated Python/TypeScript/Rust export checks ✅ — شامل `mini-app-game` با `miniapp/index.html` و تست‌های اعتبارسنجی مینی‌اپ در هر سه زبان
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50720968595](https://github.com/khiyarusa/botforge-studio/actions/runs/50720968595)؛ نصب‌کننده NSIS و تست نصب تمیز سبز شد.
- نکته: اجرای اول CI به‌خاطر امضای قدیمی ۴آرگومانی `handle_message` در `scripts/behavior/rust_runner` شکست و با `cac8536` به امضای جدید ۵آرگومانی (با `None`) به‌روز شد؛ هیچ تستی تضعیف نشد.

### عمداً به مرحله بعد ماند
- مینی‌اپ‌های چندنفره/سرورمحور، inline web app، پرداخت داخل مینی‌اپ و میزبانی خودکار پوشه `miniapp` → مراحل بعد؛ در این مرحله طراح بصری، بازی HTML5 با جدول امتیاز محلی، اتصال امن `web_app_data` با اعتبارسنجی و محافظت مبدأ، قالب/نمونه سه‌زبانه و شبیه‌ساز تحویل شد.

## مرحله ۱۸ — استقرار و مشاهده‌پذیری

### کارهای انجام‌شده
- **بسته استقرار:** `crates/export-common/src/deploy.rs` با `DeployTarget/PaasProvider/DeployOptions` و تولید `DEPLOY.md` دوزبانه، `deploy/env.production.example` فقط جای‌نگهدار، `deploy/manifest.json`، `deploy/backup.sh`، اسکریپت‌های local، `Dockerfile`/`docker-compose.yml`/`.dockerignore`، `botforge.service`/`install.sh`/`Caddyfile.example` و `render.yaml`/`railway.json`/`fly.toml`؛ اتصال به `generate_deploy_bundle` در هسته و فرمان Tauri جدید.
- **جعبه‌ابزار ops مشترک:** `crates/export-common/src/ops.rs` با صفحه وب `/admin` خودبسنده، CSP سخت‌گیرانه و بدون توکن تعبیه‌شده؛ اتصال در هر سه تولیدکننده.
- **جادوگر Deploy در استودیو:** `DeployDialog` با انتخاب هدف/زبان/پولینگ‌وب‌هوک/Paas/دامنه/پورت، پیش‌نمایش فایل‌ها، انتشار با `write_export_files` و بررسی زنده `getMe/getWebhookInfo/setWebhook/health`؛ `deploy/api.ts` و `deploy/telegram.ts` با اعتبارسنجی و خطاهای ساده؛ دکمه Deploy در هدر ویرایشگر؛ localeهای کامل انگلیسی/فارسی و استایل‌ها.
- **مشاهده‌پذیری و ادمین در ربات‌های تولیدشده:** در Python/TypeScript/Rust متدهای `admin_stats_json`/`adminStatsJson`, `admin_backup_json`/`adminBackupJson`, `admin_recipient_total`/`adminRecipientTotal`, `admin_recipients`/`adminRecipients`, `recordError`/`record_error` و شمارنده‌ها/کاربران شناخته‌شده در `Logic`؛ لاگ JSON ساخت‌یافته در آداپتورها؛ خطاهای هندلرها ثبت می‌شوند؛ `/health`, `/metrics`, `/admin`, `/admin/api/stats`, `/admin/api/broadcast` (بخش‌بندی‌شده با offset/limit و nextOffset), `/admin/api/backup` با احراز هویت `BOTFORGE_ADMIN_TOKEN`؛ وب‌هوک روی همان پورت و پولینگ روی `BOTFORGE_ADMIN_PORT`/`PORT`؛ افزودن `axum` به Rust و `admin_summary`/`backup_snapshot` به دیتابیس هر سه زبان.
- **تست‌ها و مستندات:** تست‌های Rust بسته استقرار/هسته/تولیدکننده‌ها و تست رفتاری جدید ادمین در همه نمونه‌ها؛ تست‌های TS `deploy/api.test.ts`, `deploy/telegram.test.ts`, `components/DeployDialog.test.tsx`؛ آزمایش عملی سرور ops خروجی TS (سلامت/آمار/متریک/بکاپ/پیام همگانی/۴۰۳ بدون توکن)؛ مستند کامل `docs/14-deployment-observability.md`, README/fa, CHANGELOG, DECISIONS؛ به‌روزرسانی نمونه‌های طلایی و `.env.example` تولیدشده.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۷۲ تست TS پاس (۱۶۲ `apps/studio` شامل ۷ تست جدید استقرار/جادوگر؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۵۸ تست Rust پاس.
- بررسی عملی/آفلاین: سرور ops خروجی TypeScript (۶ مسیر، ۴۰۳ بدون توکن) ✅؛ تست‌های Python (از جمله shop-store با ۱۴ تست) و Rust (mini-app-game) ✅؛ اسکن سکرت محلی ✅.
- اسکن سکرت محلی ✅ — چیزی یافت نشد؛ فقط `.env.example`/`deploy/env.production.example` با جای‌نگهدار.

### شاهد CI (commit `92a21b9`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50731398577](https://github.com/khiyarusa/botforge-studio/actions/runs/50731398577)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۱۷۲ تست TS
  - Rust format, clippy and tests ✅ — ۵۸ تست Rust
  - Generated Python/TypeScript/Rust export checks ✅ — همه نمونه‌ها شامل تست رفتاری جدید ادمین/آمار/بکاپ، سرور ops و کامپایل clippy با axum در Rust
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50731398694](https://github.com/khiyarusa/botforge-studio/actions/runs/50731398694)؛ نصب‌کننده NSIS و تست نصب تمیز سبز شد.

### عمداً به مرحله بعد ماند
- استقرار واقعی روی VPS/PaaS با SSH/API حساب کاربری و تست تلگرام زنده (نیاز به سکرت/حساب واقعی؛ در این مرحله بسته کامل، بررسی‌های زنده اختیاری، پنل ادمین/آمار/پیام همگانی/بکاپ و لاگ/متریک/گزارش خطا تحویل شد)، ارسال گزارش خطا به سرویس بیرونی (Sentry و مانند آن) و بهینه‌سازی افراطی/مقیاس → مرحله ۱۹ و بعد؛ در این مرحله همه‌چیز با fetch ساختگی/آفلاین تست شد.

## مرحله ۱۹ — کارایی افراطی و مقیاس

### کارهای انجام‌شده
- **بودجه‌های CI:** `vite.config.ts` با `manualChunks` (Blockly/React/locales) و اسکریپت `scripts/bench/check_frontend_budgets.mjs`؛ به‌روزرسانی `scripts/bench/export_bench.py` با گزینه‌های `--large` (پروژه ۱٬۲۰۱ بلوکی زنجیره‌ای) و `--assert-budget` و فایل `scripts/bench/export-options.json`؛ اجرای هر دو در CI و آپلود artifact `benchmark-results`.
- **کش خروجی افزایشی:** `cached_generate`, `clear_export_cache`, `export_cache_counters` در `crates/core` با کلید زبان+گزینه‌ها+IR و حداکثر ۳۲ ورودی؛ تست invalidation و hit/miss.
- **کارایی ویرایشگر:** تست ۱۰٬۰۰۰ بلوک در `performance.test.ts` و ثبت اعداد ۵٬۰۰۰/۱۰٬۰۰۰ بلوک، سوکت/فایل، CLI و باندل‌ها در `BENCHMARKS.md` و `docs/12-performance-and-ci.md`.
- **Redis queue در هر سه خروجی:** کلاینت RESP خالص، `BOTFORGE_REDIS_URL`/`BOTFORGE_WORKERS`، dedup با `SET NX EX`, صف FIFO `RPUSH`/`LPOP`, dispatch رویدادهای پیام/دکمه/واکنش/نظرسنجی/زمان‌بندی با کلید زمان‌بندی ضد تکرار، worker loops، لاگ ساخت‌یافته و fallback مستقیم؛ سرویس `redis:7-alpine` + `BOTFORGE_WORKERS=2` در compose تولیدی؛ تست‌های RESP در تست‌های تولیدی TS/Python و تست واحد Rust؛ تست E2E Python با سرور RESP ساختگی؛ `.env.example` و `deploy/env.production.example` با متغیرهای Redis.
- **مستندات:** `BENCHMARKS.md`, `docs/12-performance-and-ci.md`, `docs/17-data-and-scale.md`, README/fa, CHANGELOG, DECISIONS.

### دروازه‌های محلی
- `pnpm format:check` ✅
- `pnpm lint` ✅
- `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۷۳ تست TS پاس (۱۶۳ `apps/studio` شامل تست ۱۰٬۰۰۰ بلوک؛ ۶ `@botforge/ui`؛ ۴ `@botforge/blocks`).
- `pnpm build` ✅ — باندل جدید: ۵ chunk؛ JS gzip ۳۸۹٬۴۳۴ بایت، ورودی ۷۹٬۹۰۸ بایت، CSS gzip ۱۸٬۰۲۹ بایت (زیر همه بودجه‌ها).
- `cargo fmt --all -- --check` ✅
- `cargo clippy -p botforge-core -p botforge-ir -p botforge-export-common -p botforge-codegen-python -p botforge-codegen-typescript -p botforge-codegen-rust --all-targets -- -D warnings` ✅
- `cargo test` کریت‌های هسته ✅ — ۵۹ تست Rust پاس.
- بنچمارک‌ها ✅ — `export_bench.py --runs 5 --large --assert-budget`: welcome Python ۱۰٫۶ms / TS ۲۰٫۵ms / Rust ۹٫۱ms؛ پروژه ۱٬۲۰۱ بلوکی Python ۲۷۱٫۳ms / TS ۹۵٫۴ms / Rust ۱۲۷٫۳ms؛ همه زیر بودجه.
- نمونه‌ها ✅ — تست‌های Python (شامل Redis RESP)، TS (welcome-single و multi typecheck/test)، Rust (welcome-single clippy/test با تست RESP queue و صف/admin stats)؛ E2E صف Redis Python با سرور ساختگی (dedup+FIFO) ✅.
- اسکن سکرت محلی ✅ — چیزی یافت نشد.

### شاهد CI (commit `578359f`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50740429861](https://github.com/khiyarusa/botforge-studio/actions/runs/50740429861)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۱۷۳ تست TS + گیت بودجه `check_frontend_budgets.mjs` (ورودی ۷۹٬۹۰۸ بایت gzip، کل JS gzip ۳۸۹٬۴۳۴، CSS gzip ۱۸٬۰۲۹)
  - Rust format, clippy and tests ✅ — ۵۹ تست Rust + ساخت CLIها و اجرای `export_bench.py --runs 5 --large --assert-budget` (artifact `benchmark-results`)
  - Generated Python/TypeScript/Rust export checks ✅ — همه نمونه‌ها شامل تست‌های RESP/Queue، admin/stats و کلاینت Redis خالص در هر سه زبان
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50740429881](https://github.com/khiyarusa/botforge-studio/actions/runs/50740429881)؛ نصب‌کننده NSIS و تست نصب تمیز سبز شد.

### عمداً بعد از این مرحله ماند
- سرور واقعی Redis در CI (پروتکل RESP با تست واحد/تولیدی و سرور ساختگی E2E محلی پوشش دارد و سرویس redis در compose تولیدی آمده)، سرویس خارجی گزارش خطا (Sentry/OpenTelemetry collector) و بنچمارک GUI/شروع سرد ویندوز در CI (به‌جای آن بودجه ورودی وب و گیت Windows build/install اجرا می‌شود) → در صورت نیاز در چرخه‌های بعدی محصول.
- **پایان مراحل ۰۰ تا ۱۹:** همه مراحل نقشه راه با CI سبز (لینوکس + ویندوز) تحویل شدند؛ استودیو دارای ۱۰۴ بلوک، سه خروجی Python/TypeScript/Rust، هم‌خلبان/تاریخچه/نظر، مینی‌اپ، جادوگر استقرار/پنل ادمین و صف Redis/بودجه‌های کارایی است.

## مرحله ۲۰ — ممیزی عمیق و مدیریت باگ (بسط نسخه ۲)

### کارهای انجام‌شده
- **ممیزی کامل:** `scripts/audit/repo_audit.mjs --check` (۵۱۴ فایل، صفر TODO/FIXME، صفر سکرت، ۲۸۸ بسته Node با لایسنس کامل، صفر لایسنس ممنوع، مرزهای خطای مشخص) و گزارش `docs/audit/stage-20-audit.md`؛ ارتقای Vitest 3.2.7→5.1.2 برای رفع ۲ critical + ۳ moderate آسیب‌پذیری توسعه‌ای (`pnpm audit` = صفر)؛ افزودن فیلد لایسنس به packageهای استودیو/بلوک‌ها/UI؛ `BUGLOG.md` با BL-001..BL-005 (هر کدام علت/اصلاح/تست رگرسیون).
- **تاکسونومی خطا و صفحه امن:** `errors/catalog.ts` (همه کدهای `ir.*` + ۴۱ کد دستی با عنوان/پیام/علت/راه‌حل EN/FA و action)، `ErrorNotice` با اصلاح یک‌کلیکی، `ErrorBoundary` بدون پشته خام، `ErrorNotice` در EditorView و پیام‌های موجود پروژه حفظ شدند.
- **ایمنی کرش:** ژورنال `botforge.project-journal.v1.<id>` در `project-file.ts`، بازیابی خودکار + `recoveredFromJournal` + اعلان بازیابی در ویرایشگر؛ نوشتن اتمیک خروجی در `botforge-core` (اعتبارسنجی همه مسیرها، temp + rename، پاک‌سازی)؛ تست‌های kill-point (۵ نقطه)، ژورنال خراب، تست atomic؛ گزارش کرش ناشناس اختیاری (خاموش پیش‌فرض) با حذف سکرت + `botforge.bug-bundle.v1` و کلید privacy در Advanced و دکمه دانلود بسته در BugReportDialog.
- **فازینگ/ویژگی:** `fuzz-deep.test.ts` (IR، پروژه، JSON بلوک، قالب، افزونه؛ env `BOTFORGE_FUZZ_ITERATIONS`؛ ۵٬۰۰۰ ورودی محلی تست شد)، گردش‌کار شبانه `.github/workflows/nightly-fuzz.yml` روی ۱۰۰٬۰۰۰ ورودی؛ به‌روزرسانی `crates/ir/tests/fuzz.rs` با env؛ تست‌های ویژگی TS (۱۲۰ برنامه معتبر + ۲۰۰ نامعتبر) و Rust (۲۰ برنامه تصادفی در سه زبان + رد ساختاریافته).
- **اسکرین‌شات EN/FA RTL:** `scripts/screenshots/capture.mjs` با playwright-core/Chromium، خانه/Advanced/ویرایشگر انگلیسی و فارسی (`dir=rtl` و متن فارسی assert)، `docs/screenshots/` (۶ PNG + screenshots.json)؛ گام CI نصب Chromium + اجرا + artifact.
- **مستندات:** `docs/audit/stage-20-audit.md`, `BUGLOG.md`, `docs/08-quality-no-bugs.md`, `docs/18-risk-register.md`, `docs/24-release-checklist.md`, README/fa, CHANGELOG, DECISIONS.

### دروازه‌های محلی
- `pnpm format:check` ✅ / `pnpm lint` ✅ / `pnpm typecheck` ✅
- `pnpm test` ✅ — ۱۸۴ تست TS پاس (۱۷۴ `apps/studio` شامل ۱۱ تست جدید کرش/خطا/فاز/ویژگی؛ ۶ UI؛ ۴ blocks).
- `pnpm build` ✅ + `check_frontend_budgets.mjs` ✅ (ورودی ۷۹٬۹۰۸ بایت gzip، کل JS ۳۸۹٬۴۳۴، CSS ۱۸٬۰۲۹).
- `cargo fmt --all -- --check` ✅ / `cargo clippy` کریت‌های هسته ✅ / `cargo test` ✅ — ۶۰ تست Rust (تست property جدید core).
- `node scripts/audit/repo_audit.mjs --check` ✅ / `pnpm audit --json` ✅ — ۰ آسیب‌پذیری.
- `node scripts/screenshots/capture.mjs` ✅ — ۶ اسکرین‌شات EN/FA با RTL تأییدشده.
- فاز محلی: ۵٬۰۰۰ ورودی deep fuzz ✅ (۳۰۰ پیش‌فرض در تست عادی؛ ۱۰۰٬۰۰۰ در nightly).
- اسکن سکرت محلی ✅ — صفر مورد.

### شاهد CI (commit `d0ce306`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50751510276](https://github.com/khiyarusa/botforge-studio/actions/runs/50751510276)
  - Docs and repository checks ✅ + `repo_audit.mjs --check` ✅ (TODO/لایسنس/سکرت)
  - Format, lint, typecheck, test and build (Node) ✅ — ۱۸۴ تست TS (Vitest 5.1.2، صفر آسیب‌پذیری) + بودجه فرانت‌اند + اسکرین‌شات‌های EN/FA RTL با Chromium و آپلود artifact
  - Rust format, clippy and tests ✅ — ۶۰ تست Rust + export budget/benchmark
  - Generated Python/TypeScript/Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50751510224](https://github.com/khiyarusa/botforge-studio/actions/runs/50751510224)؛ نصب‌کننده NSIS و تست نصب تمیز سبز شد.
- Nightly fuzz workflow (`.github/workflows/nightly-fuzz.yml`) اضافه شد (اجرای زمان‌بندی‌شده ۱۰۰٬۰۰۰ ورودی؛ در push اجرا نمی‌شود).

### عمداً به مرحله بعد ماند
- اجرای واقعی nightly fuzz روی ۱۰۰٬۰۰۰ ورودی در GitHub Actions فقط با زمان‌بندی/دستی اجرا می‌شود (به‌صورت محلی ۵٬۰۰۰ ورودی و تست‌های عادی ۳۰۰ ورودی سبز شدند)، تست‌های pixel-diff تصویری (به‌جای assert محتوا/RTL/حجم PNG) و بنچمارک شروع سرد GUI ویندوز → مراحل بعد/چرخه‌های بعدی.

## مرحله ۲۱ — ظاهر و تجربه اسکرچ‌مانند (بسط نسخه ۲)

### کارهای انجام‌شده
- **سیستم بصری v2:** گردی ۱۶–۲۸px و سایه‌های کلی‌مورفیک در توکن‌های `@botforge/ui`، صیقل حالت تیره، فشردگی دکمه/کارت، حفظ کنتراست WCAG AA (تست‌های UI)، انیمیشن‌های snap-glow/lift/connect برای بلوک‌ها و حذف نویز اسپینر با `ProgressCreature`.
- **حس بلوک و بوم:** `canvas-feel.ts` (هم‌ترازی مغناطیسی خالص، `applyMagneticAlignment`، `tuneBlocklyMagnets` با `snapRadius=44`، `flashBlockConnection`، `visibleTopLevelIds` و `updateBlockCulling` با آستانه ۸۰/حاشیه ۵۲۰px/کش اندازه و اعمال sync قبل از paint)، اتصال به رویدادهای drag/wheel/pointerup/zoom/focus و جست‌وجوی بلوک‌های موجود با پرش (`existing-search.ts`)؛ مینی‌مپ و ابزارهای قدرتمند همچنان پشت Advanced ماندند.
- **صدا و ماسکوت:** `settings.gentleSounds` پیش‌فرض false + کلید Advanced با `playGentleSound` (Web Audio، throttle، swallow خطا، تست‌شده)؛ `MascotHost` با رویدادهای celebrate/hint/worry، کانفتی اولین خروجی فقط در صورت مجازبودن حرکت، dismissible و non-blocking؛ دکمه «گیر کردم» در ویرایشگر و رویداد worry از خطاهای اعتبارسنجی.
- **تور ۱۰ دقیقه اول:** `onboarding/onboarding.ts` + `FirstTenMinutes.tsx` + کارت خانه + اتصال App/EditorView/SimulatorPanel: قالب Welcome → تغییر نام (ذخیره واقعی پروژه) → خراب‌کردن امن متن خوش‌آمد (خطای `ir.field_empty`) → اصلاح یک‌کلیکی → شبیه‌سازی خودکار `/start` و نمایش پاسخ → بازکردن خروجی و ثبت completed؛ ذخیره هر قدم در `botforge.onboarding.v1`، ادامه از خانه و Skip.
- **شواهد:** ۱۴ اسکرین‌شات EN/FA روشن/تیره در `docs/screenshots/` با RTL/فارسی/PNG assert؛ `docs/usability/stage-21-usability.md` + گزارش walkthrough ۷/۷ قدم در ۵٫۹s؛ `docs/bench/drag-benchmark.json` (۱٬۰۰۰ بلوک: ۲۱ قابل‌مشاهده/۹۷۹ پنهان، میانه فریم ۱۶٫۷ms ≈۶۰fps، میانگین ۱۷٫۴ms/۵۷٫۴fps، handler ۰٫۲۶ms؛ ۵٬۰۰۰ بلوک: ۲۱/۴٬۹۷۹ پنهان، بارگذاری ۱۸٫۱s، کشیدن میانه ۱۷٫۳ms/میانگین ۲۴٫۷ms)؛ گام‌های CI لینوکس + ویندوز برای screenshot/walkthrough/benchmark و آپلود artifact؛ `BUGLOG.md` BL-006.
- **مستندات:** `BENCHMARKS.md`, `docs/usability/stage-21-usability.md`, `docs/20-ui-beauty-system.md`, `docs/21-guide-and-learning.md`, `docs/08-quality-no-bugs.md`, `docs/12-performance-and-ci.md`, `docs/18-risk-register.md`, `docs/24-release-checklist.md`, README/fa, CHANGELOG, DECISIONS.

### دروازه‌های محلی
- `pnpm format:check` ✅ / `pnpm lint` ✅ / `pnpm typecheck` ✅
- `pnpm test` ✅ — ۲۰۶ تست TS پاس: ۱۹۵ `apps/studio` (شامل ۱۱ تست جدید مرحله ۲۱ در ۸ فایل: onboarding، walkthrough UI، mascot/creature، sound، canvas/magnet/culling/search، settings، export event)، ۷ `@botforge/ui`، ۴ `@botforge/blocks`.
- `pnpm build` ✅ + `check_frontend_budgets.mjs` ✅ — ۵ chunk؛ JS gzip ۴۰۴٬۹۶۲ بایت (<۵۰۰KB)، ورودی ۹۳٬۲۳۹ (<۲۰۰KB)، CSS gzip ۱۹٬۷۲۱ (<۳۵KB)، بزرگ‌ترین chunk خام ۸۲۹٬۳۰۴ (<۱٬۲۰۰KB).
- `node scripts/screenshots/capture.mjs` ✅ — ۱۴ اسکرین‌شات EN/FA روشن/تیره، RTL و فارسی تأیید شد.
- `node scripts/usability/walkthrough.mjs` ✅ — ۷/۷ قدم، ۵٫۹s (۵٫۱s از اولین کلیک تا تکمیل تور).
- `node scripts/bench/drag_benchmark.mjs` ✅ — گیت میانه ۶۰fps پاس؛ اعداد و محدودیت رندرر نرم‌افزاری/بارگذاری ۵٬۰۰۰ بلوکی در `BENCHMARKS.md` منتشر شد.
- `node scripts/audit/repo_audit.mjs --check` ✅ / `pnpm audit --json` ✅ — ۰ آسیب‌پذیری و صفر سکرت؛ Rust دست‌نخورده (دروازه‌های Rust هسته همچنان ۶۰ تست).
- اسکن سکرت محلی ✅ — صفر مورد.

### شاهد CI (commit `54b322a`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50772223586](https://github.com/khiyarusa/botforge-studio/actions/runs/50772223586)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۲۰۶ تست TS + گیت بودجه (ورودی ۹۳٬۲۳۹ gzip، JS کل ۴۰۴٬۹۶۲، CSS ۱۹٬۷۲۱) + ۱۴ اسکرین‌شات EN/FA RTL + walkthrough (artifact) + drag benchmark ۱٬۰۰۰ بلوکی (artifact `stage21-evidence`)
  - Rust format, clippy and tests ✅ — ۶۰ تست Rust + export budgets (بدون تغییر Rust در این مرحله)
  - Generated Python/TypeScript/Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50772223719](https://github.com/khiyarusa/botforge-studio/actions/runs/50772223719)؛ نصب‌کننده NSIS و تست نصب تمیز سبز شد + walkthrough ویندوز ۷/۷ در ۲٫۷s و بنچمارک ویندوز: کشیدن ۱٬۰۰۰ بلوک میانگین ۱۶٫۸۶ms (~۵۹٫۳fps، میانه ۱۷٫۰ms، p95 ۱۷٫۳ms)، بارگذاری ۱٬۰۰۰ بلوک ۳٫۵۷s، بارگذاری ۵٬۰۰۰ بلوک ۷٫۶۲s و کشیدن ۵٬۰۰۰ بلوک میانگین ۱۶٫۵۳ms (~۶۰٫۵fps، p95 ۱۷٫۸ms)؛ artifact `stage21-windows-evidence` شامل `docs/bench/drag-benchmark-windows.json` و `docs/usability/walkthrough-report-windows.json`.
- CI artifactها: `ui-screenshots`، `stage21-evidence` و `stage21-windows-evidence`.

### عمداً به مرحله بعد ماند
- لپ‌تاپ فیزیکی میان‌رده ویندوز در دسترس این محیط نیست؛ بنچمارک روی Chromium headless نرم‌افزاری سرور ۲ هسته‌ای لینوکس و runner ویندوز CI (۴ هسته) اندازه‌گیری و هر دو منتشر شدند.
- بارگذاری اولیه ۵٬۰۰۰ بلوک در مرورگر بدون GPU ~۱۸s است چون Blockly اول همه SVGها را می‌سازد و culling بعد از آن اعمال می‌شود؛ کشیدن میانه ~۵۸fps است ولی پرش‌های موقت دارد. مجازی‌سازی کامل/بارگذاری تنبل برای مرحله ۲۶ (داده و مقیاس) ثبت شد.

## مرحله ۲۲ — آموزش زنده، مأموریت‌ها و گالری (بسط نسخه ۲)

### کارهای انجام‌شده
- **داده نسخه‌دار آموزش:** `fixtures/tutorials/tutorials.v1.json` (فرمت `botforge.tutorials`، نسخه ۱) با ۶ درس، ۳ مأموریت (Hello 30 XP/Hello Star، Button 40 XP/Button Builder، Shop 50 XP/Tiny Shopkeeper) و ۲۲ ربات گالری با متن‌های EN/FA، دستور/پاسخ مورد انتظار و مراحل wait/adapt؛ `tutorial-model.ts` (resolver/build تور گالری/مأموریت) و `quest-progress.ts` (نرمال‌سازی، clamp، XP/نشان یک‌بار، سطح، ذخیره `botforge.quest-progress.v1`). `lessons.ts` اکنون از تعریف JSON می‌خواند.
- **تور تعاملی زنده:** `QuestCoach.tsx` با برجسته‌سازی UI واقعی (`data-tour` روی workspace/simulator/block-search/validation/export/toolbar)، انتظار برای رویداد واقعی شبیه‌ساز/بوم، واکنش به دستور یا بلوک اشتباه، دکمه «خودت انجامش بده» و Skip؛ اتصال `SimulatorPanel` (رویداد `botforge:simulator-action` و auto-run با command دلخواه) و `EditorView` (رویداد `botforge:workspace-action`، `QuestCoach`، داده‌های تور).
- **راهنمای موقعیتی ماسکوت:** `errors/contextual-hints.ts` + `MascotHost` با اقدام یک‌کلیکی برای missing_event، missing_input (ساخت و اتصال بلوک کمکی مناسب سوکت، شامل list/table)، فیلد خالی/نامعتبر (مثل `/start`)، disconnected (پرش) و اتصال اشتباه (افزودن بلوک سازگار)؛ پاک‌شدن خودکار بعد از سالم‌شدن پروژه.
- **گالری و قالب‌ها:** `ExamplesView` با ۲۲ ربات، دکمه‌های Try و Remix و تور همراه؛ سه قالب جدید `admin-console`، `poll-maker`، `feedback-box` در `fixtures/templates/`، `templates.ts` و TemplatesView؛ همه در تست Rust سه‌زبانه اعتبارسنجی/خروجی می‌شوند.
- **شواهد:** `TutorialsEN.test.tsx` و `TutorialsFA.test.tsx` همه ۶ درس + ۳ مأموریت + ۲۲ تور گالری را در UI واقعی هر دو زبان کامل می‌کنند (۶۲ اجرای کامل، RTL فارسی تأیید)؛ `QuestFlow.test.tsx` (۶ تست: اقدام واقعی/adapt/assist/راهنمای موقعیتی/Remix)؛ `tutorials.test.ts` (۵ تست: داده، شبیه‌سازی همه دستورها، قالب‌های جدید، پیشرفت، hint planها)؛ ۱۸ اسکرین‌شات EN/FA روشن/تیره در `docs/screenshots/`؛ `docs/usability/stage-22-beginner.md` + گزارش `stage-22-beginner-report.json` (EN: 3.40s کل/1.22s مأموریت؛ FA RTL: 3.70s/1.51s)؛ گام‌های CI لینوکس/ویندوز برای walkthrough زمان‌دار و artifact `stage22-evidence`؛ `BUGLOG.md` BL-007.
- **مستندات:** `docs/07-tutorials.md`, `docs/21-guide-and-learning.md`, `docs/08-quality-no-bugs.md`, `docs/12-performance-and-ci.md`, `docs/18-risk-register.md`, `docs/24-release-checklist.md`, `docs/usability/stage-22-beginner.md`, `BENCHMARKS.md`, README/fa, CHANGELOG, DECISIONS.

### دروازه‌های محلی
- `pnpm format:check` ✅ / `pnpm lint` ✅ / `pnpm typecheck` ✅
- `pnpm test` ✅ — ۲۱۹ تست TS (۲۰۸ `apps/studio` شامل ۱۳ تست جدید مرحله ۲۲؛ ۷ UI؛ ۴ blocks).
- `pnpm build` ✅ + `check_frontend_budgets.mjs` ✅ — ۵ chunk؛ JS gzip ۴۱۸٬۴۹۷ (<۵۰۰KB)، ورودی ۱۰۴٬۳۷۸ (<۲۰۰KB)، CSS gzip ۲۰٬۳۱۹ (<۳۵KB)، بزرگ‌ترین chunk خام ۸۲۹٬۳۰۴ (<۱٬۲۰۰KB).
- `node scripts/screenshots/capture.mjs` ✅ — ۱۸ اسکرین‌شات EN/FA روشن/تیره، RTL/فارسی تأیید شد.
- `node scripts/usability/quest_walkthrough.mjs` ✅ — EN 3.40s (1.22s مأموریت) و FA RTL 3.70s (1.51s)، هر دو زیر ۱۰ دقیقه.
- `cargo fmt --all -- --check` / `cargo clippy` / `cargo test` هسته ✅ — ۶۰ تست Rust شامل اعتبارسنجی/خروجی سه‌زبانه همه ۲۲ قالب جدید.
- `node scripts/audit/repo_audit.mjs --check` ✅ / `pnpm audit --json` ✅ — ۰ آسیب‌پذیری.
- اسکن سکرت محلی ✅ — صفر مورد.

### شاهد CI (commit `f0a781f`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50788476805](https://github.com/khiyarusa/botforge-studio/actions/runs/50788476805)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۲۱۹ تست TS (شامل ۳۱ تور × ۲ زبان end-to-end در UI)، گیت بودجه (ورودی ۱۰۴٬۳۷۸ gzip، JS کل ۴۱۸٬۴۹۷، CSS ۲۰٬۳۱۹)، ۱۸ اسکرین‌شات EN/FA RTL، walkthrough زمان‌دار EN/FA و artifact `stage22-evidence`
  - Rust format, clippy and tests ✅ — ۶۰ تست Rust شامل اعتبارسنجی/خروجی سه‌زبانه همه ۲۲ قالب (از جمله سه قالب جدید)
  - Generated Python/TypeScript/Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50788476897](https://github.com/khiyarusa/botforge-studio/actions/runs/50788476897)؛ نصب‌کننده NSIS و تست نصب تمیز سبز + walkthrough زمان‌دار ویندوز: EN ۲٫۰۴s کل (۰٫۵۱s مأموریت)، FA RTL ۱٫۹۸s کل (۰٫۵۰s مأموریت)؛ artifact `stage22-windows-evidence` شامل `docs/usability/stage-22-beginner-report-windows.json`.

### عمداً به مرحله بعد ماند
- ترجمه جامعه/بازخورد ترجمه درون‌برنامه‌ای و تورهای تصویری human-recorded به مرحله ۲۷ (دسترسی‌پذیری/i18n) موکول شد؛ در این مرحله JSON نسخه‌دار EN/FA + تست برابری locale و walkthrough EN/FA فراهم شد.
- benchmarkهای پایدارتر بارگذاری ۵٬۰۰۰ بلوکی (مجازی‌سازی کامل) همچنان به مرحله ۲۶ موکول است.

## مرحله ۲۳ — انعطاف معماری، SDK افزونه نسخه ۲، CLI و واردکننده‌ها (بسط نسخه ۲)

### کارهای انجام‌شده
- **Plugin SDK v2:** `packages/blocks/src/plugins.ts` با `botforge.plugin.v2` کنار v1 (هشدار منسوخ‌شدن)، ماکروهای مقدار (`output` + عبارت هسته)، پوسته‌های امن با بررسی کنتراست WCAG AA، بسته‌های آموزشی EN/FA، اجبار دسترسی `network`، امضای ECDSA P-256 و `verifyPluginSignature`/`canonicalPluginPayload`؛ نمونه امضاشده `fixtures/packs/example-plugin-v2.json`؛ UI تأیید دسترسی/امضا/هشدار v1 در `PackManagerDialog`، انتخاب پوسته افزونه در Advanced و نمایش بسته‌های آموزشی در LearnView؛ تست خروجی سه‌زبانه نمونه گسترش‌یافته در Rust؛ سند `docs/plugin-sdk-v2.md`.
- **IR/پروژه:** تست golden `crates/ir/tests/migrations.rs` (v0→latest مطابق فایل expected و کدهای خطای نسخه)، فیکسچر `fixtures/project/v2-database.botforge` و `welcome-tests.botforge`، تست مهاجرت v1/v2 در `project-file.test.ts`.
- **CLI بدون رابط:** `scripts/cli/botforge.mjs` + `apps/studio/src/cli/main.ts` برای validate/simulate/test/export با JSON/exit code و مسیرهای cwd-محور؛ باینری Rust `crates/core/src/bin/botforge-core-cli.rs` برای export با همان توابع هسته؛ تست `crates/core/tests/cli_conformance.rs` برابری بایت‌به‌بایت با GUI در سه زبان؛ smoke در CI لینوکس/ویندوز؛ `cli.test.ts`.
- **واردکننده‌ها:** `importers/botfather.ts`، `importers/aiogram.ts` (بهترین‌تلاش regex بدون اجرا) و `importers/template-zip.ts` (پارس دستی ZIP + fflate با محدودیت‌ها/مسیر امن/اسکن `scanSharedText`)؛ دیالوگ `ImportersDialog` از صفحه پروژه جدید؛ تست‌های ماژول و UI.
- **فضای کاری چندپروژه‌ای:** تب‌های ماندگار `workspace/tabs.ts` + `WorkspaceTabs.tsx` در App/Editor؛ کتابخانه بلوک مشترک `workspace/libraries.ts` + `LibraryDialog.tsx` برای ذخیره/درج/حذف دسته بلوک و کپی واقعی بین پروژه‌ها؛ تست‌های ماژول/UI.
- **شواهد:** ۲۴ اسکرین‌شات EN/FA روشن/تیره (شامل صفحه پروژه جدید، پنجره واردکردن و کتابخانه مشترک)؛ ۲۴۲ تست TS و ۶۶ تست Rust؛ باندل ۵ chunk با ورودی ۱۱۷٬۴۰۷ gzip، JS کل ۴۳۵٬۰۸۳ gzip، CSS ۲۰٬۷۳۵ gzip؛ `BUGLOG.md` BL-008/009؛ مستندات `docs/plugin-sdk-v2.md`، `docs/31-flexibility-cli-importers.md`، docs/15، docs/07، docs/08، docs/12، docs/18، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS.

### دروازه‌های محلی
- `pnpm format:check` ✅ / `pnpm lint` ✅ / `pnpm typecheck` ✅
- `pnpm test` ✅ — ۲۴۲ تست TS (۲۳۱ `apps/studio`، ۷ UI، ۴ blocks).
- `pnpm build` ✅ + `check_frontend_budgets.mjs` ✅ — ۵ chunk؛ JS gzip ۴۳۵٬۰۸۳ (<۵۰۰KB)، ورودی ۱۱۷٬۴۰۷ (<۲۰۰KB)، CSS gzip ۲۰٬۷۳۵ (<۳۵KB)، بزرگ‌ترین chunk خام ۸۲۹٬۳۰۴ (<۱٬۲۰۰KB).
- `cargo fmt --all -- --check` / `cargo clippy` / `cargo test` کریت‌های هسته ✅ — ۶۶ تست Rust شامل `cli_conformance`، خروجی نمونه SDK v2 و golden migrations.
- CLI محلی ✅ — `pnpm cli -- validate/simulate/test/export`؛ export سه زبان با باینری Rust و مقایسه بایت‌به‌بایت در تست Rust.
- `node scripts/screenshots/capture.mjs` ✅ — ۲۴ اسکرین‌شات EN/FA روشن/تیره با RTL تأییدشده.
- `node scripts/audit/repo_audit.mjs --check` ✅ / `pnpm audit --json` ✅ — ۰ آسیب‌پذیری (fflate 0.8.2 MIT).
- اسکن سکرت محلی ✅ — صفر مورد.

### شاهد CI (commit `32e3d6b` شامل رفع CLI smoke ویندوز)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50812643909](https://github.com/khiyarusa/botforge-studio/actions/runs/50812643909)
  - Docs and repository checks ✅
  - Format, lint, typecheck, test and build (Node) ✅ — ۲۴۲ تست TS + بودجه فرانت‌اند + CLI smoke (validate/simulate/test) + ۲۴ اسکرین‌شات EN/FA RTL
  - Rust format, clippy and tests ✅ — ۶۶ تست Rust شامل `cli_conformance` (خروجی بایت‌به‌بایت CLI/GUI)، `migrations` golden و خروجی نمونه SDK v2؛ Export budgets ✅
  - Generated Python/TypeScript/Rust export checks ✅
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50812643908](https://github.com/khiyarusa/botforge-studio/actions/runs/50812643908)؛ CLI smoke ویندوز (با `MSYS_NO_PATHCONV=1` تا Git Bash مسیر `/start` را عوض نکند)، نصب‌کننده NSIS و تست نصب تمیز، benchmark/walkthroughهای ویندوز و artifactها سبز شدند. (اجرای قبلی ۵۰۸۱۰۵۲۳۹۲۵ فقط در CLI smoke ویندوز به‌خاطر تبدیل مسیر Git Bash شکست خورد و با همین اصلاح سبز شد.)

### عمداً به مرحله بعد ماند
- CLI فعلی برای export به باینری Rust نیاز دارد (در صورت نبود با Cargo ساخته می‌شود)؛ بسته‌بندی باینری CLI کنار نصب‌کننده در مرحله ۲۹ (انتشار ۲٫۰) برنامه‌ریزی شد.
- SDK v2 فعلاً امضای ECDSA را با کلیدهای عمومی ثابت در برنامه بررسی می‌کند؛ مدیریت/چرخش کلیدهای ناشر و UI مدیریت اعتماد در بازارچه مرحله ۲۸ تکمیل می‌شود.

## مرحله ۲۴ — ارتقای موتور منطق، ماشین حالت، async و اعتبارسنجی (بسط نسخه ۲)

### کارهای انجام‌شده
- **طراح بصری ماشین حالت:** `statemachine/model.ts` (تعریف حالت/گذار/ویرایش امن، نرمال‌سازی، کامپایل به IR با متغیر `__sm_state` و گاردهای `logic_if`) + `components/StateMachineDesigner.tsx` (بوم SVG، فرم حالت‌ها/پاسخ/متغیر/گذارها، تریگر شروع، حالت آغازین، تبدیل به بلوک با snapshot تاریخچه)؛ ذخیره اختیاری `stateMachine` در فایل پروژه نسخه ۳؛ دکمه نوار ابزار و تست هم‌ارزی شبیه‌ساز با نسخه بلوکی روی فیکسچر `fixtures/statemachine/welcome-flow.json`.
- **بلوک‌های خطا/پایداری:** `try_catch`، `retry_backoff`، `fallback_reply`، `dead_letter` در کاتالوگ TS، مدل/اعتبارسنج Rust (`ALL_BLOCK_TYPES`/`block_spec`)، شبیه‌ساز، هر سه خروجی و وثیقه‌های EN/FA؛ مدیریت `_last_error`/`lastError`/`last_error` با ریست در هر پیام و `finally` برای قفل.
- **بلوک‌های async و سفر در زمان:** `delay_ms`، `schedule_job`، `rate_limit`، `debounce`، `per_user_lock` با `virtualNow` در وضعیت شبیه‌ساز، گزینه `virtualTime`، بخش Time travel در `SimulatorPanel` (+۱ ثانیه/+۱ دقیقه/خطای آخر) و `--time` در CLI؛ کلیدهای `job:<n>`/`rate:<key>`/`debounce:<key>`/`lock:<name>:<user>`/`dead_letter:<n>` در جدول‌ها با رفتار یکسان در سه زبان (مرز پنجره rate شامل `>=`).
- **تست و سناریو:** `assert_condition`؛ `ScenarioStep` با `expectError`/`button` اختیاری سازگار با فایل‌های قدیمی، پنل سناریو با فیلدهای خطای مورد انتظار/payload دکمه و «اجرای همه سناریوها» + خلاصه؛ تست‌های تولیدی کنار کد در هر سه زبان همچنان تولید می‌شوند.
- **اعتبارسنجی داده:** `regex_matches` (الگوی نامعتبر امن false)، `text_sanitize` و `text_mask` با توابع خالص `learning/validation-blocks.ts`؛ دیالوگ `ValidationToolboxDialog` (پیش‌فرض‌های regex، پاک‌سازی و ماسک با خروجی زنده) در نوار ابزار با EN/FA.
- **برابری خروجی و شواهد:** `fixtures/ir/stage24-logic.json` شامل همه ۱۳ بلوک جدید؛ تست Python تولید+اجرای رفتاری+۷ unittest، تست‌های تولید TS/Rust؛ typecheck سخت‌گیرانه TS تولیدشده و `cargo clippy --all-targets -D warnings` روی Rust تولیدشده محلی سبز؛ `fixtures/tutorials/stage24-snippets.json` (نمونه آموزشی EN/FA هر ۱۳ بلوک) و تست پوشش یادگیری؛ ۳۰ اسکرین‌شات EN/FA شامل ماشین حالت، جعبه اعتبارسنجی و سفر در زمان؛ ارتقای امنیتی `fflate` به ۰٫۸٫۳ (صفر آسیب‌پذیری)؛ `docs/32-logic-engine.md` و به‌روزرسانی docs/03، docs/07، docs/08، docs/11، docs/12، docs/18، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، BUGLOG (BL-010..012).

### دروازه‌های محلی
- `pnpm format:check` ✅ / `pnpm lint` ✅ / `pnpm typecheck` ✅
- تست‌ها ✅ — **۲۶۱ تست TS** (۲۵۰ استودیو در ۶۲ فایل، ۷ UI، ۴ blocks) و **۶۹ تست Rust** (شامل `stage_24_logic_blocks_generate_and_run_in_python`، تولید TS/Rust، `cli_conformance`، golden migrationها و schema پوشش ۱۱۷ بلوک).
- `pnpm build` ✅ + `check_frontend_budgets.mjs` ✅ — ۵ chunk؛ JS gzip **۴۴۵٬۹۹۱** (<۵۰۰KB)، ورودی **۱۲۴٬۲۸۷** (<۲۰۰KB)، CSS **۲۱٬۴۱۳** (<۳۵KB)، بزرگ‌ترین chunk خام ۸۲۹٬۳۰۴ (<۱٬۲۰۰KB).
- خروجی‌ها ✅ — Python: اسکریپت رفتاری و ۷ تست unittest پاس؛ TypeScript: `tsc --noEmit -p tsconfig.json` و ۷ تست `node:test` پاس؛ Rust: `cargo clippy --all-targets -- -D warnings` و ۶ تست پاس.
- `cargo fmt --all -- --check` ✅ / `cargo clippy` کریت‌های هسته/IR/export/codegen ✅ / `cargo test` ۶۹ تست ✅.
- `node scripts/screenshots/capture.mjs` ✅ — **۳۰** اسکرین‌شات EN/FA روشن/تیره با RTL/فارسی تأییدشده؛ مجموع **۹٬۲۹۶٬۴۴۰** بایت.
- `node scripts/audit/repo_audit.mjs --check` ✅ / `pnpm audit --json` ✅ — ۰ آسیب‌پذیری (fflate 0.8.3).
- CLI محلی ✅ — `simulate --input /logic` (خطای گرفته‌شده + dead-letter) و `simulate --input /async --time 250 --expect "Async done"` با `virtualTime=251`.

### شاهد CI (commit `80abd53`)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50834480318](https://github.com/khiyarusa/botforge-studio/actions/runs/50834480318)
  - Docs and repository checks ✅ — repo audit/سکرت/لایسنس سبز
  - Format, lint, typecheck, test and build (Node) ✅ — ۲۶۱ تست TS (۲۵۰ استودیو/۷ UI/۴ blocks) + بودجه فرانت‌اند (ورودی ۱۲۴٬۲۸۷ gzip، JS کل ۴۴۵٬۹۹۱، CSS ۲۱٬۴۱۳) + CLI smoke + ۳۰ اسکرین‌شات EN/FA RTL
  - Rust format, clippy and tests ✅ — ۶۹ تست Rust شامل اجرای رفتاری خروجی Python مرحله ۲۴، تولید TS/Rust، `cli_conformance`، golden migration و پوشش ۱۱۷ بلوک؛ Export budgets ✅
  - Generated Python/TypeScript/Rust export checks ✅ — نمونه‌های طلایی و بررسی‌های خروجی سه زبان
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50834480151](https://github.com/khiyarusa/botforge-studio/actions/runs/50834480151)؛ ساخت فرانت‌اند/CLI smoke، benchmark/walkthroughهای ویندوز، ساخت نصب‌کننده NSIS و تست نصب تمیز و artifactها سبز شدند.

### عمداً به مرحله بعد ماند
- گذارهای زمان‌دار/تایم‌اوت حالت‌ها، ورودی آزاد به‌جای متن دقیق و middleware pipeline (محدوده پیشرفته docs/11) در مرحله بعد یا hardening بررسی می‌شود؛ `job:`/`dead_letter:` فعلاً ردیف‌های جدول بدون worker/پاک‌سازی خودکار هستند و در مرحله ۲۵/۲۶ (runtime hardening/داده و مقیاس) به صف/پاک‌سازی/مقیاس می‌رسند.
- محدودسازی زمانی regex برای الگوهای پیچیده کاربر (ReDoS) به‌عنوان ریسک ثبت شد؛ در این مرحله طول الگو محدود و خطای نامعتبر امن است.

## خلاصه نقطه عطف — پایان مرحله ۲۴ (مراحل ۲۰ تا ۲۴)

- **۲۰ — مدیریت باگ و ممیزی:** BUGLOG، کاتالوگ خطای EN/FA با اصلاح یک‌کلیکی، ژورنال اتمیک ذخیره و خروجی، گزارش کرش ناشناس اختیاری، فازینگ قطعی + nightly 100k و اسکرین‌شات RTL؛ پایه اعتماد v2.
- **۲۱ — ظاهر اسکرچ‌مانند:** کلی‌مورفیسم، مغناطیس/culling بوم (۱٬۰۰۰ بلوک میانگین ~۱۶٫۷ms محلی و ۱۶٫۸ms ویندوز)، صداهای ملایم اختیاری، ماسکوت و تور onboarding قابل ادامه؛ گیت‌های walkthrough و benchmark در CI لینوکس/ویندوز.
- **۲۲ — آموزش زنده و گالری:** داده نسخه‌دار EN/FA (۶ درس + ۳ مأموریت + ۲۲ ربات)، تورهای تعاملی با انتظار برای اقدام واقعی و سازگاری، ۳۱ تور × ۲ زبان در تست UI، walkthrough EN/FA ~۳–۴ ثانیه، پیشرفت/XP/نشان.
- **۲۳ — انعطاف معماری:** Plugin SDK v2 با امضای ECDSA/پوسته/دسترسی network، CLI بدون رابط با خروجی بایت‌به‌بایت برابر GUI در سه زبان، واردکننده‌های BotFather/aiogram/ZIP با اسکن امنیتی، تب‌های چندپروژه‌ای و کتابخانه بلوک مشترک، golden migrationهای IR/پروژه.
- **۲۴ — موتور منطق:** طراح بصری ماشین حالت با کامپایل به همان IR و تست هم‌ارزی، ۱۳ بلوک جدید خطا/async/تست/اعتبارسنجی با متن EN/FA و نمونه آموزشی، سفر در زمان شبیه‌ساز و CLI، سناریوی خطا/دکمه و اجرای همه، جعبه اعتبارسنجی زنده، برابری کامل خروجی سه زبان.
- **تراز فعلی:** ۸ مرحله از ۹ مرحله بسط v2 (۲۰ تا ۲۸) انجام شده؛ ۱۱۷ بلوک، ۳ زبان خروجی، ۲۶۱ تست TS + ۶۹ تست Rust، ۳۰ اسکرین‌شات EN/FA، صفر آسیب‌پذیری شناخته‌شده. مرحله بعد: **۲۵ — برابری خروجی و سخت‌سازی runtime** (سناریوهای هم‌ارزی گسترده، بار ۱k/10k، graceful shutdown، failover وب‌هوک/پولینگ، idempotency، چرخش سکرت، SBOM/اسکن آسیب‌پذیری).

## مرحله ۲۵ — برابری خروجی و سخت‌سازی runtime (بسط نسخه ۲)

### کارهای انجام‌شده
- **مجموعه هم‌ارزی ۲۴۰ برنامه‌ای:** `scripts/behavior/build_conformance.mjs` فیکسچرهای `fixtures/ir/conformance-suite.json` (۲۴۶۰ بلوک/۲۴۰ برنامه در ۸ خانواده)، `fixtures/behavior/conformance-scenario.json` (۲۴۰ گام) و `conformance-expected.json` (خروجی شبیه‌ساز) را قطعی می‌سازد؛ `apps/studio/src/simulator/conformance.test.ts` خروجی شبیه‌ساز را با expected مقایسه می‌کند؛ `scripts/behavior/run_simulator_scenario.mjs` و `check_conformance_suite.mjs` برابری کامل شبیه‌ساز + Python + TypeScript + Rust را بررسی می‌کنند؛ `examples/{python,typescript,rust}/conformance` و `scripts/behavior/conformance_runner` اضافه شدند و گام CI در `rust-export` قرار گرفت.
- **تست بار و backpressure:** `scripts/bench/load_test_bots.mjs` + `load_python.py` + `load_ts.mjs` + `load_rust_runner` برای ۱٬۰۰۰ و ۱۰٬۰۰۰ به‌روزرسانی `/start` با گزارش `docs/bench/load-report.json` (زمان/CPU/RSS) و گام CI + artifact `load-report` + بودجه ۱۰s/۶۰s؛ `BOTFORGE_QUEUE_MAX` (پیش‌فرض ۱۰۰۰۰) با `LLEN`/`queue.backpressure` و پردازش مستقیم در سه زبان؛ تست `scripts/behavior/check_queue_backpressure.py` با سرور RESP ساختگی (dedupe/FIFO/سقف/fallback) در CI Python job.
- **سخت‌سازی runtime در سه آداپتور:** `BOTFORGE_TRANSPORT` + `resolve_transport`/`resolveTransport`، fallback وب‌هوک→پولینگ با `transport.failover`، خاموشی ملایم SIGINT/SIGTERM (`bot.shutdown`/`ctrl_c`)، کش محدود ۴۰۹۶ ورودی/TTL ۲۴ساعت (`update.duplicate`)؛ افزودن `tokio/signal` و `webhooks-axum` و ری‌اکسپورت `resolve_transport`؛ `BOTFORGE_QUEUE_MAX`/`BOTFORGE_TRANSPORT` در `.env.example`.
- **رژیم وابستگی و زنجیره تأمین:** `requirements.lock` پین‌شده (۱۸ بسته) کنار `requirements.txt` حداقلی؛ `package-lock.json` v3 و پین دقیق TS؛ ۸ قالب `Cargo.lock` متناسب با rusqlite/reqwest/regex و سبز با `--locked`؛ `sbom.cdx.json` (CycloneDX 1.5) در همه خروجی‌ها؛ Dockerfileهای lock-aware؛ ارتقای `rusqlite` 0.44 (`libsqlite3-sys` 0.41 برای رفع RUSTSEC-2026-0459)؛ اسکریپت‌های `scripts/audit/check_template_supply_chain.mjs` و `osv_scan.mjs` (گزارش `docs/bench/osv-scan-report.json`: ۲۹۲ کامپوننت/۳۶ SBOM، ۰ آسیب‌پذیری اقدام‌پذیر، ۲ advisory informational برای chrono/proc-macro-error2 تزریقی) و گام CI در `docs` job؛ `crates/core/tests/capability_matrix.rs` برای جلوگیری از حذف خاموش بلوک‌ها.
- **مستندات:** `docs/33-runtime-hardening.md` (راهنمای چرخش راز EN/FA + runtime + supply chain)، به‌روزرسانی docs/04، docs/08، docs/09، docs/12، docs/14، docs/17، docs/18، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، BUGLOG (BL-013..016).

### دروازه‌های محلی
- هم‌ارزی ✅ — `check_conformance_suite.mjs`: ۲۴۰ برنامه روی شبیه‌ساز + Python + TypeScript + Rust کاملاً یکسان؛ تست‌های تولیدی: Python ۲۴۳، TypeScript ۲۴۳، Rust ۲۴۲ پاس؛ `cargo test --manifest-path examples/rust/conformance/Cargo.toml` پاس.
- صف/backpressure ✅ — `check_queue_backpressure.py` (dedupe/FIFO/سقف ۲/آزادسازی/fallback قطعی) و خروجی `queue.backpressure`.
- بار ✅ — `load_test_bots.mjs`: Python 1k ۱٫۵۰ms/20.5MB و 10k ۲۹٫۸۷ms/20.7MB؛ TypeScript 1k ۲٫۲۳ms/76.7MB و 10k ۳۸٫۴۶ms/75.6MB؛ Rust 1k ۱٫۴۲ms/3.46MB و 10k ۱۴٫۱۷ms/3.47MB (جزئیات در BENCHMARKS).
- زنجیره تأمین ✅ — `check_template_supply_chain.mjs` برای ۳۶ مثال؛ OSV ۰ آسیب‌پذیری اقدام‌پذیر؛ `cargo check --locked` روی conformance/welcome-single/score-game/ai-assistant سبز؛ تست‌های committed examples سه زبان سبز.
- `cargo fmt --all -- --check` ✅ / `cargo clippy` کریت‌ها ✅ / `cargo test` **۷۳ تست Rust** ✅ (شامل `capability_matrix`، تست‌های تولید هر سه زبان و committed examples؛ `examples/rust/conformance` هم ۲۴۲ تست + clippy `-D warnings` پاس).
- `pnpm format:check` ✅ / `pnpm lint` ✅ / `pnpm typecheck` ✅ / تست‌ها ✅ — **۲۶۲ تست TS** (۲۵۱ استودیو در ۶۳ فایل، ۷ UI، ۴ blocks؛ کل استودیو ۵۰۱٫۸s روی ۲ هسته).
- `pnpm build` ✅ + `check_frontend_budgets.mjs` ✅ — ۵ chunk؛ JS gzip ۴۴۵٬۹۹۱، ورودی ۱۲۴٬۲۸۷، CSS ۲۱٬۴۱۳، بزرگ‌ترین خام ۸۲۹٬۳۰۴ (بدون تغییر UI).
- خروجی‌های نمونه: همه ۱۲ پروژه Python تولیدی unittest پاس؛ TypeScript conformance/welcome-single/score-game/ai-assistant/game2d-demo/welcome-multi با `tsc --strict` پاس؛ Rust conformance/welcome-single/score-game/ai-assistant با `cargo check --locked` پاس.
- `node scripts/audit/repo_audit.mjs --check` ✅ / `pnpm audit --json` ✅ — ۰ آسیب‌پذیری.
- اسکرین‌شات‌ها: هیچ صفحه UI در این مرحله تغییر نکرد؛ همان ۳۰ اسکرین‌شات EN/FA RTL در CI سبز است.

### شاهد CI (commit `5afb06a` شامل رفع ردیابی Cargo.lockها)
- CI (`.github/workflows/ci.yml`): ✅ سبز — [run 50864279150](https://github.com/khiyarusa/botforge-studio/actions/runs/50864279150)
  - Docs and repository checks ✅ — repo audit/سکرت/لایسنس + `check_template_supply_chain` (۳۶ مثال) + اسکن OSV (`docs/bench/osv-scan-report.json`، ۲۹۲ کامپوننت، ۰ آسیب‌پذیری اقدام‌پذیر)
  - Format, lint, typecheck, test and build (Node) ✅ — ۲۶۲ تست TS + بودجه فرانت‌اند + CLI smoke + ۳۰ اسکرین‌شات EN/FA RTL
  - Rust format, clippy and tests ✅ — ۷۳ تست Rust شامل `capability_matrix` و committed examples با `--locked`؛ Export budgets ✅
  - Generated Python/TypeScript/Rust export checks ✅ — تست‌های همه نمونه‌ها، conformance ۲۴۰ برنامه‌ای روی سه زبان، تست بار ۱k/10k و artifact `load-report`
- Windows build (`.github/workflows/windows-build.yml`): ✅ سبز — [run 50864279306](https://github.com/khiyarusa/botforge-studio/actions/runs/50864279306)؛ ساخت/CLI smoke/benchmark/walkthrough/NSIS و نصب تمیز سبز.
- اجرای اولیه CI (۵۰۸۶۲۴۱۲۶۲۷) به‌خاطر ignore بودن `examples/rust/**/Cargo.lock` شکست خورد؛ قاعده ignore حذف، همه lockfileها کامیت و در `5afb06a` سبز شد.

### عمداً به مرحله بعد ماند
- تست بار شبکه‌ای/چندپروسه‌ای با Redis واقعی و بار تلگرام واقعی (نیاز سرویس/توکن) به CI/محیط استقرار موکول است؛ در این مرحله بار درون‌پروسه‌ای Logic و صف با سرور RESP ساختگی سنجیده شد.
- دو advisory «unmaintained» تزریقی (chrono/proc-macro-error2 از teloxide) در گزارش OSV به‌صورت informational ثبت شد؛ جایگزینی teloxide در محدوده این مرحله نبود.

## مرحله ۲۶ — داده، مقیاس و چند ربات (بسط نسخه ۲)

### کارهای انجام‌شده
- **MySQL و طراح مهاجرت:** موتور `mysql` در TS/Rust/DB designer/`database.rs` (نوع‌ها، AUTO_INCREMENT، ENGINE=InnoDB، RENAME TABLE)؛ `database/migration-designer.ts` (diff زنده، تحلیل امن/مخرب، rollback معکوس، seed SQL برای سه موتور، حفظ داده نمونه هنگام rename)؛ بخش Migration designer در `DatabaseDesigner` (پیش‌نمایش تغییرات، وضعیت برگشت، دکمه برگشت آخرین مهاجرت، SQL داده اولیه/کپی، تاریخچه با نشان امنیت)؛ `rollback`/`rollbackSafe` در مدل TS/Rust؛ `seeds/seed.sql` در هر سه خروجی؛ فیکسچر `stage26-mysql.json` و تست‌های round-trip.
- **پشتیبان/بازیابی رمزگذاری‌شده:** `backup/backup.ts` (AES-256-GCM/PBKDF2-SHA256، پاکت `botforge.backup.v1`، جمع‌آوری/بازیابی merge/replace، زمان‌بندی و نگهداری ۳ پشتیبان، `runRestoreDrill`)؛ `backup/bot-backup.ts` (دانلود/بازیابی/رمزگذاری داده ربات)؛ `BackupCenterDialog` در نوار ابزار + Advanced؛ endpoint امن `POST /admin/api/restore` و `restore_backup_json`/`restoreBackupJson` در سه زبان + تست‌های تولیدی؛ ورودی فایل/دکمه بازیابی و کارت‌های آنالیتیکس در `/admin`؛ اجرای خودکار پشتیبان موعددار در App؛ اسکریپت/فیکسچر `scripts/audit/restore_drill.mjs` + `fixtures/backup/restore-drill.backup.json` و سند `docs/restore-drill.md`.
- **چند ربات و گاوصندوق:** `multibot/profiles.ts` + `BotProfilesDialog` (پروفایل‌های چند ربات، اعتبارسنجی env/HTTPS، فعال‌سازی، ذخیره متادیتا در `botforge.bot-profiles.v1`)؛ فرمان‌های Tauri `bot_secret_save/load/has/delete` با keyring سیستم‌عامل (`projectId:profileId`) و تست خالص اعتبار حساب؛ تست‌های UI/ماک تضمین می‌کنند راز در localStorage/پروژه نیست؛ کتابخانه بلوک مشترک/تب‌ها حفظ شد.
- **آنالیتیکس و داشبورد:** ۵ بلوک جدید (`analytics_track`, `analytics_funnel`, `analytics_count`, `analytics_dau`, `analytics_error_rate`) با متن EN/FA، سند و نمونه `fixtures/tutorials/stage26-snippets.json`؛ `analytics/model.ts` (هش FNV-1a، رویداد/قیف/DAU/نرخ خطا، خلاصه از بکاپ)؛ شبیه‌ساز با `updatesCount`/`errorsCount` و جدول‌های تحلیلی؛ خروجی‌های سه زبان با `analyticsSummary`/`analytics_summary` در `/admin/api/stats` و کارت‌های `/admin`؛ `AnalyticsDashboardDialog` استودیو با داده نمونه/JSON بکاپ و نمودارها؛ فیکسچر `stage26-analytics.json` و تست‌های Python behavior/TS/Rust.
- **مستندات:** `docs/34-data-scale-multibot.md`، `docs/restore-drill.md`، به‌روزرسانی docs/03، docs/04، docs/05، docs/08، docs/09، docs/12، docs/14، docs/17، docs/18، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، BUGLOG (BL-017)، PROGRESS.

### دروازه‌های محلی
- تست‌های واحد جدید ✅ — analytics/model، backup، profiles/keychain، migration-roundtrip، dialogها EN/FA، engine analytics؛ **۲۸۲ تست TS** (۲۷۱ استودیو + ۷ UI + ۴ blocks، ۶۹ فایل استودیو).
- تست‌های Rust ✅ — **۷۷ تست** (`cargo test --workspace --exclude botforge-studio`) شامل MySQL/seed round-trip، analytics Python behavior، TS/Rust codegen و capability matrix با فیکسچرهای مرحله ۲۶؛ `cargo fmt --all -- --check` ✅.
- تولید خروجی‌ها ✅ — ۳۶ مثال بازتولید و `committed_examples_match_generator` برای Python/TypeScript/Rust سبز؛ تست‌های همه مثال‌های Python و TS welcome-single و همه ۱۲ مثال Rust (`--locked`) سبز؛ فیکسچر `stage26-analytics` در TS typecheck+test (۵ تست) و Rust `cargo test --locked` (۴ تست) اجرا شد.
- restores drill ✅ — `node scripts/audit/restore_drill.mjs` (رمزگشایی fixture رمزگذاری‌شده، اعتبارسنجی پروژه welcome-tests، رد رمز اشتباه).
- `pnpm format:check` ✅ / `pnpm lint` ✅ (۰ خطا، ۱ هشدار react-refresh) / `pnpm typecheck` ✅ / `pnpm test` ✅ (۲۸۲).
- باندل ✅ — ۵ chunk؛ ورودی ۱۳۴٬۳۱۵ gzip؛ کل JS ۴۶۰٬۸۴۴ gzip؛ CSS ۲۱٬۹۳۰ gzip؛ بزرگ‌ترین خام ۸۲۹٬۳۰۴ (همه زیر بودجه).
- اسکرین‌شات‌ها ✅ — **۳۸ تصویر EN/FA** (روشن/تیره) شامل ۸ تصویر جدید: migration-designer، bot-profiles، analytics-dashboard، backup-center در EN/FA با بررسی RTL و متن فارسی.
- supply-chain/OSV ✅ — ۳۶ مثال، ۲۹۲ مؤلفه، ۰ آسیب‌پذیری actionable، ۲ هشدار اطلاعاتی unmaintained (chrono/proc-macro-error2)؛ `repo_audit` ✅.

### شاهد CI (commit `7a7cc02`)
- CI لینوکس ✅ — run `50888680271` (Docs، Frontend با ۲۸۲ تست TS + build + budgets + ۳۸ اسکرین‌شات + walkthrough + drag/quest، Rust fmt/clippy/tests، Python/TypeScript/Rust exportها همه سبز).
- Windows build ✅ — run `50888680343` (build/install نصب‌کننده ویندوز سبز).
- رفع دو خطای اولین اجرا در commitهای `6080d72` و `7a7cc02`: علامت `#[allow(dead_code)]` روی helperهای تحلیلی Rust برای پروژه‌های بدون بلوک تحلیلی تا clippy تمیز بماند؛ انتقال `mod tests` تائوری پیش از `run` (قانون clippy)؛ برگرداندن newline تولیدشده `Cargo.lock` مثال welcome-single که ابزار cargo محلی حذف کرده بود تا `committed_examples_match_generator` دقیق بماند.

### عمداً به مرحله بعد ماند
- اجرای واقعی MySQL/PostgreSQL در CI (نیاز سرویس/کانتینر) انجام نشد؛ round-trip روی تولید SQL/مدل و تست‌های Rust/TS پوشش داده شد.
- پشتیبان‌گیری زمان‌بندی‌شده در سطح استودیو هنگام بازشدن اپ اجرا می‌شود (سرویس پس‌زمینه/کرون سیستم‌عامل خارج از محدوده آفلاین این مرحله است).

## مرحله ۲۷ — دسترسی‌پذیری و بین‌المللی‌سازی (بسط نسخه ۲)

### کارهای انجام‌شده
- **بوم کیبورد و صفحه‌خوان:** `editor/keyboard-canvas.ts` (خواندن درخت بلوک‌ها/فیلدها، افزودن، اعمال فیلد، اتصال امن با `connectionChecker` + بررسی چرخه/شکل، قطع، حذف، جابه‌جایی) و `KeyboardCanvasPanel.tsx` (فهرست بلوک با `aria-pressed`، ویرایشگر فیلد متن/عدد/کشویی/چک‌باکس، اتصال/قطع/حذف/بالا بردن، live region `role=status aria-live=polite`)؛ دکمه نوار ابزار + لینک «پرش به بوم»؛ `tabIndex=0` و `id=botforge-canvas` روی بوم Blockly؛ اعلامیه سراسری `aria-live` در EditorView؛ اصلاح ARIA تب‌های ورک‌اسپیس به `nav` + `aria-current=page` (BL-018) و برچسب قابل‌مشاهده دکمه زبان (BL-019).
- **axe-core در CI:** افزودن `axe-core` و `scripts/a11y/axe_checks.mjs` برای ۱۳ صفحه (home/settings/onboarding/editor/keyboard canvas/analytics/backup/bot profiles در EN/FA + home در AR/ES/DE) با آستانه serious/critical؛ گزارش `docs/bench/a11y-report.json` با ۰ نقض blocking؛ اسکریپت `scripts/a11y/keyboard_build.mjs` که فقط با کیبورد ربات خوش‌آمد می‌سازد و IR ذخیره‌شده را بررسی می‌کند (`docs/bench/keyboard-build-report.json`).
- **رنگ‌های امن کوررنگی، کنتراست/حرکت/فونت:** پالت ۱۷ خانواده‌ای `colorblindFamilies` (همه WCAG AA در روشن/تیره) و `blockFamilySymbols` در `@botforge/ui`؛ تنظیم `blockPalette` در settings/App/Blockly theme، پیشوند نماد در toolbox و بوم کیبورد؛ CSS سراسری `data-reduced-motion` و `prefers-reduced-motion`، focus ضخیم‌تر/لینک خط‌دار در کنتراست بالا و `bdi` isolation.
- **زبان‌های جامعه و تقویم:** `locales/community/{es,de,tr,ar}.json` (۸۶ رشته هر کدام) با `mergeMessages` و بازگشت انگلیسی؛ `Locale` شش‌زبانه، `SUPPORTED_LOCALES`، `LOCALE_NAMES`، `isRtlLocale`، `baseLocale`؛ انتخاب زبان در Advanced؛ `baseLocale` در مسیرهای محتوای EN/FA (آموزش/افزونه/خطاها/Blockly)؛ `formatDate` با تقویم `auto|jalali|gregorian` و ارقام `arabext`/`arab`؛ تنظیم `calendar` با پیش‌نمایش Today؛ `scripts/i18n/check_locales.mjs` برای برابری کلید/placeholder EN/FA و اعتبار فایل‌های جامعه.
- **زبان ساده:** `scripts/audit/plain_language.mjs` روی همه ۱۸۹۱ رشته EN/FA (میانگین ۴٫۷ کلمه/جمله، ۰ رشته >۳۰ کلمه، ۰ واژه ممنوع، ۰ اختلاف placeholder)؛ بازنویسی رشته‌های طولانی/فنی در EN/FA؛ گزارش `docs/bench/plain-language-report.json` و تست `plain-language.test.ts`.
- **مستندات/CI:** `docs/35-accessibility-i18n-deep.md`، به‌روزرسانی docs/02، docs/08، docs/12، docs/16، docs/18، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، BUGLOG (BL-018/019)، PROGRESS؛ گام‌های جدید locale audit/plain-language/keyboard build/axe در هر دو `.github/workflows/ci.yml` و `docs/templates/ci.yml`؛ ۴۶ اسکرین‌شات در `docs/screenshots/`.

### دروازه‌های محلی
- تست‌ها ✅ — **۲۹۹ تست TS** (۲۸۷ استودیو در ۷۴ فایل + 8 UI + ۴ blocks)؛ **۷۷ تست Rust** (`cargo fmt --check` و `cargo test --workspace --exclude botforge-studio`).
- `pnpm format:check` ✅ / `pnpm lint` ✅ (۰ خطا، ۱ هشدار react-refresh موجود) / `pnpm typecheck` ✅ / `pnpm build` ✅.
- باندل ✅ — ۵ chunk؛ ورودی ۱۳۸٬۷۰۰ gzip؛ JS کل ۴۷۲٬۰۲۳ gzip؛ CSS ۲۲٬۵۰۵ gzip؛ بزرگ‌ترین خام ۸۲۹٬۳۰۴ (زیر همه بودجه‌ها).
- keyboard-only build ✅ — `node scripts/a11y/keyboard_build.mjs` (۳ بلوک، `/start` → `Welcome!`، اتصال‌های IR بررسی شد).
- axe-core ✅ — ۱۳ صفحه، ۰ نقض serious/critical؛ `docs/bench/a11y-report.json`.
- locale/plain-language ✅ — `node scripts/i18n/check_locales.mjs` (۴ زبان × ۸۶ رشته، ۰ خطا)؛ `node scripts/audit/plain_language.mjs` (۰ واژه ممنوع/۰ placeholder mismatch/۰ رشته >۳۰ کلمه).
- اسکرین‌شات‌ها ✅ — **۴۶ PNG** شامل ۸ جدید EN/FA/جامعه؛ RTL عربی بررسی شد.
- repo audit/restore drill ✅؛ فایل‌های CI همگام (`diff -q`).

### شاهد CI (commit `82991fb`)
- CI لینوکس ✅ — run `50915535328` (Docs با locale audit/plain-language/restore drill/OSV، Frontend با ۲۹۹ تست TS + build + budgets + ساخت فقط با کیبورد + axe-core روی ۱۳ صفحه + ۴۶ اسکرین‌شات + walkthrough + quest، Rust fmt/clippy/tests، Python/TypeScript/Rust exports همه سبز).
- Windows build ✅ — run `50915535421`.
- رفع دو خطای اجرای اول CI: ایجاد پوشه گزارش‌ها در `keyboard_build.mjs`/`axe_checks.mjs` (`mkcore`/`mkdirSync recursive`) و مقاوم‌سازی اسکریپت بوم کیبورد با انتظار برای فوکوس/انتخاب بلوک/اعلان اتصال و پاک‌کردن فیلد با Backspace؛ اجرای محلی ۳ بار پشت‌سرهم سبز.

### عمداً به مرحله بعد ماند
- زبان‌های جامعه فعلاً ۸۶ رشته هسته را ترجمه می‌کنند و بقیه از انگلیسی می‌آیند (الگوی مشارکت مرحله‌به‌مرحله)؛ اضافه‌کردن زبان بیشتر فقط با فایل JSON و بدون تغییر کد ممکن است.
- بوم کیبورد مسیر کامل جایگزین ماوس است؛ ناوبری SVG داخلی Blockly همچنان برای کاربران آشنا به آن در دسترس است و تغییر رفتار آن انجام نشد.

## مرحله ۲۸ — اعتماد جامعه و بازار (بسط نسخه ۲)

### کارهای انجام‌شده
- **امضا/اسکن/اعتماد:** `TemplatePackage` با `signature`/`lineage` و `CommunityScanReport`؛ `canonicalTemplatePayload` و `verifyTemplateSignature` (ECDSA P-256، WebCrypto) با کلیدهای معتبر `botforge-sample`/`botforge-community` و فیکسچر `fixtures/community/signed-template.json` (کلید خصوصی کامیت نشد)؛ الگوهای `malware` و `obfuscated` در `community/model.ts`؛ `templatePermissions` و `LICENSE_OPTIONS`؛ `verifyPluginInstallPolicy` در `packs/registry.ts`؛ دیالوگ اعتماد در `CommunityView` و اجباری‌شدن چک‌باکس اعتماد برای بسته بدون امضا در `PackManagerDialog` و گالری؛ `PackManagerDialog` همیشه افشای مجوز/امضا را نشان می‌دهد؛ نصب/افزودن/انتشار/استفاده بی‌صدا ممکن نیست.
- **نظر/امتیاز/گزارش/مدیریت:** `community/trust.ts` با اعتبارسنجی نظر (۴–۲۸۰ حرف، نام ۲–۴۰، رد لینک/سکرت/اسپم)، هم‌زمانی ۲۴ساعته، جلوگیری از تکرار، سقف ۲۰ نظر و ۱۰۰ گزارش باز، محدودیت ۳ امتیاز در دقیقه (`rateItemWithLimit`)؛ گزارش با دلیل/یادداشت و حذف تکراری‌ها؛ صف مدیریت با Dismiss/Hide/Block، پنهان‌کردن مورد و نظرهایش و ذخیره مسدودها؛ رابط کاربری نظرها/گزارش/صف مدیریت در `CommunityView`؛ سند `docs/moderation-runbook.md`.
- **بازآفرینی/مجوز/نمایشگاه:** `lineageForSource` و نمایش اعتبار بازآفرینی در کارت/دیالوگ/پیش‌نمایش/خروجی؛ انتخاب مجوز با توضیح ساده EN/FA؛ `community/showcase.ts` با `featuredTemplates` چرخشی ماهانه و `buildGitHubShowcaseExport` (ZIP با `fflate` شامل ۴ فایل + لینک ایشوی آماده `community-showcase`) و دکمه «خروجی برای GitHub».
- **تست/مستندات:** `community/trust.test.ts` (۹) و `community/trust-ui.test.tsx` (۶)؛ به‌روزرسانی `CommunityView.test.tsx` و `packs-ui.test.tsx`؛ axe روی ۱۷ صفحه (شامل گالری و دیالوگ اعتماد EN/FA)؛ ۴ اسکرین‌شات جدید EN/FA (۵۲ PNG)؛ `docs/36-community-marketplace-trust.md`، `docs/moderation-runbook.md`، به‌روزرسانی docs/08، docs/09، docs/12، docs/15، docs/18، docs/24، docs/27، docs/28، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، BUGLOG (BL-021/022)، PROGRESS.

### دروازه‌های محلی
- تست‌های TS ✅ — **۳۱۵ تست** (۳۰۳ استودیو در ۷۹ فایل + ۸ UI + ۴ blocks)؛ تست‌های Rust **۷۷** بدون تغییر؛ `cargo fmt --check` ✅.
- `pnpm format:check` ✅ / `pnpm lint` ✅ (۰ خطا، ۱ هشدار react-refresh موجود) / `pnpm typecheck` ✅ / `pnpm build` ✅.
- باندل ✅ — ۵ chunk؛ ورودی ۱۵۰٬۹۸۰ gzip؛ JS کل ۴۸۷٬۶۹۰ gzip؛ CSS ۲۲٬۶۶۱ gzip؛ بزرگ‌ترین خام ۸۲۹٬۳۰۴ (زیر بودجه).
- axe-core ✅ — ۱۷ صفحه، ۰ نقض serious/critical؛ `docs/bench/a11y-report.json`.
- اسکرین‌شات‌ها ✅ — **۵۲ PNG** شامل ۴ تصویر جدید `en/fa-community` و `en/fa-community-trust` با بررسی RTL فارسی.
- locale/plain-language ✅ — ۱۹۸۷ کلید EN/FA هم‌تراز، ۴ زبان جامعه × ۸۶ رشته، ۰ واژه ممنوع/۰ رشته >۳۰ کلمه/۰ اختلاف placeholder.
- keyboard-only build ✅ (۳ بار)، restores drill ✅، repo audit ✅.

### شاهد CI (commit `ad7f6c1`)
- CI لینوکس ✅ — run `50935530467` (Docs، Frontend با ۳۱۵ تست TS + build + budgets + keyboard build + axe-core روی ۱۷ صفحه + ۵۲ اسکرین‌شات + walkthrough/quest، Rust fmt/clippy/tests، Python/TypeScript/Rust exports).
- Windows build ✅ — run `50935530494`.

### عمداً به مرحله بعد ماند
- مدیریت و صف گزارش‌ها محلی است (آفلاین)؛ همگام‌سازی چندنگه‌دارنده/سرور مدیریت خارج از محدوده این مرحله است و `docs/moderation-runbook.md` مسیر انتقال به GitHub Issues را پوشش می‌دهد.
- امضای قالب‌های محلی نیاز به کلید خصوصی ناشر دارد که در برنامه نیست؛ کلید عمومی `botforge-community` و فیکسچر امضاشده مسیر بررسی را اثبات می‌کنند و بقیه از مسیر اعتماد صریح استفاده می‌کنند.

## مرحله ۲۹ — انتشار BotForge Studio 2.0

### کارهای انجام‌شده
- **نسخه ۲٫۰٫۰:** همگام‌سازی `package.json`، `apps/studio/package.json`، `apps/studio/src-tauri/tauri.conf.json`، `Cargo.toml` و `apps/studio/src/app-info.ts` (`APP_STAGE=29`)؛ نسخه ابزار SBOM به ۲٫۰٫۰ و بازتولید ۳۶ مثال با SBOM جدید؛ تست `quality/release.test.ts` نسخه/دارایی‌ها و `quality/bug-report.test.tsx` نسخه گزارش را بررسی می‌کنند؛ `Cargo.lock` workspace به ۲٫۰٫۰ به‌روزرسانی شد.
- **کانال به‌روزرسانی و برگشت:** `updateChannel: stable|beta` در settings + انتخاب‌گر Advanced → Updates + `checkForUpdates(..., channel)` (`/releases/latest` برای پایدار و `/releases?per_page=10` با نادیده‌گرفتن draft برای بتا)؛ تست کانال/تنظیمات؛ متن راهنمای برگشت در UI و `docs/25-windows-install.md`.
- **انتشار و دارایی‌ها:** `docs/release-notes-2.0.md` (EN/FA)، `docs/migration-1-to-2.md` (EN/FA)، `docs/launch-checklist-2.0.md` (چک‌لیست اجرا + پایش پس از انتشار + مسیر hotfix/rollback + چک‌لیست دستی Win10/11)؛ `scripts/release/release_smoke.mjs` و `docs/bench/release-smoke-report.json`؛ `scripts/release/make_demo_gif.mjs` و `docs/release/demo.gif` (۱۰ فریم، ۳۷۲٬۰۱۴ بایت، devDeps `pngjs`/`gifenc`)؛ `site/index.html`، README/fa با نشان‌ها/لینک‌ها و نام فایل نصب `BotForge Studio_2.0.0_x64-setup.exe`؛ `docs/25-windows-install.md` به‌روزرسانی نسخه/کانال/برگشت/مهاجرت.
- **ورک‌فلوها:** `.github/workflows/release.yml` (بررسی هم‌ترازی نسخه، smoke، بیلد NSIS، جمع‌آوری نصب‌کننده/exe/SHA256SUMS برای هر دو/یادداشت‌ها/مهاجرت/demo.gif/۶ اسکرین‌شات کلیدی، انتشار GitHub Release 2.0.0 با `body_path` و `fail_on_unmatched_files`)؛ `.github/workflows/windows-build.yml` (اجرای release smoke روی رانر تمیز + artifact)؛ `.github/workflows/ci.yml` و `docs/templates/ci.yml` (گام release smoke در frontend + artifact).
- **مستندات:** README/fa، CHANGELOG، DECISIONS، BENCHMARKS، docs/24، docs/25، docs/release-notes-2.0.md، docs/migration-1-to-2.md، docs/launch-checklist-2.0.md، PROGRESS.

### دروازه‌های محلی
- تست‌های TS ✅ — **۳۱۵ تست** (۳۰۳ استودیو در ۷۶ فایل + ۸ UI + ۴ blocks)؛ تست‌های Rust **۷۷**؛ `cargo fmt --check` ✅.
- `pnpm format:check` ✅ / `pnpm lint` ✅ (۰ خطا، ۱ هشدار react-refresh موجود) / `pnpm typecheck` ✅ / `pnpm build` ✅.
- باندل ✅ — ۵ chunk؛ ورودی ۱۵۰٬۹۸۰ gzip؛ JS کل ۴۸۷٬۶۹۰ gzip؛ CSS ۲۲٬۶۶۱ gzip؛ بزرگ‌ترین خام ۸۲۹٬۳۰۴.
- Release smoke ✅ — `node scripts/release/release_smoke.mjs` (validate، simulate `/start` → Welcome، scenario tests، export سه زبان ۱۴/۱۵/۱۵ فایل).
- اسکرین‌شات‌ها ✅ ۵۲ PNG + `docs/release/demo.gif` (GIF89a، ۱۰ فریم)؛ axe ۱۷ صفحه ✅؛ keyboard build ✅.
- supply-chain/OSV ✅ (۳۶ SBOM ابزار ۲٫۰٫۰، ۲۹۲ کامپوننت، ۰ actionable + ۲ informational)؛ secret scan/repo audit/restore drill ✅.

### شاهد CI و انتشار (commit `db3bf21` / tag `v2.0.0`)
- CI لینوکس ✅ — run `50944773931` (Docs، Frontend با ۳۱۵ تست TS + build + budgets + release smoke + keyboard build + axe ۱۷ صفحه + ۵۲ اسکرین‌شات + walkthrough/quest، Rust fmt/clippy/۷۷ تست، Python/TypeScript/Rust exports).
- Windows build ✅ — run `50944773965` (بیلد NSIS ۲٫۰٫۰، نصب بی‌صدا در پوشه خالی، پیدا شدن exe، smoke خوش‌آمدگویی/شبیه‌سازی/خروجی سه زبان؛ artifact `release-2.0-windows-smoke`).
- Release workflow ✅ — run `50946151545` روی تگ `v2.0.0`؛ GitHub Release **BotForge Studio 2.0.0** منتشر شد: https://github.com/khiyarusa/botforge-studio/releases/tag/v2.0.0 (published 2026-12-22T01:40:54Z).
- دارایی‌های Release ✅ — `BotForge Studio_2.0.0_x64-setup.exe` (در GitHub API با نام `BotForge.Studio_2.0.0_x64-setup.exe`، ۵٬۰۲۷٬۳۹۷ بایت، SHA-256 `826f64ba99245974a134af91f0d6846e384a1103a55bd24241a08a080d851c3c`)، `botforge-studio.exe` (۹٬۴۲۰٬۲۸۸ بایت، SHA-256 `1088941c0dd1ba8aa6343ca3947f8d3068462fc2c332d608101b0da67a498568`)، `SHA256SUMS.txt`، `release-notes-2.0.md`، `migration-1-to-2.md`، `demo.gif` (۳۷۲٬۰۱۴ بایت) و ۶ اسکرین‌شات کلیدی (`en-home`، `fa-home`، `en-editor`، `en-keyboard-canvas`، `en-community`، `en-analytics-dashboard`).
- تأیید checksum ✅ — دانلود مجدد نصب‌کننده و exe از Release و مقایسه `sha256sum` با `SHA256SUMS.txt` مطابقت کامل داشت.
- پس از انتشار: طبق `docs/61-auto-continue-v3.md` ادامه خودکار به v3 (مراحل ۳۰–۳۹) آغاز می‌شود.

### عمداً به مرحله بعد ماند
- چک‌لیست دستی Win10/11 VM در `docs/launch-checklist-2.0.md` ثبت شده؛ محیط عامل فقط رانر تمیز ویندوز GitHub (نصب بی‌صدا + smoke) را اجرا می‌کند و VM فیزیکی در دسترس نبود.
- آپدیت خودکار باینری بدون امضای کد انجام نشد؛ کانال‌ها کاربر را به فایل نصب بررسی‌شده می‌برند و برگشت با نصب نسخه قبلی است.

## مرحله ۳۰ — بازبینی عمیق و سخت‌سازی II (بسط نسخه ۳)

### کارهای انجام‌شده
- **بازبینی عمیق:** `scripts/audit/deep_audit.mjs` با ۹ بررسی (BUGLOG P0/P1 صفر، ۳۶ SBOM، lockfileها، فاز شبانه، دروازه بودجه frontend، تست‌های کیفیت، گزارش‌های a11y/زبان ساده/کیبورد/OSV/release smoke) + `docs/bench/deep-audit-report.json`؛ گام CI در docs job (`ci.yml` و `docs/templates/ci.yml`).
- **فاز/ویژگی/ایمنی خرابی:** `apps/studio/src/quality/fuzz-stage30.test.ts` (۵ تست، ۴۰۰ تکرار قابل‌تنظیم) برای ورودی‌های جهش‌یافته پروژه/قالب/افزونه/دیتابیس، نرمال‌سازی settings/profile/onboarding، خرابی JSON همه کلیدهای localStorage، ثابت‌های نظر/امتیاز و پاک‌سازی سکرت/ترتیب نسخه؛ افزودن به `.github/workflows/nightly-fuzz.yml`.
- **مستندات:** `docs/37-v3-deep-audit.md`، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

### دروازه‌های محلی
- deep audit ✅ — `ok: true` (۹/۹)؛ BUGLOG ۲۲/۲۲ fixed؛ ۰ P0/P1 باز.
- تست‌های جدید ✅ — `fuzz-stage30.test.ts` ۵/۵؛ هدف تست‌های TS **۳۲۰** (۳۰۸ استودیو + ۸ UI + ۴ blocks)؛ Rust **۷۷**.
- `pnpm format:check` / `lint` / `typecheck` / `build` / budgets ✅ (ورودی ۱۵۰٬۹۸۰ gzip؛ JS ۴۸۷٬۶۹۰؛ CSS ۲۲٬۶۶۱).
- axe ۱۷ صفحه ۰ blocking؛ ۵۲ اسکرین‌شات بدون تغییر UI؛ release smoke / keyboard / rust fmt+tests / secret scan ✅.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build.

### عمداً به مرحله بعد ماند
- بازبینی فقط ابزار/تست/CI است و سطح UI جدیدی ندارد؛ بنابراین quest/tutorial و اسکرین‌شات تازه‌ای اضافه نشد.
- خطاهای اعتبارسنجی پروژه/دیتابیس همچنان کنترل‌شده throw می‌شوند (نه کرش)؛ مسیر localStorage آن‌ها را در try/catch می‌گیرد.

## مرحله ۳۱ — هوش ربات (بسط نسخه ۳)

### کارهای انجام‌شده
- **پنج بلوک (۱۲۷ بلوک):** `ai_rag_answer`، `ai_moderate`، `ai_intent`، `memory_save`، `memory_recall` در کاتالوگ/مدل Rust/شبیه‌ساز و codegen Python/TypeScript/Rust؛ EN/FA blocks + `fixtures/tutorials/stage31-snippets.json` + `fixtures/ir/stage31-ai.json` + capability matrix؛ docs/03.
- **طراح حافظه AI:** `AiMemoryDialog.tsx` + دکمه sparkles در نوار ابزار EditorView؛ اعتبارسنجی کلید، افزودن Remember (با literal متصل) و Recall، فهرست کلیدهای پروژه، هشدار رمز/توکن؛ تست‌ها EN/FA و toolbar؛ axe ۱۸ صفحه ۰ blocking؛ اسکرین‌شات‌های `en/fa-ai-memory` (۵۴ PNG).
- **هزینه/کلید/فالبک:** سقف `BOTFORGE_AI_MAX_CALLS` (پیش‌فرض ۴۰) در helperهای سه زبان با پیام cap؛ کلید فقط `.env`؛ `ai_moderate`/`ai_intent` محلی؛ RAG با بازیابی توکنی از `rag:`/`doc:` و فالبک بهترین تکه؛ ذخیره `memory:<user_id>:<key>`.
- **باگ/تست/مستندات:** رفع BL-023 (Rust memory codegen)؛ تست‌های simulator/learning/Python behavior/TS-Rust generator؛ `docs/38-bot-intelligence.md`، به‌روزرسانی docs/03، docs/04، docs/09، docs/12، docs/18، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، BUGLOG، PROGRESS.

### دروازه‌های محلی
- تست‌های هدف ✅ — simulator/learning/UI/codegen/capability/Python behavior/TS-Rust fixture compile؛ هدف TS **۳۲۵** (۳۱۳ استودیو + ۸ UI + ۴ blocks)؛ Rust **۸۰**.
- `pnpm format:check` / `lint` / `typecheck` / `build` / budgets ✅ — ۵ chunk؛ ورودی ۱۵۲٬۸۰۱ gzip؛ JS ۴۹۰٬۹۵۳ gzip؛ CSS ۲۲٬۶۸۹ gzip؛ بزرگ‌ترین خام ۸۲۹٬۳۰۴.
- axe ۱۸ صفحه ۰ blocking؛ ۵۴ اسکرین‌شات؛ locale/plain-language ✅؛ repo audit (پس از رفع literal سکرت‌مانند در fuzz-stage30) ✅.
- فیکسچر stage31: Python behavior ✅، TS `tsc`+۹ تست ✅، Rust `cargo test --locked` ۸ تست ✅؛ committed examples tests ✅.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build (شامل رفع CI مرحله ۳۰ در commit `f25713d`).

### عمداً به مرحله بعد ماند
- RAG از هم‌پوشانی توکن و جدول‌های ساده استفاده می‌کند (بدون vector DB)؛ سرویس واقعی AI در تست‌ها mock شده و کلید واقعی لازم نیست.
- `ai_moderate`/`ai_intent` عمداً محلی‌اند تا بدون هزینه/شبکه و با حریم خصوصی کار کنند؛ کاربر می‌تواند برای موارد پیچیده‌تر از `ai_classify` استفاده کند.

## مرحله ۳۲ — فروشگاه و پرداخت (بسط نسخه ۳)

### کارهای انجام‌شده
- **موتور commerce دقیق:** `apps/studio/src/commerce/model.ts` (پول minor-unit، parse/format رشته‌ای، سبد/موجودی، کوپن، سفارش idempotent، وب‌هوک پرداخت با dedupe/replay و اعتبارسنجی مبلغ/درگاه/ارز، فاکتور، اشتراک ماه/سال با clamp، تحلیل فروش/MRR، ذخیره localStorage معتبر).
- **Shop builder UI:** `ShopBuilderDialog.tsx` + دکمه نوار ابزار + EN/FA/RTL؛ محصول/قیمت/موجودی، کوپن، سبد، پیش‌نمایش دقیق جمع/تخفیف/کل، فاکتور، وب‌هوک paid/failed/replay، اشتراک و آمار؛ استایل CSS.
- **برابری/تست/مستندات:** فیکسچر `fixtures/ir/stage32-commerce.json` و capability matrix؛ `commerce/model.test.ts` (۶) + `Stage32ShopBuilder.test.tsx` (۲)؛ axe ۱۹ صفحه ۰ blocking؛ ۵۶ اسکرین‌شات (`en/fa-shop-builder`)؛ `docs/39-commerce-payments.md`، به‌روزرسانی docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

### دروازه‌های محلی
- تست‌های هدف ✅ — commerce model ۶/۶، UI ۲/۲، capability matrix با fixture مرحله ۳۲؛ هدف TS **۳۳۳** (۳۲۱ استودیو + ۸ UI + ۴ blocks)؛ Rust **۸۰**.
- `pnpm format:check` / `lint` / `typecheck` / `build` / budgets ✅ — ۵ chunk؛ ورودی ۱۵۷٬۶۴۴ gzip؛ JS ۴۹۷٬۸۸۱ gzip؛ CSS ۲۲٬۷۸۰ gzip؛ بزرگ‌ترین خام ۸۲۹٬۳۰۴.
- axe ۱۹ صفحه ۰ blocking؛ ۵۶ PNG؛ locale/plain-language ✅؛ repo audit باید بعد از commit بررسی شود.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build (همچنین CI مراحل ۳۰/۳۱ در صف تأیید).

### عمداً به مرحله بعد ماند
- درگاه‌های پرداخت واقعی (Telegram Payments/Stripe) در مدل provider/وب‌هوک شبیه‌سازی شده‌اند و کلید واقعی لازم نیست؛ اتصال شبکه‌ای واقعی به مرحله Live ops/استقرار موکول است.
- محاسبه minor-unit در موتور استودیو و فیکسچر بلوک‌های shop سه زبان پوشش داده شد؛ افزودن بلوک‌های تجاری جدید به کاتالوگ به مرحله ۳۷ (Flexibility) موکول شد.

## مرحله ۳۳ — مینی‌اپ حرفه‌ای (بسط نسخه ۳)

### کارهای انجام‌شده
- **پوسته/پیش‌نمایش/اعتبارسنجی/آفلاین/پرداخت:** `miniapp/pro.ts` (۴ پوسته، ۳ دستگاه، `verifyTelegramInitData` HMAC-SHA256 با انقضا/دستکاری/توکن اشتباه، `writeMiniAppCache`/`readMiniAppCache`/manifest، `createMiniAppPayment`/`applyMiniAppPayment` idempotent)؛ `preview.ts` با theme/device و CSP حفظ‌شده؛ `MiniAppDialog` با انتخاب پوسته/دستگاه و یادداشت‌های EN/FA.
- **تست/مستندات:** `miniapp/pro.test.ts` (۴) و `Stage33MiniAppPro.test.tsx` (۲)؛ axe ۲۰ صفحه ۰ blocking؛ ۵۸ اسکرین‌شات (`en/fa-miniapp-pro`)؛ `docs/40-miniapps-pro.md`، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

### دروازه‌های محلی
- تست‌های هدف ✅ — pro ۴/۴، UI ۲/۲، miniapp model قبلی سبز؛ هدف TS **۳۳۹** (۳۲۷ استودیو + ۸ UI + ۴ blocks)؛ Rust **۸۰**.
- `pnpm format:check` / `lint` / `typecheck` / `build` / budgets ✅ — ۵ chunk؛ ورودی ۱۵۸٬۷۱۷ gzip؛ JS ۴۹۹٬۳۷۲ gzip؛ CSS ۲۲٬۸۵۲ gzip؛ خام ۸۲۹٬۳۰۴.
- axe ۲۰ صفحه ۰ blocking؛ ۵۸ PNG؛ locale/plain-language ✅.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build (CI مراحل ۳۰–۳۲ در حال تأیید).

### عمداً به مرحله بعد ماند
- Preview داخل استودیو همچنان sandbox/آفلاین است و پرداخت واقعی تلگرام فقط در وب‌هوک/سفارش مدل شده؛ اتصال واقعی به Telegram Payments به استقرار Live ops موکول است.

## مرحله ۳۴ — کانال‌ها و گروه‌های حرفه‌ای (بسط نسخه ۳)

### کارهای انجام‌شده
- **موتور عملیات:** `channels/pro.ts` با ضداسپم (کلمات/لینک/تکراری/سیل)، کپچای یک‌بارمصرف منقضی‌شونده، مراحل خوش‌آمد، زمان‌بندی/انتشار موعددار، کوییز و نظرسنجی، آمار کانال و ذخیره امن.
- **رابط کاربری:** `ChannelOpsDialog.tsx` + دکمه globe نوار ابزار، EN/FA؛ تست زنده ضداسپم، کپچا، خوش‌آمد، پست‌ها، کوییز/نظرسنجی، آمار.
- **برابری/تست/مستندات:** `fixtures/ir/stage34-channels.json` + capability matrix؛ `channels/pro.test.ts` (۴) + `Stage34ChannelOps.test.tsx` (۲)؛ axe ۲۱ صفحه ۰ blocking؛ ۶۰ اسکرین‌شات (`en/fa-channel-ops`)؛ `docs/41-channels-groups-pro.md`، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

### دروازه‌های محلی
- تست‌های هدف ✅ — channels ۴/۴، UI ۲/۲، capability matrix ✅؛ هدف TS **۳۴۵** (۳۳۳ استودیو + ۸ UI + ۴ blocks)؛ Rust **۸۰**.
- `pnpm format:check` / `lint` / `typecheck` / `build` / budgets ✅ — ۵ chunk؛ ورودی ۱۶۲٬۵۰۸ gzip؛ JS ۵۰۵٬۰۹۰ gzip؛ CSS ۲۲٬۸۷۰ gzip؛ خام ۸۲۹٬۳۰۴.
- axe ۲۱ صفحه ۰ blocking؛ ۶۰ PNG؛ locale/plain-language ✅.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build (مراحل ۳۰–۳۳ نیز در صف/تأیید).

### عمداً به مرحله بعد ماند
- کپچا تصویری و زمان‌بند پس‌زمینه واقعی خارج از محدوده آفلاین این مرحله است؛ بلوک‌های کانال سه زبان دست‌نخورده و با فیکسچر پوشش داده شدند.

## مرحله ۳۵ — امپراتوری چند ربات (بسط نسخه ۳)

### کارهای انجام‌شده
- **مدل ناوگان:** `fleet/model.ts` (ناوگان ۲۰ رباته بدون توکن، نقش‌ها/مجوزها، رویدادهای cross-bot با اعتبارسنجی و برش payload، white-label امن، localStorage).
- **رابط کاربری:** `FleetDialog.tsx` از نوار ابزار (forge) با نقش/مجوزها، ربات‌ها/دیتابیس مشترک، مسیر رویداد/تست payload، برند سفید + پیش‌نمایش CSS؛ EN/FA.
- **تست/مستندات:** `fleet/model.test.ts` (۴) + `Stage35Fleet.test.tsx` (۲)؛ axe ۲۲ صفحه ۰ blocking؛ ۶۲ PNG (`en/fa-fleet`)؛ `docs/42-multi-bot-fleet.md`، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

### دروازه‌های محلی
- تست‌های هدف ✅ — fleet ۴/۴، UI ۲/۲؛ هدف TS **۳۵۱** (۳۳۹ استودیو + ۸ UI + ۴ blocks)؛ Rust **۸۰**.
- `pnpm format:check` / `lint` / `typecheck` / `build` / budgets ✅ — ۵ chunk؛ ورودی ۱۶۴٬۶۲۹ gzip؛ JS ۵۰۸٬۱۳۴ gzip (<۵۱۲٬۰۰۰)؛ CSS ۲۲٬۸۷۰ gzip؛ خام ۸۲۹٬۳۰۴.
- axe ۲۲ صفحه ۰ blocking؛ ۶۲ PNG؛ locale/plain-language ✅.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build (مراحل ۳۰–۳۴ نیز در صف/تأیید).

### عمداً به مرحله بعد ماند
- ترابری واقعی بین ربات‌های مستقر و همگام‌سازی تیمی چنددستگاهی خارج از محدوده آفلاین است؛ مسیر رویداد/نقش‌ها به‌صورت مدل و ابزار planning پوشش داده شد و به Live Ops متصل می‌شود.

## مرحله ۳۶ — عملیات زنده (بسط نسخه ۳)

### کارهای انجام‌شده
- **ماژول ops/live.ts:** اعتبارسنجی هدف VPS/Docker/serverless + نقشه استقرار برگشت‌پذیر؛ انتشار بدون توقف + دستور rollback؛ سلامت وزن‌دار؛ قواعد هشدار چهار متریک؛ redact/filter لاگ با سقف ۵۰۰؛ نقشه پشتیبان رمزگذاری‌شده/تمرین بازیابی/برگشت با حفظ داده.
- **تست/مستندات:** `ops/live.test.ts` (۴)؛ `docs/43-live-ops.md`، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

### دروازه‌های محلی
- تست هدف ✅ — `ops/live.test.ts` ۴/۴؛ هدف TS **۳۵۵** (۳۴۳ استودیو + ۸ UI + ۴ blocks)؛ Rust **۸۰**.
- بدون تغییر UI/لوکیل؛ build/budget قبلی معتبر (ورودی ۱۶۴٬۶۲۹ gzip؛ JS ۵۰۸٬۱۳۴ gzip؛ CSS ۲۲٬۸۷۰)؛ ۶۲ اسکرین‌شات و axe ۲۲ صفحه بدون تغییر.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build (مراحل ۳۰–۳۵ نیاز به تأیید نهایی دارند).

### عمداً به مرحله بعد ماند
- اتصال واقعی به ارائه‌دهنده‌های VPS/serverless و تست شبکه‌ای مانیتورینگ/لاگ خارج از محدوده آفلاین است؛ نقشه‌ها و endpointهای ops موجود مبنای اجرا هستند.

## مرحله ۳۷ — موتور انعطاف (بسط نسخه ۳)

### کارهای انجام‌شده
- **ماژول flexibility:** `flexibility/engine.ts` برای بلوک سفارشی v3/رندر قالب، escape hatch نوع‌دار با importهای مجاز و رد الگوهای خطرناک/env/سکرت، رجیستری فریمورک‌های خروجی (+پیش‌نمایش FastAPI/Hono)، import ورک‌فلو بیلدرهای دیگر و پارسر امن دستورهای اتوماسیون (رد path traversal/shell).
- **تست/مستندات:** `flexibility/engine.test.ts` (۴)؛ `docs/44-flexibility-engine.md`، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

### دروازه‌های محلی
- تست هدف ✅ — flexibility ۴/۴؛ هدف TS **۳۵۹** (۳۴۷ استودیو + ۸ UI + ۴ blocks)؛ Rust **۸۰**.
- بدون تغییر UI/لوکیل؛ بودجه معتبر (ورودی ۱۶۴٬۶۲۹ gzip؛ JS ۵۰۸٬۱۳۴ gzip؛ CSS ۲۲٬۸۷۰)؛ ۶۲ PNG و axe ۲۲ صفحه بدون تغییر.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build (مراحل ۳۰–۳۶ در صف/تأیید).

### عمداً به مرحله بعد ماند
- مولد کامل خروجی FastAPI/Hono و ویرایشگر بصری بلوک سفارشی به نسخه‌های بعدی موکول شد؛ این مرحله مدل/اعتبارسنجی/امنیت/تست و رجیستری را می‌دهد.

## مرحله ۳۸ — دسترسی‌پذیری و بین‌المللی‌سازی عمیق (بسط نسخه ۳)

### کارهای انجام‌شده
- **زبان‌های جدید جامعه:** افزودن `fr.json` و `pt.json` (۷۱ رشته هر کدام) با بازگشت انگلیسی؛ ۸ زبان‌هٔ رابط در i18n/settings/locales؛ پشتیبانی `fr-FR`/`pt-BR` در formatDate/formatNumber؛ toLocale audit با ۶ فایل جامعه و ۲۲۲۳ کلید EN/FA.
- **تست/شواهد/مستندات:** به‌روزرسانی تست‌های i18n/Stage27/format؛ axe ۲۴ صفحه ۰ blocking؛ ۶۴ PNG شامل `fr-home`/`pt-home`؛ `docs/45-accessibility-i18n-v3.md`، docs/24، README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

### دروازه‌های محلی
- تست‌های هدف ✅ — i18n community/Stage27/format/plain-language؛ هدف TS **۳۵۹** (۳۴۷ استودیو + ۸ UI + ۴ blocks)؛ Rust **۸۰**.
- `pnpm format:check` / `lint` / `typecheck` / `build` / budgets ✅ — ۵ chunk؛ ورودی ۱۶۴٬۷۲۲ gzip؛ JS ۵۰۹٬۹۲۴ gzip؛ CSS ۲۲٬۸۷۰ gzip؛ خام ۸۲۹٬۳۰۴.
- axe ۲۴ صفحه ۰ blocking؛ ۶۴ PNG؛ locale audit ✅.

### شاهد CI (در انتظار)
- در انتظار commit و اجرای CI لینوکس + Windows build (مراحل ۳۰–۳۷ نیز در صف/تأیید نهایی).

### عمداً به مرحله بعد ماند
- ترجمه کامل ۲۲۲۳ کلید برای fr/pt به مشارکت جامعه واگذار شد (الگوی ۷۱ رشته هسته فعلی)؛ هیچ صفحه‌ای بدون ترجمه هسته رها نشد.

## مرحله ۳۹ — انتشار BotForge Studio 3.0.0 (بسط نسخه ۳)

### کارهای انجام‌شده
- **نسخه ۳٫۰٫۰:** هم‌ترازی package/Tauri/Cargo/app-info/CLI/ابزار SBOM، به‌روزرسانی Cargo.lock و ۳۶ SBOM مثال، تست `quality/release.test.ts` برای نسخه/اسناد/ورک‌فلو، رفع `cargo fmt` در `capability_matrix.rs`.
- **انتشار و مستندات:** `docs/release-notes-3.0.md` (EN/FA)، `docs/migration-2-to-3.md` (EN/FA)، `docs/launch-checklist-3.0.md`، `docs/46-release-3.md`، به‌روزرسانی `release.yml` (یادداشت/مهاجرت/۸ اسکرین‌شات/نام 3.0.0)، `site/index.html`، `README.md`/`README.fa.md`، `docs/25-windows-install.md`، docs/24، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.
- **تست/بودجه:** تست‌های هدف release/updates/bug-report/cli/ops و plain-language؛ بودجه نهایی ۵ chunk / ۱۶۴٬۷۲۱ gzip / ۵۰۹٬۹۲۳ gzip / CSS ۲۲٬۸۷۰ gzip، axe ۲۴ صفحه ۰ blocking، ۶۴ PNG.

### دروازه‌های محلی
- تست کامل `pnpm test` ✅ — استودیو ۳۴۷ فایل/۳۴۷ تست + packages (مجموع هدف **۳۵۹** TS: ۳۴۷ استودیو + ۸ UI + ۴ blocks)؛ تست‌های هدف release/updates/bug-report/cli/ops/plain-language ۲۳/۲۳؛ Rust fmt ✅ و `capability_matrix` ✅ (۸۰ تست Rust در CI).
- `pnpm format:check` / `lint` / `typecheck` / `build` / budgets ✅ — ۵ chunk؛ ورودی ۱۶۴٬۷۲۱ gzip؛ JS کل ۵۰۹٬۹۲۳ gzip (<۵۱۲٬۰۰۰)؛ CSS ۲۲٬۸۷۰ gzip؛ خام ۸۲۹٬۳۰۴.
- locale audit (۶ زبان جامعه، ۲۲۲۳ کلید EN/FA، ۰ خطا) ✅؛ plain-language ✅؛ deep audit ۹/۹ ✅؛ axe ۲۴ صفحه ۰ blocking (گزارش قبلی معتبر)؛ ۶۴ PNG.

### شاهد CI و انتشار
- **CI لینوکس:** run `51096443635` روی commit `50ec3d5` موفق (format/lint/typecheck/test/build، docs/repo checks، Python/TypeScript/Rust export checks، Rust fmt/clippy/tests).
- **Windows build:** run `51096443657` روی commit `50ec3d5` موفق (بیلد NSIS 3.0.0 + smoke نصب/خروجی تمیز).
- **Release workflow:** run `51098607799` روی tag `v3.0.0` موفق — GitHub Release منتشر شد: https://github.com/khiyarusa/botforge-studio/releases/tag/v3.0.0 (id `493101349`, نام **BotForge Studio 3.0.0**).
- **دارایی‌های تأییدشده (۱۴ مورد):** نصب‌کننده `BotForge.Studio_3.0.0_x64-setup.exe` (5,051,089 B؛ SHA-256 `790f8a513e87f413d6292cc8664e511c84b07373b5327ca9b1de90cb22028434`)، `botforge-studio.exe` (9,446,400 B؛ SHA-256 `d46d8f8655ad42eb8f5b924d0d50a2022adac583ab7bea7df50f9595597df6f2`)، `SHA256SUMS.txt` (۱۹۰ B)، `release-notes-3.0.md`، `migration-2-to-3.md`، `demo.gif` (۳۷۲٬۰۱۴ B) و ۸ اسکرین‌شات کلیدی؛ دانلود مجدد نصب‌کننده/exe با `SHA256SUMS.txt` تطابق داشت (نام دارایی GitHub نقطه‌دار است و خط checksum نام فاصله‌دار همان نسخه ۲٫۰ را حفظ کرده).
- **همه مراحل v3 (۳۰–۳۹):** پیاده‌سازی، تست، مستندات و اسناد شاهد تکمیل شد؛ CI نهایی لینوکس و ویندوز روی آخرین main (`50ec3d5`) و انتشار ۳٫۰ سبز است. شکست‌های قبلی CI مرحله ۳۱ (فهرست متن بلوک‌ها در `packages/blocks/src/search.test.ts`) در `7747ebe` و `cargo fmt` در `capability_matrix.rs` در همین commit مرحله ۳۹ رفع شدند.

## مرحله ۴۰ — حسابرسی عمیق و شکار باگ (بسط نسخه ۴)

- **گزارش:** `docs/72-v4-audit-report.md` با ۱۰ یافته رتبه‌بندی‌شده (P0=۰، P1=۳، P2=۵، P3=۲)، مراحل بازتولید و زمان‌بندی مراحل ۴۱–۴۸؛ ممیزی پیچیدگی: خانه ۱۰ کنترل، نوار ابزار ۲۰+ دکمه آیکونی، ۲ کلیک تا شروع.
- **تست شکار باگ:** `quality/v4-audit.test.ts` — پروژه ۱٬۰۲۰ بلوکی با نام فارسی/ایموجی round-trip، ورودی‌های خراب BotFather/aiogram/ZIP، تنظیمات/localStorage فازشده، استرس ۱۵۰ مرحله undo با سقف ۲۰ snapshot؛ همه سبز.
- **ممیزی خروجی:** `release_smoke` سه زبان + ۱۰ قالب نمونه؛ فایل‌های توضیح‌نشده برای مبتدی (lock/SBOM/Dockerfile/tests) شناسایی و به مرحله ۴۳ موکول شد.
- **رفع P0:** موردی یافت نشد. مستندات: README/fa، CHANGELOG، DECISIONS، BENCHMARKS، PROGRESS.

## مرحله ۴۱ — ساده‌سازی رادیکال (بسط نسخه ۴)

- **حالت‌ها:** `v4/modes.ts` + `settings.mode` با پیش‌فرض **beginner** و حالت‌های creator/pro ذخیره‌شده؛ پالت مبتدی فقط خانواده‌های events/messages/logic/variables-lists را نشان می‌دهد (هیچ بلوکی حذف نمی‌شود).
- **خانه و نوار ابزار:** دکمه بزرگ «ساخت ربات / Make a bot» به‌عنوان تنها اقدام اصلی، ۳ کارت ثانویه (اولین ۱۰ دقیقه/قالب/ادامه) و لینک‌های آرام یادگیری/نمونه‌ها؛ ابزارهای پیشرفته نوار ابزار در حالت مبتدی پنهان‌اند (در Advanced با تغییر حالت برمی‌گردند) و دکمه‌های اصلی برچسب متنی دارند.
- **تنظیمات:** انتخاب حالت در Advanced؛ در مبتدی فقط ظاهر/زبان/دسترسی‌پایه دیده می‌شود و «نمایش تنظیمات بیشتر» فونت/پلاگین/به‌روزرسانی را باز می‌کند.
- **تست/بودجه:** `Stage41Simplification.test.tsx` (۲ تست) + به‌روزرسانی تست‌های حالت pro؛ بودجه ۵ chunk / ۱۶۵٬۰۶۴ gzip / ۵۱۰٬۵۸۰ gzip (<۵۱۲٬۰۰۰) / CSS ۲۲٬۹۹۰ / خام ۸۲۹٬۳۰۴.


## مرحله ۴۲ — آموزش‌های واقعی (بسط نسخه ۴)

- **سیستم مأموریت:** `v4/tutorials.ts` با ۸ مأموریت دوزبانه (اولین ربات ۵ دقیقه‌ای، دکمه‌ها، داده کاربر، فروشگاه، گروه، کانال، بازی، انتشار)، راهنمای هر قدم، ذخیره پیشرفت در `botforge.v4quest.v1`، بررسی کار، قبلی/تکرار/رد، اسپات‌لایت و اشاره‌گر متحرک، درصد پیشرفت.
- **تشخیص گیرکردن:** `nextStuckAction` با تلاش اشتباه/بی‌کاری: راهنما → نشانم بده → برایم انجام بده با توضیح و دکمه انجام.
- **درس‌های ۶۰ ثانیه‌ای:** ۹ خانواده بلوک با درس و جعبه تمرین (بررسی پاسخ).
- **رابط/دسترسی:** `V4QuestPanel` در صفحه یادگیری؛ EN/FA/RTL؛ آفلاین؛ احترام به کاهش حرکت؛ صفحه `en-learn-quests` به axe-core اضافه شد.
- **تست/مستندات:** `Stage42Tutorials.test.tsx` (۴ تست شامل جعبه تمرین، ذخیره/بازخوانی پیشرفت، فارسی)؛ `docs/47-proper-tutorials.md`.

## مرحله ۴۳ — وضوح خروجی (بسط نسخه ۴)

- **جادوگر خروجی ساده:** «اجرا روی رایانه من / گذاشتن روی اینترنت / دادن به برنامه‌نویس» که زبان، اتصال، داکر و چیدمان را خودکار انتخاب می‌کند؛ گزینه‌های فنی در بخش تاشوی «تنظیمات پیشرفته».
- **راهنمای مبتدی + ‎.env.example:** افزودن خودکار `README-BEGINNER.md` دوزبانه (فایل‌ها، ۳ قدم اجرا، توقف، محل توکن، خطاهای رایج) و ‎.env.example‌ امن به پیش‌نمایش/ذخیره.
- **درخت فایل توضیح‌دار:** توضیح ساده EN/FA برای هر فایل با کلیک؛ فایل‌های کمکی/داخلی در تاشوی پیشرفته.
- **چک‌لیست قبل از خروجی:** رویداد شروع، بلوک پاسخ، بلوک‌های جداشده، توکن داخل متن پروژه (رد الگوی توکن تلگرام) و اعتبار پروژه با دکمه/راهنمای رفع.
- **اجرای یک‌کلیکی:** فرمان Tauri `run_export_runtime_check` و دکمه «رباتم را اجرا کن» با بررسی python/node/cargo و پیام ساده بدون ترمینال.
- **تست/مستندات:** `Stage43ExportClarity.test.tsx` (۴ تست)، تست Rust `runtime_check`، صفحه axe `en-export-wizard`، `docs/48-export-clarity.md`.

## مرحله ۴۴ — رفع باگ جریان‌های اصلی (بسط نسخه ۴)

- **تست رگرسیون جریان‌های اصلی:** `quality/v4-core-flows.test.ts` (۴ تست) — بازیابی ژورنال پس از کرش، مهاجرت فایل v1 با پشتیبان خام، جمع‌آوری/بازیابی پشتیبان با نام فارسی/ایموجی، سقف ۲۰ snapshot و بازگردانی IR/ورک‌اسپیس، اجرای شبیه‌ساز قالب welcome بدون خطا، و چرخه طراح دیتابیس (ساخت جدول/ستون، مهاجرت امن با rollback، حفظ داده نمونه در تغییر نام، پشتیبان سریال‌شده، هشدار حذف مخرب).
- **ممیزی:** موارد V4-04 و V4-05 با مراحل ۴۲/۴۳ بسته شدند؛ V4-01/02/03 در ۴۱؛ هیچ P0/P1 بازتولیدشدنی در ساخت/ویرایش/ذخیره/شبیه‌سازی/خروجی نماند.
- **مستندات:** `docs/49-core-flow-bug-sweep.md`.

## مرحله ۴۵ — کارایی و سبکی (بسط نسخه ۴)

- **نمای‌های ثانویه تنبل:** Learn/Community/Examples با `React.lazy` و `Suspense` از چانک ورودی جدا و بعد از اولین رنگ‌آمیزی در زمان بیکاری بارگذاری می‌شوند؛ پیام فارسی/انگلیسی «در حال آماده‌سازی…» جای صفحه سفید را می‌گیرد.
- **تعویق کارهای شروع:** پشتیبان زمان‌بندی‌شده با `scheduleIdleTask` (requestIdleCallback با fallback) اجرا می‌شود.
- **بودجه‌های کارایی v4:** شروع سرد <۲ثانیه، بازکردن پروژه <۱ثانیه، RAM بیکار <۱۸۰MB، نصب‌کننده <۱۵MB، فریم ۶۰fps و سقف باندل در `v4/performance.ts`؛ تست `performance-v4.test.ts` بازکردن پروژه ۵۰۰ بلوکی (۶٫۲۴ms)، اعتبارسنجی ۱۰۰۰ بلوکی (۲۲٫۰۷ms) و diff ۵۰۰ بلوکی (۵٫۴۷ms) را می‌سنجد و `docs/bench/v4-performance-report.json` را می‌نویسد.
- **دروازه CI:** `scripts/bench/check_v4_performance.mjs` گزارش اندازه‌گیری + سقف gzip ورودی/کل + حداقل ۶ چانک JS را بررسی می‌کند و به هر دو `ci.yml` و `docs/templates/ci.yml` اضافه شد.
- **تست/مستندات:** `performance-v4.test.ts` (۲ تست)، به‌روزرسانی تست‌های App/LearningFlow برای انتظار بارگذاری تنبل، `docs/50-performance-lightness.md`.

## مرحله ۴۶ — صیقل تجربه و دیزاین‌سیستم مرتب (بسط نسخه ۴)

- **برچسب کنار آیکون:** دکمه تم در هدر حالا برچسب قابل‌مشاهده روشن/تیره (EN/FA) دارد و نام دسترس‌پذیر خود را نگه می‌دارد؛ هدف لمسی حداقل ۴۴px برای دکمه‌های هدر/آیکونی.
- **حس اسنپ مغناطیسی:** `magneticFeedback` و کلاس `botforge-snap-settling` با انیمیشن فنری و احترام به کاهش حرکت؛ صدا همچنان اختیاری و پیش‌فرض خاموش.
- **توکن‌های طراحی:** مقیاس‌های فاصله/گردی/سایه در `@botforge/ui` به‌عنوان منبع واحد و تست هم‌خوانی با `tokens.css` (تم روشن/تیره/کنتراست بالا و توکن‌های حرکت).
- **بسته بررسی اسکرین‌شات:** `docs/review/v4/` شامل تصاویر کلیدی EN/FA روشن/تیره و چک‌لیست بررسی.
- **تست/مستندات:** `Stage46DesignPolish.test.tsx` (۳ تست)، `packages/ui/src/design-system.test.ts` (۲ تست)، `docs/51-ux-polish-design-system.md`.

## مرحله ۴۷ — پیام‌های خطای انسانی + دکمه رفع (بسط نسخه ۴)

- **موتور رفع خودکار:** `v4/errors.ts` برای رویداد شروع گم‌شده (افزودن /start + پیام خوش‌آمد دوزبانه)، بلوک‌های جداشده (اتصال به زنجیره رویداد)، فیلد خالی/گم‌شده (پیش‌فرض معتبر)، ورودی گم‌شده و توکن داخل بلوک (ماسک کردن).
- **پنل بررسی:** دکمه «درستش کن» برای هر خطای قابل‌رفع (متصل به ورک‌اسپیس Blockly، snapshot undo، ذخیره خودکار و پیام موفقیت) + راهنمایی‌های ملایم غیرمسدودکننده حین ساخت.
- **گزارش‌ها و پشتیبانی:** `v4/support.ts` با پاک‌سازی توکن/کلید، سقف ۱۰۰ گزارش و خلاصه اشتراک‌پذیر؛ «کپی جزئیات برای پشتیبانی» برای همه و فهرست گزارش‌ها فقط در حالت Pro.
- **دیالوگ کرش:** صفحه دوستانه ErrorBoundary با اطمینان از ذخیره خودکار، دکمه کپی جزئیات (با تأیید و پاک‌سازی رازها)، دریافت بسته باگ و بارگذاری دوباره.
- **تست/مستندات:** `Stage47HumanErrors.test.tsx` (۴ تست)، `docs/52-human-errors-fixit.md`.

## مرحله ۴۸ — رفع باگ دور دوم + سناریوهای کاربر واقعی (بسط نسخه ۴)

- **۱۰ سناریوی واقعی سرتاسری:** `quality/v4-real-user-scenarios.test.ts` (۱۰ تست) — ربات خوش‌آمد با دکمه‌ها، فروشگاه (روزانه/خرید/کیف)، کوییز با جایزه، کانال (صف/آمار)، گروه (قوانین/عضویت)، نوبت‌دهی، دستیار آفلاین ایمن، بازی امتیاز، صندوق بازخورد و نظرسنجی با `/start` و `[poll]`؛ همه با IR معتبر و شبیه‌ساز/سناریو سبز.
- **بستن ممیزی:** تمام P1/P2 (V4-01..08) در مراحل ۴۱–۴۷ بسته شد؛ P3ها (V4-09/10) در مرحله ۴۶ رفع شدند؛ مورد باز P0/P1/P2 نمانده.
- **دسترسی/زبان:** locale audit (۰ خطا) و plain-language ok؛ صفحه‌های axe شامل خانه/تنظیمات/ویرایشگر/کیبورد/مأموریت‌ها/خروجی/استقرار/جامعه؛ کاهش حرکت تست‌شده.
- **نصب تمیز ویندوز:** گردش‌کار ویندوز نصب بی‌صدا، smoke ربات اول/خروجی، بررسی‌های drag/usability/quest و اکنون **حذف بی‌صدا و پاک‌سازی داده** را اجرا می‌کند.
- **مستندات:** `docs/53-real-user-scenarios.md`.

## مرحله ۴۹ — انتشار BotForge Studio 4.0.0 (بسط نسخه ۴)

- **هم‌ترازی نسخه ۴٫۰٫۰:** package/Tauri/Cargo/Cargo.lock/app-info (`APP_STAGE=49`)/CLI/تست‌های قرارداد Rust/۳۶ SBOM مثال و تست `quality/release.test.ts`؛ تست مهاجرت v3→v4 رفتار بدون تغییر قالب welcome را تأیید می‌کند.
- **اسناد و دارایی‌ها:** `docs/release-notes-4.0.md` دوزبانه ساده با ارجاع اسکرین‌شات‌ها، `docs/migration-3-to-4.md` (پشتیبان، نصب، حالت مبتدی، خروجی، توکن، برگشت)، `docs/launch-checklist-4.0.md`، `docs/54-release-4.md`؛ ورک‌فلوی `release.yml` نسخه ۴٫۰٫۰ + یادداشت/مهاجرت ۴٫۰ + اسکرین‌شات‌های Learn اضافه؛ سایت، README/README.fa (شروع مبتدی‌اول + لینک آموزش/خروجی/خطا) و CHANGELOG به‌روزرسانی شدند.
- **تست‌های به‌روز:** release/bug-report/updates سبز؛ `tsc --noEmit`، prettier/eslint تمیز.
- **محدودیت‌ها:** امضای کد NSIS نیاز به سرتیفیکیت/سکرت مالک دارد و در این مخزن/محیط موجود نیست (نصب‌کننده امضانشده با SHA-256 و راهنمای SmartScreen منتشر شد؛ مسیر امضا در چک‌لیست ثبت است). Updater با بررسی نسخه/کانال/آزمون‌های `updates` پوشش داده شد و نصب‌کننده ویندوز در CI ساخته و smoke شد.

### شاهد نهایی تأیید مراحل ۴۲–۴۹ (پوش‌شده به GitHub + CI)
- **پوش:** کامیت‌های `33105cb` (۴۲)، `5c01cf7` (۴۳)، `96cf8f0` (۴۴)، `1187e72` (۴۵)، `ecf5445` (۴۶)، `6b155de` (۴۷)، `00878a8` (۴۸)، `5cfe0ba` (۴۹) به‌همراه رفع‌های CI/انتشار `c9775c1`، `419cdb2` و `04467bf` روی `main` پوش شدند.
- **گیت محلی/CI:** `pnpm test` محلی **۳۸۳/۳۸۳** تست سبز (۹۸ فایل)؛ رفع ۴ تست قدیمیِ خروجی/جامعه/statemachine و اضافه‌شدن lazy-load رؤیت‌ها. CI `51270270789` روی `04467bf` تمام ۶ job سبز: Docs، Node (format/lint/typecheck/383 تست/CLI/release smoke/build/بودجه‌ها/a11y/اسکرین‌شات‌ها/walkthrough/quest/drag)، Rust، Python/TS/Rust export. Windows build `51270270793` نیز روی همان کامیت سبز شد (شامل نصب/خروجی/حذف تمیز).
- **بودجه باندل:** با حذف تکرار کاتالوگ‌های زبان Blockly (alias مستقیم به CJS و حذف wrapper تکراری) و هدف `es2022`، خروجی **۷ چانک JS / ورودی ۱۵۸٬۸۱۷ gzip / کل ۵۰۹٬۹۹۰ gzip / CSS ۲۳٬۳۹۵ gzip / خام ۱٬۸۲۸٬۹۷۶** شد؛ دروازه‌های `check_frontend_budgets` و `check_v4_performance` هر دو سبز.
- **انتشار ۴٫۰٫۰:** tag `v4.0.0` روی `04467bf` پوش شد؛ Release workflow `51271178853` موفق شد: https://github.com/khiyarusa/botforge-studio/releases/tag/v4.0.0 با ۱۶ دارایی شامل `BotForge.Studio_4.0.0_x64-setup.exe` (۵٬۰۷۷٬۶۶۲ بایت؛ SHA-256 `c97dc7b396f4ee08d160e00f4e2644e38858fb77cc8b3d634d5d4f1702788138`)، `botforge-studio.exe` (۹٬۵۲۵٬۷۶۰ بایت؛ SHA-256 `3510ec50d77d816bb97b0d9197abcb7ab59d014169d638490fb3f9a6dccbd229`)، `SHA256SUMS.txt`، یادداشت انتشار/مهاجرت ۴٫۰، `demo.gif` و ۱۰ اسکرین‌شات. دانلود مجدد و `sha256sum -c` با نام دارایی GitHub تطابق داشت (checksum ابتدا نام فاصله‌دار داشت و به نام نقطه‌دار واقعی GitHub اصلاح شد؛ workflow نیز اصلاح شد).

## مرحله ۵۰ — ممیزی عمیق، IR نسخه ۵ و سخت‌سازی معماری (تکمیل شد)

- **ممیزی:** `docs/audit/v5-findings.md` با ۹ یافته (P0/P1/P2 باز = ۰؛ P3 امضای ویندوز مالک مرحله ۵۹) و گیت `scripts/audit/v5_audit.mjs`؛ ممیزی وابستگی/مجوز `dependency_audit.mjs` و گیت OSV موجود.
- **IR v5:** `IR_VERSION=5` در TS/Rust؛ مهاجرت v0..v4 با حفظ فیلدهای ناشناس، پیش‌نمایش diff، پشتیبان خام و برگشت در `ir/v5-migration.ts`؛ فیکسچرهای v1..v4 با شبیه‌سازی یکسان؛ کورپوس خرابی و پروژه ۲۵۰۰ بلوکی.
- **خروجی قطعی:** تست طلایی Rust `crates/core/tests/codegen_golden.rs` + `fixtures/golden/codegen-hashes.json` و اسکریپت `codegen_goldens.mjs` برای Python/TypeScript/Rust (بایت‌به‌بایت، بدون زمان خروجی).
- **شاهد CI (سبز):** کامیت `99a5eaf` روی main؛ CI run `51310343452` تمام جاب‌ها موفق (Docs، Node، Python، TypeScript، Rust، Rust export) و Windows build `51310343485` موفق.
- **مستندات:** `docs/55-audit-ir-v5.md` دوزبانه، CHANGELOG/DECISIONS.

## مرحله ۵۱ — سادگی رادیکال ۲: خانه‌ی قصد‌محور (تکمیل شد)

- **خانه ۳ انتخابی:** ساخت ربات/ادامه/یاد بگیر؛ قالب‌ها، نمونه‌ها و تور اول زیر «راه‌های بیشتر»؛ دکمه جست‌وجوی همه‌چیز در هدر/خانه؛ فشرده‌سازی localeها با `packed-locales.ts` و بررسی تازگی در CI برای حفظ بودجه (506,889 gzip < 512,000).
- **جادوگر هدف:** ۶ هدف ساده روی صفحه ساخت پروژه → قالب واقعی (فروشگاه/گروه/کوییز/نوبت/کانال/بازی) با EN/FA و RTL.
- **فرمان‌یاب Ctrl+K:** `v5/command-palette.ts` + `CommandPalette.tsx` با جست‌وجوی فازی/لقب فارسی و انگلیسی روی بلوک/تنظیم/درس/فایل؛ انتخاب بلوک در ویرایشگر اضافه می‌شود؛ حالت خالی آموزنده.
- **تست/مستندات:** `quality/v5-simplicity.test.tsx` (۶ تست)، به‌روزرسانی تست‌ها/اسکریپت‌ها برای افشای تدریجی؛ `docs/56-intent-first-home.md`؛ plain-language/locale/pack audits ✅.
- **شاهد CI (سبز):** کامیت `6df1bec` (شامل رفع‌های `0a1a73e` و `6df1bec`) روی main؛ CI run `51320403436` همه جاب‌ها موفق و Windows build `51320403231` موفق.


## مرحله ۵۲ — آموزش زنده و مأموریت‌ها ۲ (تکمیل شد)

- **زنجیره‌های چهارگانه:** `fixtures/tutorials/v5-quest-chains.json` + `v5/living-tutorials.ts` + `LivingQuestPanel.tsx` برای فروشگاه/گروه/کوییز/نوبت با ذخیره محلی، نقطه‌ها، ادامه بعد از بستن، برگشت یک‌قدمی و پاداش ربات آماده؛ یکپارچه در صفحه یادگیری.
- **مفهوم‌های تصویری:** شش مفهوم با انیمیشن CSS، توضیح یک‌جمله‌ای، سه فریم و تمرین EN/FA در `fixtures/tutorials/v5-concepts.json`؛ دکمه «نشانم بده» در `QuestCoach`.
- **جعبه تمرین و پیشرفت خصوصی:** `v5/sandbox.ts` کپی جدا با ۲۰ snapshot و undo/redo بدون دست‌زدن به پروژه اصلی؛ پیشرفت فقط localStorage و تست ممنوعیت `fetch`.
- **گیت و تست:** `scripts/audit/check_tutorial_steps.mjs` در CI برای قدم خراب/زبان ساده/برابری EN-FA؛ `quality/v5-living-tutorials.test.tsx` (۴ تست)؛ `docs/57-living-tutorials.md`.
- **شاهد CI (سبز):** کامیت `9236ef6` روی main؛ CI run `51322537829` همه جاب‌ها موفق و Windows build `51322537940` موفق.


## مرحله ۵۳ — گسترش قدرت بلوک‌ها و ابزار بازآرایی (تکمیل شد)

- **بلوک‌های تازه:** `schedule_reminder` و `webapp_data_save` با کاتالوگ TS/مدل Rust/سه مولد/شبیه‌ساز/زبان EN-FA/آموزش؛ فیکسچر `v5-block-power.json` و تست Rust `crates/core/tests/v5_blocks.rs` + تست TS.
- **سوکت/بازآرایی/دیتابیس/جست‌وجو:** `v5/socket-converters.ts` + اقدام یک‌کلیکی در ویرایشگر؛ `v5/refactor.ts` (تغییر نام/کاربرد/کپی/تابع قابل‌استفاده با رفتار یکسان شبیه‌ساز)؛ `v5/database-pro.ts` (گراف رابطه، پرس‌وجوی پارامتری امن، هشدار از دست رفتن داده، اعتبارسنجی seed) و اتصال هشدار/پیش‌نمایش در DatabaseDesigner؛ `v5/block-intent.ts` (قصد فارسی/انگلیسی، اخیر/موردعلاقه، درج کیبوردی) و اتصال به جست‌وجوی ویرایشگر.
- **بودجه/تست/مستندات:** `quality/v5-block-power.test.ts` (۵ تست)؛ بودجه JS 511,896 gzip زیر 512,000؛ `docs/58-block-power.md`؛ CHANGELOG/DECISIONS.
- **شاهد CI (سبز):** کامیت `00e121c` (رفع‌های `485dde1` و `00e121c`) روی main با CI run `51332571797` سبز و Windows build `51332571830` موفق.


## مرحله ۵۴ — شبیه‌ساز و دیباگر حرفه‌ای (شاهد CI در انتظار)

- **دیباگر/شخصیت‌ها/بازپخش/بار/رد خطا:** `v5/debugger.ts` (سفر زمان، diff متغیر/جدول، breakpoint، بدون تغییر پروژه/state)، `v5/mock-users.ts` (نقش‌ها و چند کاربر با `fakeUserId` در موتور)، `v5/replay.ts` (ضبط/بازپخش قطعی، سناریو از جلسه/گزارش باگ، کد تست)، `v5/load-sim.ts` (انبوه ۶۰+ و تلاش دوباره ۴۲۹/۵xx/تایم‌اوت)، `v5/error-traces.ts` (بلوک دقیق + توضیح/رفع EN/FA).
- **تست/مستندات:** `quality/v5-debugger.test.ts` (۵ تست)؛ `docs/59-simulator-debugger.md`؛ CHANGELOG/DECISIONS؛ بودجه JS 511,899 gzip زیر 512,000.


## مرحله ۵۵ — خروجی، استقرار و بهره‌برداری یک‌کلیکی (شاهد CI در انتظار)

- **اسکنر/گاوصندوق/استقرار/راهنما:** `v5/secret-scanner.ts` + گیت توکن در ExportDialog/DeployDialog و الگوهای گسترده‌شده `clarity.ts`؛ `v5/token-vault.ts` روی کی‌چین Tauri بدون localStorage؛ `v5/deploy-safety.ts` (پشتیبان قبل استقرار، dry-run مهاجرت، برگشت)؛ `v5/operate.ts` (راهنمای کپی‌پیست سه هدف/سه زبان + گزارش زنده‌بودن)؛ `scripts/release/clean_machine_smoke.mjs` و گام CI.
- **تست/مستندات:** `quality/v5-export-deploy.test.ts` (۵ تست)؛ `docs/60-export-deploy-operate.md`؛ CHANGELOG/DECISIONS؛ بودجه JS 511,735 gzip زیر 512,000.
- **شاهد CI (سبز):** کامیت‌های `bfb7f17`، `a35cba5` و `0ff490a` روی main؛ CI run `51338731758` همه جاب‌ها موفق و Windows build `51338731884` موفق.


## مرحله ۵۶ — کارایی و سبکی برای سیستم‌های ضعیف (تکمیل شد)

- **بودجه/بنچمارک/پروفایل:** `v5/performance.ts` + `scripts/bench/check_v5_performance.mjs` + `v5/offline.ts`؛ گزارش `docs/bench/v5-performance-report.json` (۲۰۰۱ بلوک/۵۰ جدول، open500=4.55ms، open2000=7.07ms، validate=44.42ms، virtualization=0.67ms، visible=188)؛ `scripts/bench/weak_profile.mjs` با ۴x CPU/۱۲۸MB/آفلاین (۵٫۴۵۸s، ۱۱٫۴MB heap، `docs/bench/v5-weak-profile-report.json`)؛ کاهش بسته به 510,686 gzip (<510,976) و ورودی 164,285 (<165,888).
- **تست/مستندات:** `quality/v5-performance.test.ts` (۳ تست)؛ `docs/61-performance-lightness.md`؛ CHANGELOG/DECISIONS.
- **شاهد CI (سبز):** کامیت `2afef63` روی main؛ CI run `51340418789` همه جاب‌ها موفق (شامل پروفایل ضعیف و بودجه‌های v5) و Windows build `51340418745` موفق.


## مرحله ۵۷ — دیزاین‌سیستم زنده، دسترسی‌پذیری و RTL (تکمیل شد)

- **طراحی/RTL/CSS:** `v5/design.ts` (تم/حرکت/آینه آیکون/چک‌لیست) + استایل‌های تایپوگرافی عدد هم‌عرض، `focus-visible`، حداقل ۴۴px، `overflow-wrap`، `min-width:0`، قرینه RTL و شبکه‌های بزرگ‌نمایی.
- **a11y/مقیاس/بصری:** اصلاح ARIA فرمان‌یاب و افزودن اسکن `en-command-palette`/`en-intent-wizard`/`fa-command-palette`/`fa-intent-wizard` به axe (۳۰ صفحه، ۰ blocking، `docs/bench/a11y-report.json`)؛ `scripts/a11y/scale_check.mjs` (۱۲۵٪/۱۵۰٪ EN/FA بدون بریدگی، `docs/bench/v5-scale-report.json`)؛ `scripts/screenshots/visual_review.mjs` + بسته تازه ۶۴ تصویری `docs/screenshots` + مانیفست هش و چک‌لیست امضاشده در `docs/review/v5/`.
- **تست/مستندات:** `quality/v5-design-a11y.test.tsx` (۲ تست)؛ `docs/62-accessibility-rtl.md`؛ CHANGELOG/DECISIONS.
- **شاهد CI (سبز):** کامیت `112c028` روی main؛ CI run `51343130752` همه جاب‌ها موفق (شامل axe ۳۰ صفحه، مقیاس ۱۲۵/۱۵۰، مانیفست بصری) و Windows build `51343130708` موفق.


## مرحله ۵۸ — قابلیت اطمینان، امنیت، حریم خصوصی و باگ‌گیری (تکمیل شد)

- **ژورنال/پشتیبان/امنیت/حریم خصوصی:** `v5/journal.ts` + `scripts/audit/kill_test.mjs` (SIGKILL واقعی، ۱۰ اجرا، `docs/bench/v5-kill-test-report.json`)؛ `v5/backup-pro.ts`؛ CSP سخت‌گیرانه در `tauri.conf.json` + `v5/security.ts` + `docs/security-review-v5.md`؛ `v5/privacy.ts` + صفحه حریم خصوصی EN/FA داخل AdvancedPanel؛ بسته پشتیبانی شفاف با redact.
- **تست/مستندات:** `quality/v5-reliability.test.tsx` (۵ تست شامل sweep نهایی اسپم/دسترسی/ورودی خراب)؛ `docs/63-reliability-security-privacy.md`؛ CHANGELOG/DECISIONS؛ بودجه JS 510,819 gzip زیر 510,976.
- **شاهد CI (سبز):** کامیت‌های `90496dd` و رفع `3d60d76` روی main؛ CI run `51346729893` همه جاب‌ها موفق و Windows build `51346729899` موفق.


## مرحله ۵۹ — انتشار BotForge Studio 5.0.0 (تکمیل شد)

- **هم‌ترازی نسخه ۵٫۰٫۰:** package/studio/Tauri/Cargo/Cargo.lock/app-info(stage 59)/CLI/ops/ErrorBoundary/قرارداد ۴ کریت/۳۶ SBOM؛ `quality/release.test.ts` نسخه و اسناد ۵٫۰ را بررسی می‌کند.
- **اسناد و ورک‌فلو:** `docs/release-notes-5.0.md` دوزبانه، `docs/migration-4-to-5.md` (با برگشت و پشتیبان IR خام)، `docs/launch-checklist-5.0.md` (شامل پایش پس از انتشار و محدودیت امضای مالک)، `docs/64-release-5.md`؛ `release.yml` برای نام دارایی‌های ۵٫۰ + smoke ماشین تمیز؛ `windows-build.yml` با smoke نصب/نصب مجدد-ارتقا/حذف؛ `site/index.html`، README/fa، docs/25، CHANGELOG/DECISIONS، مانیفست بصری ۶۴ اسکرین‌شات تازه.

### شاهد نهایی انتشار ۵٫۰٫۰
- **شاهد CI و تگ:** کامیت `4e1411e` روی main و تگ `v5.0.0`؛ CI run `51351073404` همه جاب‌ها موفق؛ Windows build `51351073369` موفق (نصب/نصب مجدد-ارتقا/حذف تمیز + release smoke). Release workflow run `51352467863` موفق.
- **GitHub Release:** https://github.com/khiyarusa/botforge-studio/releases/tag/v5.0.0 — نام **BotForge Studio 5.0.0**؛ دارایی‌ها شامل `BotForge.Studio_5.0.0_x64-setup.exe` (۵٬۰۸۷٬۰۵۳ بایت؛ SHA-256 `3bc96d5240ac6002638bc51b4392b860763ad95a7cee58fcbaa87c00f9cf8d7c`)، `botforge-studio.exe` (۹٬۵۴۰٬۰۹۶ بایت؛ SHA-256 `e57fafcac583ab54876c8c11d7e29c418bb3993389dccd33275bdad0f2a66e03`)، `SHA256SUMS.txt`، `release-notes-5.0.md`، `migration-4-to-5.md`، `demo.gif` و ۱۰ اسکرین‌شات. دانلود مجدد و `sha256sum -c SHA256SUMS.txt` مطابقت کامل داشت.
- **محدودیت‌های صادقانه:** نصب‌کننده و updater بدون امضا هستند (گواهی/سکرت فقط در اختیار مالک)؛ راهنمای SmartScreen و بررسی SHA-256 در یادداشت/سایت/چک‌لیست ثبت شد و هیچ امضای جعلی ادعا نشد.
- **جمع‌بندی v5:** مراحل ۵۰ تا ۵۹ با کامیت‌های جداگانه پوش‌شده و CI سبز ثبت شدند؛ IR v5 و خروجی قطعی، خانه سه‌انتخابی/جادوگر هدف، آموزش زنده/زنجیره‌ها، بلوک‌ها و بازآرایی، دیباگر حرفه‌ای، خروجی/استقرار امن، کارایی ضعیف، دیزاین/RTL/a11y، امنیت/حریم خصوصی و انتشار ۵٫۰٫۰ همه با تست و شاهد مستند شدند.

## v6 Stage 60 — Truth audit & measurement harness (pending CI evidence)

- **Harnesses (run in CI from stage 60):** `scripts/v6/canvas_share.mjs` (self-test + 24-combo share report; expected-fail until stage 61), `scripts/v6/text_layout_guard.mjs` (synthetic fixture self-test + DOM guard; expected-fail until stage 64), `scripts/v6/screenshot_matrix.mjs` (fa/en × light/dark × 1024/1280/1440 matrix; `--baseline` captured 40 images at 1280×800 into `docs/screenshots/v6-baseline/`). Reports: `docs/bench/v6-canvas-share.json` (0/24 passing, min 27.9%), `docs/bench/v6-text-layout-guard.json` (24 violations, `span.toolbar-label` wrapping vertically).
- **Copy audit:** `docs/audit/v6-copy-audit.md` + `.json` (4 locale ban-list-ish hits + README line 7 + brochure-voice list; stage 65 worklist).
- **Vertical-letter audit:** `docs/audit/v6-vertical-letter-audit.md`, BUGLOG BL-024 (root-cause class, fixes in stage 64).
- **Perf baseline:** `docs/bench/v6-perf-baseline.json` + BENCHMARKS.md (cold start 2.37 s, open500 1.54 s, pan/zoom 1000 median 16.7 ms, v5 export/installer/RAM references).
- **DatabaseDesigner E2E:** `scripts/v6/database_e2e.mjs` → `docs/bench/v6-database-e2e.json` (visual schema `notes` + migration v1 stored in IR; score-game template players + 2 migrations; exported Python migrations list 3 SQL files and 11 bot/migration tests pass).
- **CI artifact fix:** uploads failure-only + 1-day retention in `ci.yml`; Windows binaries only on tags/manual dispatch; record in DECISIONS.md.
- **No user-facing behavior changed in stage 60.**
- **شاهد CI (سبز):** کامیت `a3e5671` روی main (پس از `cb08092`، `1e94910`، `93a64f3`)؛ CI run `51563316085` همه جاب‌ها موفق (شامل هر سه هارنس v6 و screenshot tests) و Windows build `51563316142` موفق.
- **Note on old quota failure:** run `51554426017` failed only at upload steps; run `51554425953` failed only at Windows installer upload; both causes were artifact quota. New CI uploads only on failure with 1-day retention and gates Windows binaries to tags/manual dispatch.

## v6 Stage 61 — Full-screen canvas shell (pending CI evidence)

- **Shell:** `.app-editor` hides the old global header and fills 100vh; 44px top bar (icon Home, inline project rename on double-click/pencil, quiet save dot+word, Run/Preview, Export, undo/redo, overflow menu with language/theme/Advanced settings/keyboard canvas), 48px physical-right rail in en+fa (search, help, problems, simulator, database, export, settings), floating icon tools strip, floating search panel, collapsible side panel. Workspace tabs remain available (compact top-center when >1 project).
- **Canvas gate:** `docs/bench/v6-canvas-share.json` → **24/24 pass**, min **89.85%** (1024×768), 90.96% at 1280×800; CI step now hard-fail (no expected-fail).
- **Property tests:** `apps/studio/src/v6/contracts.ts` (`requires`/`ensures`) + `shell-layout.ts` + `quality/v6-shell.test.ts` (400 random viewports >=1024×640, contract error on tiny viewport, fa/en parity).
- **Screenshots:** `docs/screenshots/v6-shell/` (en/fa × light/dark home + editor at 1280×800, report.json asserts top bar 44px, rail physical right, canvas >=85% at 1280 and 1024).
- **Regressions handled:** unit tests for tabs, toolbar dialogs, search and export pass; old header buttons were rehoused into rail/floating tools/overflow without deleting features. Legacy selectors updated in screenshot/bench scripts to open the simulator panel via rail.
- **Text guard:** visible violations 24 → 0; full class hardening + hard-fail stays scheduled for stage 64.
- **Budget note:** JS gzip total 511,839 B / entry 166,491 B (v6 gate explicitly set to 511,999 / 172,032 in DECISIONS; +0.17%, far below the 10% ceiling; stage 67 tightens).
- **شاهد CI (سبز):** کامیت `d1e61f2` روی main (پس از `9f4fdad`، `15142c5`، `9476e43`، `3854023`، `a5b52e5`، `fa41085`، `58af2a2`، `03ce8be`، `9ca2aaf`، `c5457fe`)؛ CI run `51580924431` همه جاب‌ها موفق (شامل axe ۳۰ صفحه، screenshot tests ۶۵ تصویر، canvas gate، weak profile، walkthrough و quest) و Windows build `51580924649` موفق.

## v6 Stage 62 — Floating panels + contextual right sidebar (تکمیل شد)

- **Panel system:** `apps/studio/src/v6/panel-state.ts` (+ `quality/v6-panels.test.ts`): validated state machine (one active panel, pin toggle, width clamped 260–300), persisted per project (`botforge.v6.panels.v1.<id>`), 500 random actions property test + contract errors. Side panel floats over canvas with pin + resize handle (pointer + keyboard/Home/End), Escape closes topmost/returns focus to canvas, Alt+1/2/3/4/8 shortcuts.
- **Contextual right sidebar:** `V6Panels.tsx` renders selected/hovered block help via `explainBlock` (what it does, example, common mistake, Show me focuses block), current lesson step/tip + progress, and Project check problems with click-to-jump; coverage test proves every CORE_BLOCKS type and every category has fa+en help.
- **Palette + inspector:** search-first palette panel with max 3 project suggestions, recent/favourites row, collapsed categories, click/keyboard add and drag-to-canvas drop; inspector edits key fields grouped plainly, inline number/required validation, advanced fields behind one disclosure.
- **Evidence:** `docs/screenshots/v6-panels/` (16 PNGs: fa/en × light/dark × help/search/inspector/simulator, report.json asserts panel visible/width and Esc focus on canvas); `docs/bench/v6-text-layout-guard.json` now scans 40 screens incl. 5 panel-open states → 0 violations; canvas gate remains 24/24 (min 89.85%).
- **Budget note:** total JS gzip 516,886 B / entry 170,902 B; explicit gate 520,000 / 172,032 recorded in DECISIONS (far below +10%; stage 67 tightens).
- **شاهد CI (سبز):** کامیت `758b592` (پیاده‌سازی) و `5820201` (هم‌ترازی دروازه بودجه v4 با سقف مستند 520,000) روی main؛ CI run `51590021287` همه جاب‌ها موفق (Docs، Node شامل تست‌ها/بیلد/بودجه‌های frontend، v4 و v5، canvas gate، screenshotها و panel screenshots، text guard 40 صفحه، axe، walkthrough و quest، Rust و export checks) و Windows build `51590021256` موفق. تست محلی: `v6-panels` و `v6-shell` (۷ تست) سبز، build 516,886 gzip، check_v4/v5/frontend budgets سبز، panel_screenshots ۱۶ تصویر pass.
- **تثبیت CI (BL-025):** کامیت `a264f7e` — تست `EditorView.test.tsx` برای دیالوگ اعتبارسنجی (debounce ۱۸۰ms) در بار موازی CI یک‌بار تایم‌اوت ۱ ثانیه‌ای گرفت؛ timeout صریح ۵ ثانیه با همان assertion داده شد و علت در `BUGLOG.md` ثبت شد. CI run `51595042058` و Windows run `51595042361` روی `a264f7e` سبز.

## v6 Stage 63 — BotForge motion & identity system (CI fix in verification)

- **Motion language:** `docs/92-motion-identity.md` — اصل «حرکت = چه چیزی عوض شد»، سقف ۲۴۰ms برای chrome، ease-out/bounce، حرکات ممنوع (متن خواندنی/خطا)، جدول تفاوت عمدی با Pythonia و توکن‌های حرکت.
- **Settings state machine:** `v6/motion.ts` با `on | reduced | off`، `normalizeMotionSetting` (migrate کردن `reduceMotion: true` قدیمی به `reduced`)، `effectiveMotion` (OS prefers-reduced-motion → reduced؛ `off` صریح همیشه off)، persist در settings و UI (چک‌باکس کاهش حرکت + select سه‌حالته در Advanced، EN/FA). `data-motion` و `data-reduced-motion` روی `<html>`.
- **حرکت‌های پیاده‌سازی‌شده:** نشستن فنری بلوک (`botforge-block-land`)، رسم سیم اتصال (`v6-wire-draw`)، درخشش هدف معتبر/کم‌نور شدن نامعتبرها حین درگ، پالس یک‌باره Run-ready، جرقه موفقیت روی بلوک اجراشده در شبیه‌ساز، slide/fade پنل‌ها، crossfade راهنمای سایدبار، stagger یک‌باره خانه، glide هایلایت آموزش. همه با کلاس‌های timer/cancel-safe و بدون وابستگی جدید.
- **Reduced motion:** همه انیمیشن‌های جدید در `[data-reduced-motion="true"]`، `[data-motion="reduced"]`، `[data-motion="off"]` و `@media (prefers-reduced-motion: reduce)` خاموش‌اند؛ helperهای JS نیز وقتی حالت full نیست کلاس اضافه نمی‌کنند (تغییر وضعیت فوری).
- **تست‌ها/شاهد:** `quality/v6-motion.test.ts` (۱۱ تست شامل ۵۰۰ تایمینگ تصادفی interrupt، persist هر سه حالت، cleanup کلاس‌ها، سقف ۲۴۰ms)؛ `scripts/v6/motion_screenshots.mjs` → 20/20 check و ۲۰ تصویر در `docs/screenshots/v6-motion/` (fa/en × light/dark × home/help/simulator، OS reduced، off، بدون کلاس حرکت و پنل فوری)؛ canvas gate 24/24 با min 89.85٪؛ drag benchmark: ۱۰۰۰ بلوک median 16.7ms (~60fps target met، same as baseline)؛ bundle 517,931 B total / 171,782 B entry gzip (gates unchanged 520,000 / 172,032).
- **Identity check:** پالت warm paper/plum + violet/coral + block-family pastels، شکل‌های clay با radius نرم و سایه لبه پایین، آیکون‌های rounded-stroke + mascot خودی، پوسته VSCode-like با rail فیزیکی راست و پنل‌های شناور، حرکت settle/draw/spark نه نمایش ذرات تمام‌صفحه؛ جدول کامل در `docs/92-motion-identity.md`.
- **شاهد CI (سبز):** کامیت `3ec4fbe` (پیاده‌سازی) و `cac913b` (رفع `clippy::items_after_test_module` در `crates/export-common/src/database.rs`؛ موارد `MigrationPreservationCheck` و تابع `migration_preservation_check` قبل از `mod tests` قرار گرفتند) روی main؛ CI run `51611126081` همه جاب‌ها موفق (Docs، Node با ۴۳۵ تست، motion screenshots ۲۰ تصویر، canvas/text guards، a11y، budgets، Rust fmt/clippy/tests و export checks) و Windows build `51611126204` موفق. تست محلی رفع: `cargo fmt --check`، `cargo clippy -p botforge-export-common --all-targets -- -D warnings` و `cargo test -p botforge-export-common` (۷ تست) سبز.
## v6 Stage 64 — Text-layout regression (CI in verification)

- **Root-cause fixes:** shared `packages/ui` `bf-text` / `bf-text-label` / `bf-text-code` utilities and measurement contract; removed global/prose `overflow-wrap: anywhere` in favor of `break-word`; flexible toolbar widths (editor toolbar remains icon-only); `min-width: 0` floors; font-settle/resize Blockly label relayout (`observeTextRelayout`); simulator chat bubbles use `dir="auto"` for correct `/start` bidi in Persian.
- **Gates:** `scripts/audit/check_text_layout_styles.mjs` style grep gate; DOM guard hard-fail (40 screens, 0 violations); 360-shot screenshot matrix (fa/en × light/dark × 1024/1280/1440 × 100%/125% text scale, 15 screens including all 5 panel states, long project name, long block labels) with DOM scan per shot and committed thumbnail pixel baselines (`docs/review/v6-text-matrix/`); two consecutive full matrix runs: 0 violations, 0 diffs.
- **Property/contract tests:** `packages/ui/src/text-layout.test.ts` (500 random fa/en/mixed/emoji strings at random label/chip/sidebar widths, detector cases, utility CSS assertions); `apps/studio/src/quality/v6-text-layout.test.tsx` (500-string fuzz, CSS source sweep, relayout frame coalescing/listener cleanup).
- **Evidence:** `docs/93-text-layout-regression.md`, `docs/bench/v6-text-layout-matrix.json` (24 combos / 360 shots / 0 DOM violations / 0 diffs), `docs/bench/v6-text-layout-guard.json` (40 screens / 0 violations), 16 curated full-size captures in `docs/screenshots/v6-text-layout/`; shell/panel/motion screenshot suites, canvas gate (24/24, min 89.85%) and budget gates pass locally; BUGLOG BL-024 closed.
- **Snapshot updates:** regenerated stage 61–63 shell/panel/motion PNGs because text buttons and chat bubbles now render without fixed-width wrapping and with correct bidi direction; full-size matrix screenshots stay as CI artifacts, committed baselines are quarter-size PNGs.
- **شاهد CI (سبز):** کامیت `2ac996a` روی main؛ CI run `51654768617` همه جاب‌ها موفق (شامل style gate، DOM guard سخت‌گیرانه، matrix ۳۶۰ اسکرین‌شات، canvas/shell/panel/motion screenshots، budgetها، Rust و export checks) و Windows build `51654768602` موفق.
## v6 Stage 65 — Human copy sweep (CI in verification)

- **Copy sweep:** rewrote the stage-60 audit list to zero in EN/FA locales and both READMEs (tagline/home/eyebrow/subtitle, examples, curated shop, About); replaced generic crash heading with “The screen could not be shown” / «نمایش صفحه ممکن نشد» while keeping what/why/fix and details disclosure. Packed locales refreshed (2,303 keys parity, 0 errors).
- **About + creator:** added About at the end of Advanced with neutral description, version, and exact `Amin · Telegram @mozrd` small (0.72rem) last line; appears only there (not READMEs). `about_screenshots.mjs` asserts one visible occurrence, last element, small font, and captures 4 fa/en light/dark screenshots in `docs/screenshots/v6-about/`; visually reviewed EN/FA.
- **Tests/gates:** `scripts/audit/check_ban_list.mjs` 19-rule CI gate + planted-phrase `--self-test` (0 hits over locales/READMEs); `quality/v6-copy.test.tsx` deterministic randomized key/placeholder parity property across all keys + About UI; existing error tests updated and green; copy audit closed (`docs/94-copy-sweep.md`).
- **Human read-aloud spot-check:** home (EN/FA), editor empty helper, About, three common errors, and README intros recorded in `docs/94-copy-sweep.md`; all read direct and natural, no ad voice.
- **Regressions:** text-layout matrix (360 shots, 0 DOM violations, 0 diffs), text guard (40 screens, 0 violations), locale/packed audits, shell/panel/motion screenshots pass locally; baselines updated for changed home/about copy.
- **شاهد CI (سبز):** کامیت `4a5340f` روی main؛ CI run `51662436044` همه جاب‌ها موفق (شامل ban-list gate + self-test، locale/packed audits، 442 تست، matrix ۳۶۰ اسکرین‌شات، About screenshots، budgetها، Rust/export) و Windows build `51662436087` موفق.
## v6 Stage 66 — Beginner flow and DatabaseDesigner (CI in verification)

- **Beginner flow:** new-project primary view now shows 3 intent cards (Shop/Group/Quiz); Booking/Channel/Game sit under “More bot types / گونه‌های دیگر ربات” disclosure. Home primary actions remain 3, templates/examples reachable in 2 clicks. Audit table and timed walkthrough in `docs/95-beginner-flow-database.md`: unaided first bot EN 7.9 s / FA 4.0 s (target 180 s), `/shop` → simulator reply, in `docs/bench/v6-beginner-flow.json`.
- **Tutorials:** contextual sidebar unchanged; new property tests verify every lesson/quest/gallery tour has steps and next/back/skip/exit resolve without dead ends (contract error on empty tour).
- **DatabaseDesigner:** `database_e2e.mjs` proves visual `notes` schema + migration stored in IR, template database, Python export tests/migrations, and all three exported fixture migrations (identical tables/columns + additive `note` ALTER; fake-Telegram migration tests). Random schema property (80 visual schemas) checks exact table/column migration output. CI runs e2e + beginner flow steps. Evidence `docs/bench/v6-database-e2e.json`, fa/en database screenshots in `docs/screenshots/v6-text-layout/`.
- **شاهد CI (سبز):** کامیت `4604e00` روی main؛ CI run `51667483740` همه جاب‌ها موفق (شامل beginner flow fa/en، DatabaseDesigner e2e، property tests، matrix/text guard، budget و export checks) و Windows build `51667483757` موفق.
## v6 Stage 67 — Weak-system performance (CI in verification)

- **Measurements:** entry 172,025 B gzip (gate 172,032), total JS 518,371 B gzip; 1,000-block median 16.7 ms (~60 fps), 5,000-block median 16.7 ms / 4,975 hidden via culling; weak profile unchanged (4× CPU/128 MB, ~5.5 s, 11.4 MB heap); v5 perf re-generated open500 4.5 ms / open2000 10.5 ms / validate2000 95.8 ms.
- **Gate tightened:** total JS budget 520,000 → **519,000 B** in budget modules, CI scripts, tests, and refreshes; no loosening; entry gate unchanged 172,032 B. Docs `docs/96-performance-v6.md`, CHANGELOG, DECISIONS.
- **Properties kept:** Rust golden codegen hashes remain byte-identical; culling correctness covered by canvas-feel/v5-performance tests; no new dependency or TS rewrite.
- **شاهد CI (سبز):** کامیت `cea2a9d` روی main؛ CI run `51670023363` همه جاب‌ها موفق (با gate سخت‌تر 519,000 B و bundle 518,371 B) و Windows build روی همان commit سبز.
## v6 Stage 68 — Hardening (CI in verification)

- **Contracts/properties:** consolidated suite green (canvas 400 viewports, panels 500 actions, motion 500 timings, text 500 strings, copy 2303-key parity, tours total, 80 random schemas, golden codegen). **Mutation spot-check:** rail 48→160 made `v6-shell` fail; restored and green, no diff left. Evidence `docs/97-hardening-v6.md`.
- **A11y/security/bugs:** 30-screen axe 0 blocking, 125/150% scale, reduced-motion 20 checks, keyboard path, deep audit 9/9, secret/dependency/SBOM/OSV/restore gates, fake Telegram/offline, no open BUGLOG items, ban gate green, creator corner only About. No new dependency.
- **شاهد CI (سبز):** کامیت `15cab49` روی main؛ CI run `51672339725` همه جاب‌ها موفق و Windows build موفق.

## v6 Stage 69 — Release 6.0.0 (verified)

- **Release commit:** `6f10a69` (release prep) + `dfa7a39` (lint fix removing unused import in local verification script). Tag `v6.0.0` pushed on `dfa7a39`.
- **CI/Windows green:** Linux CI run `51680975330` all jobs success on `dfa7a39` (Node tests/build/budgets/a11y/text matrix/beginner/database, Python/TS/Rust export tests, Rust fmt/clippy/tests; one apt-stuck runner was cancelled and the failed Rust job rerun green). Windows build run `51680975307` success on `dfa7a39` including new installed-app launch smoke, clean install, reinstall/upgrade and uninstall.
- **Release workflow:** run `51683745875` success on `v6.0.0`; published https://github.com/khiyarusa/botforge-studio/releases/tag/v6.0.0 (not draft/prerelease, 23 assets) including `BotForge.Studio_6.0.0_x64-setup.exe` (5,089,216 B, SHA-256 `2a5cf317daa650eb092ff0e6d66409cd3675df50e0761731fc02e25248de2124`), `botforge-studio.exe` (9,490,944 B, SHA-256 `b13800b9b8dd1e5866b951496359d0f7af489c31de3b0c68fff4d256b5eb2a30`), `SHA256SUMS.txt`, bilingual release notes, migration guide, demo.gif, old key shots and 7 real v6 shell/database/About screenshots. Downloaded assets verified with `sha256sum -c SHA256SUMS.txt` (both OK).
- **Verification:** `docs/release/v6-verification.md`, `docs/bench/v6-release-verification.json`, `docs/bench/v6-release-assets.json`, `docs/launch-checklist-6.0.md` complete. Local checks: 28 targeted release/error/update/perf tests; format/lint/typecheck/build; golden codegen deterministic; Rust fmt + IR/export-common tests; ban gate 19 rules; deep audit 9/9; 36 SBOM supply chain; budgets (519,000 total / 172,032 entry); beginner EN 4.7s / FA 3.1s; DatabaseDesigner e2e; shell/panel/motion/about screenshots; text matrix 360 shots 0 DOM/0 diffs; release smoke and clean-machine smoke.
- **Signing limitation:** installer/updater remain unsigned; no signing certificate/secret exists in repo/CI. SmartScreen and SHA-256 verification instructions are in notes, site and install guide; no signing was claimed.
- **Repository visibility note:** `gh api repos/khiyarusa/botforge-studio` reports `private: false` / `visibility: public` during stage 69 verification (repository created 2026-12-20). No visibility change was made by the agent, per rules. Owner should confirm repository visibility directly.

### v6 final summary (stages 60–69)

| Stage | Feature | Commit / green evidence |
|---|---|---|
| 60 | Truth audit and measurement harnesses | `a3e5671`, CI `51563316085`, Windows `51563316142` |
| 61 | Full-screen canvas shell ≥85% | `d1e61f2`, CI `51580924431`, Windows `51580924649` |
| 62 | Floating panels + contextual sidebar | `758b592` / `5820201`, CI `51590021287`, Windows `51590021256` |
| 63 | BotForge motion + reduced motion | `3ec4fbe` / `cac913b`, CI `51611126081`, Windows `51611126204` |
| 64 | Vertical-letter eradication + 360-shot matrix | `2ac996a`, CI `51654768617`, Windows `51654768602` |
| 65 | Human copy, ban gate, About creator corner | `4a5340f`, CI `51662436044`, Windows `51662436087` |
| 66 | Max-3 beginner flow, tutorials, DatabaseDesigner e2e | `4604e00`, CI `51667483740`, Windows `51667483757` |
| 67 | Tightened weak-system performance budgets | `cea2a9d`, CI `51670023363`, Windows `51670023319` |
| 68 | Contracts, property suite, a11y/security hardening | `15cab49`, CI `51672339725`, Windows `51672339757` |
| 69 | Release 6.0.0 | `dfa7a39`, CI `51680975330`, Windows `51680975307`, Release `51683745875` |

- **Budget table (v6 final):** JS total 518,371 B gzip (gate tightened 519,000 B; v5 baseline 510,976 B, <10% ceiling 562,073 B); entry 172,025 B (gate 172,032 B); CSS 27,598 B; 9 chunks; largest chunk raw 753,873 B (lazy Blockly); drag 1,000 blocks median 16.7 ms (~60 fps); canvas share 89.85–90.96% across 24 viewport/locale/theme combos; weak profile 4× CPU/128 MB ~5.5s/11.4 MB heap.
- **Milestone (stages 60–69):** completed in ten separate stages with pushed commits, green CI + Windows evidence, 6.0.0 release assets/checksums verified, and honest unsigned + visibility notes recorded.
