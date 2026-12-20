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
