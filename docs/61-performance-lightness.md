# Stage 56 — Performance & lightness for weak systems
# مرحله ۵۶ — کارایی و سبکی برای سیستم‌های ضعیف

## English (plain language)
- **Tighter budgets in CI:** Cold start ≤ 1.5s, 500-block open ≤ 300ms, 2,000-block open ≤ 900ms, 2,000-block check ≤ 900ms, idle heap ≤ 160MB, installer ≤ 14MB, total JS ≤ 499 KiB gzip and entry JS ≤ 162 KiB gzip. `check_v5_performance.mjs` fails CI if any budget slips.
- **Measured stress report:** `docs/bench/v5-performance-report.json` records 500-block and 2,000-block opens, 2,000-block validation, a 2,000-block + 50-table stress project and canvas virtualization timing (188 of 2,000 top-level blocks painted in the test viewport).
- **Canvas stays light:** Top-level block culling already paints only blocks near the viewport and now has a measured 2,000-block benchmark; lazy secondary views, idle startup work and the compact shared-key locale bundle keep the app small.
- **Offline first:** Editing, simulating, exporting, lessons and built-in templates work with no network. Only update checks and shared community items wait; tests prove updates fail calmly offline and core flows never call the network.
- **Weak-system profile:** A Chromium run with 4x CPU throttling, a 128 MB JS heap and the network turned off creates a welcome bot, simulates `/start` and opens the export wizard in about 5 seconds with 11.4 MB JS heap.
- **Adaptive quality:** Reduced motion, low RAM or a low-end GPU disables the minimap/particles and uses a smaller canvas margin while always showing a friendly loading sentence.

## فارسی (زبان ساده)
- **بودجه‌های سخت‌تر در CI:** شروع سرد ≤ ۱٫۵ ثانیه، باز کردن ۵۰۰ بلوک ≤ ۳۰۰ms، ۲۰۰۰ بلوک ≤ ۹۰۰ms، بررسی ۲۰۰۰ بلوک ≤ ۹۰۰ms، حافظه بی‌کار ≤ ۱۶۰MB، نصب‌کننده ≤ ۱۴MB، کل JS ≤ ۴۹۹KiB gzip و ورودی ≤ ۱۶۲KiB gzip. `check_v5_performance.mjs` با هر عبور از بودجه CI را قرمز می‌کند.
- **گزارش اندازه‌گیری استرس:** `docs/bench/v5-performance-report.json` زمان باز کردن ۵۰۰ و ۲۰۰۰ بلوک، بررسی ۲۰۰۰ بلوک، پروژه استرس ۲۰۰۰ بلوکی + ۵۰ جدول و زمان مجازی‌سازی بوم را ثبت می‌کند (۱۸۸ از ۲۰۰۰ بلوک سطح‌بالا در نمای تست رنگ می‌شوند).
- **بوم سبک:** حذف بلوک‌های دور از دید از قبل فقط نزدیک‌های نمای را رنگ می‌کند و حالا بنچمارک ۲۰۰۰ بلوکی دارد؛ نمای‌های ثانویه تنبل، کارهای زمان بیکاری و بسته فشرده locale با کلیدهای مشترک برنامه را کوچک نگه می‌دارند.
- **اول آفلاین:** ویرایش، شبیه‌سازی، خروجی، درس‌ها و قالب‌های داخلی بدون شبکه کار می‌کنند. فقط بررسی به‌روزرسانی و موارد اشتراکی جامعه منتظر می‌مانند؛ تست‌ها نشان می‌دهند به‌روزرسانی آفلاین آرام خطا می‌دهد و جریان‌های اصلی به شبکه دست نمی‌زنند.
- **پروفایل سیستم ضعیف:** اجرای کرومیوم با ۴ برابر کندی CPU، سقف حافظه ۱۲۸MB و اینترنت خاموش، ربات خوش‌آمد را می‌سازد، `/start` را شبیه‌سازی می‌کند و جادوگر خروجی را در حدود ۵ ثانیه با ۱۱٫۴MB حافظه باز می‌کند.
- **کیفیت تطبیقی:** کاهش حرکت، حافظه کم یا پردازنده گرافیکی ضعیف مینی‌مپ/ذرات را خاموش و حاشیه بوم را کمتر می‌کند و همیشه پیام بارگذاری مهربان نشان می‌دهد.
