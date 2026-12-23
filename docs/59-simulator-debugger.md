# Stage 54 — Simulator & debugger pro
# مرحله ۵۴ — شبیه‌ساز و دیباگر حرفه‌ای

## English (plain language)
- **Time-travel debugging:** Every simulated update becomes a list of steps. Step backward and forward, inspect variables and database changes at each step, set breakpoints on any block and jump to the next breakpoint. The debugger works on deep copies; it never changes the real project or real database.
- **Mock people and groups:** Ready-made personas cover member, Persian member, admin and banned users. Scripts can send messages, tap buttons, join, leave and pay. Admin-only blocks see the admin persona; banned people are blocked before any bot code runs.
- **Replay and regression:** Record a chat session, replay it byte-identically, turn it into a project scenario test, and turn any bug report into a failing scenario with one call (plus readable test code).
- **Load and Telegram errors:** Burst simulation measures replies, errors, average and slowest update times for 60+ updates. Retry decisions verify 429 `retry_after`, 5xx/server backoff, timeouts and the five-try limit.
- **Human error traces:** Runtime failures point to the exact block and give a one-sentence Persian/English explanation plus a fix-it step. Unknown errors still give a calm next step.

## فارسی (زبان ساده)
- **اشکال‌زدایی سفر در زمان:** هر پیام شبیه‌سازی‌شده فهرست قدم‌ها می‌شود. عقب و جلو برو، متغیرها و تغییرات دیتابیس هر قدم را ببین، روی هر بلوک نقطه توقف بگذار و به نقطه بعدی بپر. دیباگر روی کپی جدا کار می‌کند و پروژه یا دیتابیس واقعی را عوض نمی‌کند.
- **کاربرها و گروه‌های نمونه:** شخصیت‌های آماده شامل عضو، عضو فارسی‌زبان، مدیر و مسدود پوشش پیام، دکمه، ورود، خروج و پرداخت را دارند. بلوک‌های مدیر فقط برای شخصیت مدیر فعال‌اند و کاربر مسدود قبل از اجرای کد ربات رد می‌شود.
- **بازپخش و رگرسیون:** یک گفت‌وگو را ضبط کن، بایت‌به‌بایت بازپخش کن، به سناریوی آزمایشی پروژه تبدیل کن و هر گزارش باگ را با یک فراخوانی به سناریوی شکست‌خورده (با کد تست خوانا) تبدیل کن.
- **بار و خطاهای تلگرام:** شبیه‌سازی انبوه برای ۶۰+ پیام پاسخ‌ها، خطاها، میانگین و کندترین زمان را می‌سنجد. تصمیم تلاش دوباره برای ۴۲۹ با `retry_after`، خطای ۵xx با عقب‌نشینی، تایم‌اوت و سقف پنج تلاش بررسی می‌شود.
- **رد خطای انسانی:** خطای اجرا به بلوک دقیق اشاره می‌کند و توضیح یک‌جمله‌ای فارسی/انگلیسی با قدم رفع می‌دهد. خطای ناشناس هم قدم بعدی آرام دارد.
