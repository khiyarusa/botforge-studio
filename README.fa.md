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
- `crates/core`، `crates/ir`، `crates/codegen-python`، `crates/codegen-typescript`، `crates/codegen-rust` — کریت‌های ورک‌اسپیس Rust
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
- از صفحه خانه روی **پروژه جدید** بزنید و پروژه بسازید.
- بلوک‌ها را از جعبه‌ابزار رنگی بکشید یا با کلمه ساده فارسی/انگلیسی جست‌وجو کنید. نتیجه جست‌وجو در مرکز بوم اضافه می‌شود.
- سوکت‌های مقدار گرد تایپ‌دارند (متن، عدد، درست/نادرست، کاربر، پیام، لیست، جدول). قطعه اشتباه وصل نمی‌شود و دلیل ساده همراه راه‌حل نشان می‌دهد.
- نوار ابزار واگرد، از نو، بزرگ‌نمایی، کوچک‌نمایی و جای‌دادن بلوک‌ها دارد. با **حرفه‌ای ← نمایش ابزارهای حرفه‌ای** کپی/تکرار، گروه‌بندی و جمع‌کردن، بازکردن، مرتب‌کردن و نقشه کوچک بوم ظاهر می‌شود.
- کارها خودکار ذخیره می‌شود و قبل از بسته‌شدن یا مخفی‌شدن صفحه هم نوشته می‌شود. **ذخیره فایل** یک فایل نسخه‌دار `.botforge` می‌دهد و **باز کردن فایل** آن را وارد می‌کند و فایل خراب را با زبان ساده توضیح می‌دهد.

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
```

CI روی هر push و pull request اجرا می‌شود: `.github/workflows/ci.yml` مستندات و سکرت‌ها، فرمت/لینت/تایپ‌چک/تست/بیلد فرانت‌اند و فرمت/clippy/تست Rust را بررسی می‌کند؛ `.github/workflows/windows-build.yml` فایل اجرایی ویندوز را می‌سازد.

## نقشه مستندات
- [چشم‌انداز و اصل‌ها](docs/00-vision-and-principles.md) · [معماری](docs/01-architecture.md) · [تجربه کاربری گوگولی](docs/02-ux-cute-menus.md)
- [کاتالوگ بلوک](docs/03-block-catalog.md) · [موتور خروجی](docs/04-export-engine.md) · [طراح دیتابیس](docs/05-database-designer.md)
- [بازی و همه‌چیز](docs/06-games-and-everything.md) · [آموزش‌ها](docs/07-tutorials.md) · [کیفیت](docs/08-quality-no-bugs.md)
- [امنیت](docs/09-security-privacy.md) · [نقشه راه](docs/10-roadmap.md) · [تلگرام پیشرفته](docs/11-advanced-telegram.md)
- [کارایی](docs/12-performance-and-ci.md) · [هم‌خلبان هوش مصنوعی](docs/13-ai-copilot.md) · [استقرار و مشاهده‌پذیری](docs/14-deployment-observability.md)
- [افزونه‌ها](docs/15-plugin-system.md) · [زبان و فونت](docs/16-i18n-fonts-rtl.md) · [داده و مقیاس](docs/17-data-and-scale.md) · [ثبت ریسک‌ها](docs/18-risk-register.md)

## وضعیت
مرحله ۰۲ آماده است: ویرایشگر بلوکی سفارشی‌شده گوگولی با سوکت‌های تایپ‌دار، خطای اتصال ساده و راه‌حل‌دار، جست‌وجوی بلوک، واگرد/از نو، زوم، ابزارهای حرفه‌ای پشت دکمه «حرفه‌ای»، ذخیره خودکار با بازیابی و ذخیره/بازکردن فایل نسخه‌دار `.botforge`. IR نسخه‌دار، اعتبارسنج و شبیه‌ساز در مرحله ۰۳ می‌آیند. گزارش کامل در [PROGRESS.md](PROGRESS.md).

## مجوز
MIT OR Apache-2.0

- [سفرهای کاربر و حالت‌های لبه‌ای](docs/19-user-journeys-edge-cases.md) · [سیستم زیبایی رابط](docs/20-ui-beauty-system.md) · [راهنمای یادگیری](docs/21-guide-and-learning.md) · [جعبه‌ابزار ایجنت](docs/22-agent-toolkit.md)
