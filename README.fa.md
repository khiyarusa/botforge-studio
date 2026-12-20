# BotForge Studio

[English](README.md) · فارسی

**بلوک بچین، ربات جدی بساز.** استودیوی اوپن‌سورس ویندوز ۱۰ و ۱۱ برای ساخت ربات تلگرام پیشرفته با بلوک‌های گوگولی شبیه Scratch، بدون دانش برنامه‌نویسی، با خروجی تمیز و مهندسی‌شده در **Python، TypeScript و Rust**.

## اصل‌های غیرقابل مذاکره
1. **قدرت واقعی** بدون سقف پایین: گروه، کانال، فروشگاه، پرداخت، بازی، دیتابیس، هوش مصنوعی، API و مینی‌اپ.
2. **منوی گوگولی و ساده**؛ عمق پشت دکمه «حرفه‌ای» پنهان می‌شود، حذف نمی‌شود.
3. **بدون باگ با ساختار درست:** سوکت تایپ‌دار، IR نسخه‌دار، شبیه‌ساز و تست مشترک سه زبان.
4. **انگلیسی زبان اصلی، فارسی راست‌چین کامل** با فونت‌های درست، اعداد فارسی و تقویم جلالی.
5. **کد مال خودت است:** تک‌فایلی یا چندفایلی، دیتابیس و هاست به انتخاب خودت.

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
- از صفحه خانه روی **پروژه جدید** بزنید یا یک قالب آماده انتخاب کنید (خوش‌آمد، فروشگاه، پشتیبانی، نگهبان گروه، برنامه‌ریز کانال، رزرو نوبت، مسابقه). قالب‌ها از بلوک‌های واقعی ساخته شده‌اند و قبل از ویرایش اعتبارسنجی می‌شوند.
- بلوک‌ها را از جعبه‌ابزار رنگی بکشید یا با کلمه ساده فارسی/انگلیسی جست‌وجو کنید. پک غول تلگرام مرحله ۰۷ مجموعاً ۴۹ بلوک دارد: دستورها، پیام‌ها، دکمه‌ها، عکس، فایل، ورود به گروه، واکنش، نظرسنجی، زمان‌بندی، رسانه، کیبورد شیشه‌ای و معمولی، ویرایش/حذف/سنجاق، پست کانال، صف انتشار با تأیید و آمار، مدیریت گروه (اخطار/سکوت/بن/نقش) و بلوک‌های کمکی. نتیجه جست‌وجو در مرکز بوم اضافه می‌شود.
- سوکت‌های مقدار گرد تایپ‌دارند (متن، عدد، درست/نادرست، کاربر، پیام، لیست، جدول). قطعه اشتباه وصل نمی‌شود و دلیل ساده همراه راه‌حل نشان می‌دهد.
- بلوک‌های خطرناک (`ban_user`، `broadcast_message`، `set_role`) قبل از ماندن در بوم تأیید صریح می‌خواهند و پروژه‌های دارای این بلوک‌ها بنر هشدار ساده نشان می‌دهند.
- نوار ابزار واگرد، از نو، بزرگ‌نمایی، کوچک‌نمایی و جای‌دادن بلوک‌ها دارد. با **حرفه‌ای ← نمایش ابزارهای حرفه‌ای** کپی/تکرار، گروه‌بندی و جمع‌کردن، بازکردن، مرتب‌کردن و نقشه کوچک بوم ظاهر می‌شود.
- کارها خودکار ذخیره می‌شود و قبل از بسته‌شدن یا مخفی‌شدن صفحه هم نوشته می‌شود. **ذخیره فایل** یک فایل نسخه‌دار `.botforge` می‌دهد و **باز کردن فایل** آن را وارد می‌کند و فایل خراب را با زبان ساده توضیح می‌دهد.

