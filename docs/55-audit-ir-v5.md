# Stage 50 — Deep audit, IR v5 & architecture hardening
# مرحله ۵۰ — ممیزی عمیق، IR نسخه ۵ و سخت‌سازی معماری

## English (plain language)
- **Audit register:** Every known issue is listed in `docs/audit/v5-findings.md` with severity, exact file, how to reproduce it, and who fixes it. A finding closes only when a test proves it. No open P0/P1/P2 remains.
- **IR v5:** Project files now use IR version 5. Files made with versions 1, 2, 3 or 4 open automatically. Before changing anything, BotForge shows a dry-run list of what will change, keeps the original file as a raw backup, and can roll back to it. Unknown extra fields are kept, never thrown away.
- **Safe loaders:** Malformed, empty, cut-off, future-version and huge (2,500-block) inputs show a friendly error and never crash the app.
- **Repeatable exports:** Exporting the same project twice gives exactly the same bytes. CI compares Python, TypeScript and Rust exports with committed golden hashes. No export timestamp is written into generated code.
- **Dependencies:** CI records a license summary, checks the lockfiles, blocks unused dependencies, and scans template SBOMs for known vulnerabilities.

## فارسی (زبان ساده)
- **فهرست ممیزی:** همه مشکلات شناخته‌شده در `docs/audit/v5-findings.md` با شدت، فایل دقیق، روش بازتولید و مرحله رفع آمده‌اند. هر مورد فقط با تست بسته می‌شود. هیچ P0/P1/P2 بازی نمانده است.
- **IR نسخه ۵:** فایل‌های پروژه حالا نسخه ۵ هستند. فایل‌های نسخه‌های ۱ تا ۴ خودکار باز می‌شوند. قبل از تغییر، پیش‌نمایش تفاوت‌ها نشان داده می‌شود، فایل اصلی به‌صورت خام پشتیبان می‌شود و برگشت ممکن است. فیلدهای ناشناس حذف نمی‌شوند.
- **بارگذاری امن:** ورودی خراب، خالی، ناقص، نسخه آینده یا خیلی بزرگ (۲۵۰۰ بلوک) پیام ساده می‌دهد و برنامه را نمی‌بندد.
- **خروجی تکرارپذیر:** خروجی یک پروژه در دو بار اجرا بایت‌به‌بایت یکسان است و با هش‌های طلایی پایتون/تایپ‌اسکریپت/راست در CI مقایسه می‌شود. زمان داخل کد تولیدشده نوشته نمی‌شود.
- **وابستگی‌ها:** CI خلاصه مجوزها، وجود lockfile، وابستگی بی‌استفاده و آسیب‌پذیری SBOMها را بررسی می‌کند.
