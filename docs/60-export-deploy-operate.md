# Stage 55 — One-click export, deploy & operate
# مرحله ۵۵ — خروجی، استقرار و بهره‌برداری یک‌کلیکی

## English (plain language)
- **Plain export wizard:** The three simple goals stay first; language, Docker, transport and layout stay inside the collapsed Advanced options with a one-line explanation and safe defaults.
- **Blocked secrets:** A planted bot token, GitHub/OpenAI/AWS key, private key or secret-looking header is caught before export finishes. The export stops with a short fix-it line and never writes the real secret into files; the token belongs only in `.env` (`.env.example` has a placeholder).
- **Secure token vault:** `v5/token-vault.ts` validates the token shape and stores it through the existing OS keychain bridge (`bot_secret_*`). It never writes tokens to local storage; the browser preview explains that the vault is unavailable.
- **Deploy and stay alive:** `v5/operate.ts` writes copy-paste steps for this computer, Docker and a small VPS with an HTTPS webhook example (Caddy). The **Is my bot alive?** report checks token, webhook address, health answer and last Telegram error in plain fa/en.
- **Safe updates and rollback:** Every deploy first saves the previous export and IR. A schema dry-run warns about removed tables/columns and whether sample rows would be lost; one call rolls back to the previous export while keeping data.
- **Beginner guide and clean-machine smoke:** `README-BEGINNER.md` explains every file, 3-step run, how to stop, where the token goes and common fixes in fa/en. The CI smoke exports all three languages from the same fixture and follows the generated guide; generated Python tests run in the Python export job.

## فارسی (زبان ساده)
- **جادوگر خروجی ساده:** سه هدف ساده اول می‌مانند؛ زبان، داکر، روش اتصال و چیدمان داخل «تنظیمات پیشرفته» با توضیح یک‌خطی و پیش‌فرض امن هستند.
- **جلوگیری از لو رفتن راز:** توکن ربات، کلید گیت‌هاب/اوپن‌ای‌آی/AWS، کلید خصوصی یا هدر محرمانه قبل از تمام شدن خروجی پیدا و متوقف می‌شود. خروجی با خط رفع کوتاه می‌ایستد و راز واقعی در فایل‌ها نوشته نمی‌شود؛ توکن فقط در `.env` است و `.env.example` جای‌نگهدار دارد.
- **گاوصندوق امن توکن:** `v5/token-vault.ts` شکل توکن را بررسی می‌کند و آن را از طریق پل کی‌چین سیستم‌عامل (`bot_secret_*`) نگه می‌دارد. توکن هرگز در حافظه محلی نوشته نمی‌شود؛ پیش‌نمایش مرورگر می‌گوید گاوصندوق در دسترس نیست.
- **استقرار و زنده ماندن:** `v5/operate.ts` قدم‌های کپی‌پیست برای این رایانه، داکر و سرور کوچک با نمونه وب‌هوک HTTPS (Caddy) می‌سازد. گزارش **رباتم زنده است؟** توکن، آدرس وب‌هوک، پاسخ سلامت و آخرین خطای تلگرام را با زبان ساده فارسی/انگلیسی بررسی می‌کند.
- **به‌روزرسانی و برگشت امن:** هر استقرار اول خروجی و IR قبلی را پشتیبان می‌گیرد. پیش‌نمایش خشک اسکیما درباره جدول/ستون حذف‌شده و از دست رفتن داده نمونه هشدار می‌دهد و با یک فراخوانی می‌توان به خروجی قبلی با حفظ داده برگشت.
- **راهنمای مبتدی و smoke تمیز:** `README-BEGINNER.md` هر فایل، اجرای سه‌قدمی، نحوه توقف، محل توکن و رفع خطاهای رایج را دوزبانه توضیح می‌دهد. smoke در CI هر سه زبان را از یک فیکسچر خروجی می‌گیرد و راهنمای تولیدشده را دنبال می‌کند؛ تست‌های پایتون تولیدشده در جاب خروجی پایتون اجرا می‌شوند.
