# Stage 52 — Living tutorials & quests 2.0
# مرحله ۵۲ — آموزش زنده و مأموریت‌ها ۲

## English (plain language)
- **Living overlay tutorials:** The coach still highlights the real block canvas and simulator, waits for the real action, and gently recovers from a wrong click. Every step now has a **Show me** fallback, so a learner is never stuck.
- **Quest chains for four bot types:** Shop, Group helper, Quiz and Booking each have a three-step chain with saved checkpoints, resume after closing the app, and one-step undo. Finishing a chain shows the working bot reward and the **Open my bot** button opens that same saved project.
- **Tiny animated demos:** Six concepts (event, message, button, variable, condition, data) each have a small animation, one plain sentence, three visual frames and a try-it step in English and Persian. Tests check both languages match.
- **Learner sandbox:** Tutorial projects keep copies in their own space. `v5/sandbox.ts` clones the project for practice, keeps up to 20 undo snapshots, and never edits the real project.
- **Private progress:** Chain and quest progress lives only in local storage. No network call and no telemetry is used; tests block `fetch` to prove it.

## فارسی (زبان ساده)
- **آموزش زنده روی صفحه:** مربی همان بوم بلوک و شبیه‌ساز واقعی را نشان می‌دهد، منتظر کار واقعی می‌ماند و اشتباه را نرم جبران می‌کند. حالا هر قدم دکمه **نشانم بده** دارد تا کسی گیر نکند.
- **زنجیره مأموریت برای چهار ربات:** فروشگاه، مدیر گروه، کوییز و نوبت‌دهی هر کدام سه قدم با ذخیره نقطه‌ها، ادامه بعد از بستن برنامه و برگشت یک‌قدمی دارند. با تمام شدن، پاداش ربات آماده و دکمه **باز کردن رباتم** همان پروژه ذخیره‌شده را باز می‌کند.
- **نمایش کوتاه مفهوم‌ها:** شش مفهوم (رویداد، پیام، دکمه، متغیر، شرط، داده) هر کدام انیمیشن کوچک، یک جمله ساده، سه فریم تصویری و یک تمرین در انگلیسی و فارسی دارند. تست برابری دو زبان را بررسی می‌کند.
- **جعبه تمرین ایمن:** پروژه‌های آموزشی در فضای خودشان کپی می‌شوند. `v5/sandbox.ts` تا ۲۰ snapshot برگشت نگه می‌دارد و پروژه واقعی را عوض نمی‌کند.
- **پیشرفت خصوصی:** پیشرفت زنجیره‌ها و مأموریت‌ها فقط در حافظه دستگاه است. هیچ درخواست شبکه یا تلمتری نیست و تست جلوی `fetch` را می‌بندد.
