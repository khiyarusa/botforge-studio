# Stage 58 — Reliability, security, privacy & bug sweep
# مرحله ۵۸ — قابلیت اطمینان، امنیت، حریم خصوصی و باگ‌گیری

## English (plain language)
- **Autosave that survives a kill:** Every save writes a journal first, then the main file, then clears the journal. Tests kill the save at every step and a real SIGKILL script runs 10 times at random delays; loading always recovers a complete version and never loses more than the last action.
- **Backups with checks and diffs:** Versioned snapshots keep Persian/emoji names, a checksum catches tampering, restore previews show added/removed/changed projects, and project bundles export/import with a friendly error for bad files.
- **Locked-down desktop shell:** The Tauri config now has a strict Content Security Policy (no wildcard; only Telegram/GitHub for live checks), capabilities stay at `core:default`, and a security review test fails if CSP is missing or broad permissions appear. See `docs/security-review-v5.md`.
- **Privacy by default:** No telemetry, crash reports off unless you opt in, secrets redacted in support bundles, and a clear English/Persian privacy page inside Settings. The support bundle lists every item it includes — and proves project files and tokens are never included.
- **Final bug sweep:** A cheat-case suite covers flood/rate-limit spam, admin permission abuse, blocked people, malformed/truncated/huge updates, malformed projects and Persian/emoji text. No open P0/P1/P2 remains; the one P3 (Windows code-signing certificate) is owner-only and documented for release.

## فارسی (زبان ساده)
- **ذخیره خودکاری که در برابر kill دوام می‌آورد:** هر ذخیره اول ژورنال، بعد فایل اصلی و بعد پاک‌کردن ژورنال را می‌نویسد. تست‌ها ذخیره را در هر قدم می‌کشند و اسکریپت واقعی SIGKILL ده بار با تأخیر تصادفی اجرا می‌شود؛ بارگذاری همیشه نسخه کامل را برمی‌گرداند و حداکثر آخرین کار را از دست می‌دهد.
- **پشتیبان با بررسی و تفاوت:** snapshotهای نسخه‌دار نام فارسی/ایموجی را نگه می‌دارند، checksum دستکاری را می‌گیرد، پیش‌نمایش بازیابی پروژه‌های اضافه/حذف/تغییرکرده را نشان می‌دهد و بسته پروژه با خطای مهربان برای فایل خراب وارد/خارج می‌شود.
- **پوسته دسکتاپ قفل‌شده:** تنظیمات Tauri حالا CSP سخت‌گیرانه دارد (بدون ستاره؛ فقط تلگرام/گیت‌هاب برای بررسی زنده)، دسترسی‌ها فقط `core:default` است و تست بازبینی امنیتی در صورت نبود CSP یا دسترسی باز، شکست می‌خورد. `docs/security-review-v5.md`.
- **حریم خصوصی پیش‌فرض:** بدون تلمتری، گزارش کرش خاموش مگر خودت روشن کنی، پنهان‌سازی رازها در بسته پشتیبانی و صفحه حریم خصوصی روشن انگلیسی/فارسی داخل تنظیمات. بسته پشتیبانی دقیقاً می‌گوید چه چیزی دارد و ثابت می‌کند فایل پروژه و توکن هرگز فرستاده نمی‌شوند.
- **باگ‌گیری نهایی:** مجموعه موارد حیله‌گر شامل اسپم/سیل با محدودیت نرخ، سوءاستفاده دسترسی مدیر، کاربر مسدود، پیام‌های خراب/ناقص/بزرگ، پروژه خراب و متن فارسی/ایموجی است. هیچ P0/P1/P2 بازی نمانده؛ تنها P3 (گواهی امضای ویندوز) فقط در اختیار مالک است و برای انتشار مستند شده.