### بررسی و آزمایش بی‌خطر
- کارت **بررسی پروژه** IR نسخه‌دار را اعتبارسنجی می‌کند و هر مشکل را ساده و دوزبانه توضیح می‌دهد: چه شد، کجاست و چطور درست می‌شود. با کلیک روی هر خطا همان بلوک پیدا و برجسته می‌شود.
- شبیه‌ساز **رباتت را امتحان کن** یک چت نمایشی با کاربر فرضی، گزینه گروه/مدیر آزمایشی، دکمه‌ها، متغیرها و سطرهای زنده و اجرای قدم‌به‌قدم است و بلوک فعال را روشن می‌کند. هیچ توکن واقعی یا اینترنتی لازم نیست.
- کارت **تست‌های سناریویی** می‌گذارد بنویسی «این را بفرست، ربات باید این را جواب بدهد»، آن را داخل اپ اجرا کنی و سناریوها در پروژه بمانند.
- `.botforge` نسخه ۲ شامل IR نسخه‌دار، سناریوها و workspace ویرایشگر است. فایل‌های نسخه ۱ با مهاجرت خودکار، پشتیبان‌گیری و دکمه بازگرداندن باز می‌شوند.

### خروجی گرفتن ربات (Python، TypeScript و Rust)
- در ویرایشگر روی **خروجی** بزن و **Python (aiogram 3)**، **TypeScript (grammY)** یا **Rust (teloxide)** را انتخاب کن. هر سه همین گزینه‌ها را دارند: تک‌فایلی یا چندفایلی (پوشه پکیج یا تخت)، پولینگ یا وب‌هوک، فایل‌های اختیاری Docker، زبان README (انگلیسی، فارسی یا هر دو) و زبان کامنت کد.
- **پیش‌نمایش فایل‌ها** اول پروژه را با هسته Rust اعتبارسنجی می‌کند — پروژه خراب هرگز به خروجی نمی‌رسد — بعد درخت فایل‌ها را نشان می‌دهد و می‌توانی داخل هر فایل را ببینی. **ذخیره در پوشه** فقط در پوشه تازه یا خالی می‌نویسد و فایل‌های موجود را بازنویسی نمی‌کند.
- جدول **سازگاری بلوک‌ها** داخل پنل خروجی هر بلوک را با زبان‌های پشتیبانی‌شده نشان می‌دهد. هر سه زبان هر ۲۵ بلوک هسته را پشتیبانی می‌کنند و هر کمبود احتمالی بعدی شفاف نمایش داده می‌شود، نه پنهان.
- پروژه‌های Python از **aiogram 3.34.0**، پروژه‌های TypeScript از **grammY 1.48.0** با TypeScript سخت‌گیرانه، ESM/NodeNext و `node:test`، و پروژه‌های Rust از **teloxide 0.17.0** با Tokio، خطاهای تایپ‌دار (`BotError`)، لاگ با `env_logger`، تنظیمات `.env` و کد خوانای `Logic`/`Transport` بدون انبوه ماکرو استفاده می‌کنند. هر سه سکرت را فقط از `.env` می‌خوانند، `.env.example` با جای‌نگهدار، اسکریپت اجرا، README دوزبانه (با راهنمای قدم‌به‌قدم ویندوز برای Rust) و تست رفتاری با ترابری فرضی تلگرام بدون توکن یا اینترنت دارند.
- بلوک‌های مرحله ۰۷ در هر سه آداپتور هم پیاده شده‌اند: رسانه، کیبورد معمولی، ویرایش/حذف/سنجاق، پست کانال، صف/تأیید/زمان‌بندی محتوا، پیام همگانی به مشترک‌ها و مدیریت گروه. رویداد زمان‌بندی (`event_schedule`) وقتی `BOTFORGE_ADMIN_CHAT_ID` عددی در `.env` باشد در پس‌زمینه اجرا می‌شود؛ اجراکننده‌های مشترک شبیه‌ساز هم `[photo]`، `[file]`، `[join]`، `[reaction] <emoji>`، `[poll]` و `[schedule:<every>]` هستند. کاتالوگ کامل بلوک‌ها با مثال واقعی برای هر بلوک در [docs/03-block-catalog.md](docs/03-block-catalog.md) است.
- نمونه‌های طلایی در [examples/python/welcome-single](examples/python/welcome-single)، [examples/python/welcome-multi](examples/python/welcome-multi)، [examples/typescript/welcome-single](examples/typescript/welcome-single)، [examples/typescript/welcome-multi](examples/typescript/welcome-multi)، [examples/rust/welcome-single](examples/rust/welcome-single) و [examples/rust/welcome-multi](examples/rust/welcome-multi) هستند. بررسی سناریوی مشترک هر سه زبان را مقایسه می‌کند: `node scripts/behavior/check_three_lang_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json target/rust-export/debug/botforge-parity-runner`.

