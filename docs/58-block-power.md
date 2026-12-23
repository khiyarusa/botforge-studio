# Stage 53 — Block power expansion & refactor tools
# مرحله ۵۳ — گسترش قدرت بلوک‌ها و ابزار بازآرایی

## English (plain language)
- **New block power:** `Send reminder` saves a reminder for a minute, hour or day later. `Save web app data` stores a key and text from a mini app in the bot database. Both work in the simulator, have plain EN/FA text, tutorial snippets, and matching Python, TypeScript and Rust exports (129 blocks total).
- **Safe connections:** Wrong socket types still cannot connect. The hint now offers a one-click converter when one exists (`number` → text, `list` → number, `message` → text) and plain fix-it words in both languages.
- **Refactor tools (one undo step):** Rename a variable everywhere, find every place it is used, duplicate blocks with fresh ids, and save selected blocks as a reusable function without changing how the bot runs.
- **Database designer pro:** The designer keeps its table/relation editor and seed rows, now with a relation graph layout, data-loss warnings before destructive migrations, seed-row checks, and a safe query builder where user values are always passed as separate parameters — never glued into SQL text.
- **Search by intent:** Block search understands plain goals in Persian and English (for example `send photo`, `ارسال عکس`, `یادآوری`), remembers recent blocks and favorites locally, and inserting a block from search is keyboard friendly.

## فارسی (زبان ساده)
- **قدرت تازه بلوک‌ها:** «یادآوری بفرست» یک یادآوری برای یک دقیقه، ساعت یا روز بعد ذخیره می‌کند. «ذخیره داده وب‌اپ» یک کلید و متن از مینی‌اپ را در دیتابیس ربات نگه می‌دارد. هر دو در شبیه‌ساز کار می‌کنند، متن ساده انگلیسی/فارسی، نمونه آموزشی و خروجی هم‌ارز پایتون/تایپ‌اسکریپت/راست دارند (۱۲۹ بلوک).
- **اتصال‌های امن:** نوع اشتباه سوکت هنوز وصل نمی‌شود. راهنما حالا در صورت وجود، مبدل یک‌کلیکی پیشنهاد می‌دهد (عدد به متن، فهرست به عدد، پیام به متن) و پیام ساده دوزبانه با راه‌حل نشان می‌دهد.
- **ابزار بازآرایی (یک قدم برگشت‌پذیر):** تغییر نام متغیر در همه‌جا، پیدا کردن همه کاربردها، کپی بلوک‌ها با شناسه تازه، و ذخیره بلوک‌های انتخابی به‌عنوان تابع قابل‌استفاده بدون تغییر رفتار ربات.
- **طراح دیتابیس حرفه‌ای:** ویرایشگر جدول/رابطه و داده نمونه حفظ شد و حالا چیدمان گراف رابطه، هشدار از دست رفتن داده قبل از مهاجرت مخرب، بررسی ردیف نمونه و سازنده پرس‌وجوی امن دارد که مقدار کاربر همیشه جدا از متن SQL فرستاده می‌شود.
- **جست‌وجو با قصد:** جست‌وجوی بلوک هدف‌های ساده فارسی و انگلیسی را می‌فهمد (مثل `send photo`، `ارسال عکس`، `یادآوری`)، بلوک‌های اخیر و موردعلاقه را محلی نگه می‌دارد و درج بلوک با صفحه‌کلید راحت است.
