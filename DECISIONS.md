# تصمیم‌ها

- هسته مشترک بلوکی + پک تخصصی؛ اول تلگرام.
- Tauri 2، هسته Rust و رابط React/TypeScript.
- IR نسخه‌دار منبع حقیقت؛ خروجی Python و TypeScript و Rust از روی همان IR.
- سادگی گوگولی و قدرت واقعی دو اصل بالاتر از بقیه‌اند.

- زبان اصلی برنامه انگلیسی است؛ فارسی راست‌چین با فونت‌های Vazirmatn و IBM Plex Sans Arabic و Noto Naskh Arabic درجه‌یک پشتیبانی می‌شود.
- بیلد سنگین و ویندوز در GitHub Actions انجام می‌شود تا سرور کم‌رم گلوگاه نشود.
- پوشش کامل Bot API با پرچم قابلیت و ردیابی changelog رسمی تلگرام دنبال می‌شود.

## مرحله ۰۰ — پی‌ریزی

- **ساختار monorepo:** اپ در `apps/studio` (فرانت‌اند Vite/React/TypeScript + پوسته Tauri 2 در `apps/studio/src-tauri`)، کریت‌های Rust در `crates/core`، `crates/ir`، `crates/codegen-python`، `crates/codegen-typescript` و `crates/codegen-rust`، پکیج‌های مشترک در `packages/ui` و `packages/blocks`، نمونه‌ها در `examples` و مستندات در `docs`.
  - گزینه‌های ردشده: تک‌ریپوی ساده بدون workspace (مرز پک‌ها و کریت‌ها را نمی‌سازد) و جدا کردن هر کریت در ریپوی مستقل (هماهنگی نسخه و CI را سنگین می‌کند).
  - دلیل انتخاب: مرزهای معماری از روز اول روشن است و کریت‌های مراحل بعد بدون تغییر نام اضافه می‌شوند.
- **مدیریت پکیج:** pnpm workspace با نسخه دقیق در `packageManager` (`pnpm@12.30.1`) و `allowBuilds: esbuild` در `pnpm-workspace.yaml`. npm workspace به‌خاطر قفل ضعیف‌تر و نبود `allowBuilds` انتخاب نشد.
- **ورک‌اسپیس Rust:** یک `Cargo.toml` ریشه با `resolver = "2"` و وابستگی‌های مشترک؛ خروجی بیلد در `target/` ریشه است تا کش CI و ویندوز یکی باشد.
- **نسخه‌بندی:** شروع از `0.1.0` با Semantic Versioning؛ پیش از `1.0.0` تغییر شکستنی نسخه MINOR را بالا می‌برد و در CHANGELOG و DECISIONS ثبت می‌شود. کامیت‌ها Conventional Commits هستند و هر مرحله یک چک‌پوینت جدا می‌ماند.
- **CI:** `.github/workflows/ci.yml` سه جاب docs/secret-scan، فرانت‌اند (format/lint/typecheck/test/build) و Rust (fmt/clippy/test روی workspace) را روی Ubuntu اجرا می‌کند؛ `.github/workflows/windows-build.yml` فایل اجرایی ویندوز (`botforge-studio.exe`) را روی `windows-latest` می‌سازد و آرتیفکت می‌دهد. بیلد سنگین محلی انجام نمی‌شود.
- **قالب CI:** محتوای `docs/templates/ci.yml` با ورک‌فلوی واقعی همگام شد.
- **اپ خالی:** صفحه پایه فقط عنوان، شعار و پیام آماده‌بودن را در دو زبان انگلیسی/فارسی نشان می‌دهد و با تست تقارن کلیدهای locale و تغییر جهت RTL محافظت می‌شود؛ طراحی کامل پوسته و منوها عمداً به مرحله ۰۱ موکول شد.