### گیت‌های کیفیت
هر مرحله باید همه این‌ها را به‌صورت محلی و در CI سبز کند تا مرحله بعد شروع شود:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
python -m unittest discover -s examples/python/welcome-single/tests -v
python -m unittest discover -s examples/python/welcome-multi/tests -v
(cd examples/typescript/welcome-single && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/welcome-multi && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/welcome-single/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/welcome-single/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo clippy --manifest-path examples/rust/welcome-multi/Cargo.toml --all-targets -- -D warnings
CARGO_TARGET_DIR=target/rust-export cargo test --manifest-path examples/rust/welcome-multi/Cargo.toml
CARGO_TARGET_DIR=target/rust-export cargo build --manifest-path scripts/behavior/rust_runner/Cargo.toml
node scripts/behavior/check_three_lang_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json target/rust-export/debug/botforge-parity-runner
```

CI روی هر push و pull request اجرا می‌شود: `.github/workflows/ci.yml` مستندات و سکرت‌ها، فرمت/لینت/تایپ‌چک/تست/بیلد فرانت‌اند، فرمت/clippy/تست Rust، تست‌های خروجی Python و اتصال آداپتور aiogram، تایپ‌چک/تست TypeScript تولیدشده، و clippy/تست Rust تولیدشده به‌همراه هم‌ارزی سناریوی سه‌زبانه را بررسی می‌کند؛ `.github/workflows/windows-build.yml` فایل اجرایی ویندوز را می‌سازد.

## نقشه مستندات
- [چشم‌انداز و اصل‌ها](docs/00-vision-and-principles.md) · [معماری](docs/01-architecture.md) · [تجربه کاربری گوگولی](docs/02-ux-cute-menus.md)
- [کاتالوگ بلوک](docs/03-block-catalog.md) · [موتور خروجی](docs/04-export-engine.md) · [طراح دیتابیس](docs/05-database-designer.md)
- [بازی و همه‌چیز](docs/06-games-and-everything.md) · [آموزش‌ها](docs/07-tutorials.md) · [کیفیت](docs/08-quality-no-bugs.md)
- [امنیت](docs/09-security-privacy.md) · [نقشه راه](docs/10-roadmap.md) · [تلگرام پیشرفته](docs/11-advanced-telegram.md)
- [کارایی](docs/12-performance-and-ci.md) · [هم‌خلبان هوش مصنوعی](docs/13-ai-copilot.md) · [استقرار و مشاهده‌پذیری](docs/14-deployment-observability.md)
- [افزونه‌ها](docs/15-plugin-system.md) · [زبان و فونت](docs/16-i18n-fonts-rtl.md) · [داده و مقیاس](docs/17-data-and-scale.md) · [ثبت ریسک‌ها](docs/18-risk-register.md)

## وضعیت
مرحله ۰۷ آماده است: پک غول تلگرام با ۴۹ بلوک در رویدادها، رسانه، کیبورد، محتوای کانال، مدیریت گروه و کمکی‌ها؛ هفت قالب آماده که فقط از بلوک ساخته شده‌اند؛ تأیید و هشدار ساده برای بلوک‌های خطرناک؛ مستندات کامل هر بلوک با مثال واقعی؛ و پشتیبانی همه بلوک‌ها در خروجی Python، TypeScript و Rust با قالب‌های مشترک اعتبارسنجی‌شده در هر سه زبان. گزارش کامل در [PROGRESS.md](PROGRESS.md).

## مجوز
MIT OR Apache-2.0

- [سفرهای کاربر و حالت‌های لبه‌ای](docs/19-user-journeys-edge-cases.md) · [سیستم زیبایی رابط](docs/20-ui-beauty-system.md) · [راهنمای یادگیری](docs/21-guide-and-learning.md) · [جعبه‌ابزار ایجنت](docs/22-agent-toolkit.md)
