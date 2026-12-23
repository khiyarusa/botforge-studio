# BotForge Studio 4.0 — Release Notes / یادداشت انتشار ۴٫۰

تاریخ: ۲۳ دسامبر ۲۰۲۶ · Windows 10/11 x64 · MIT OR Apache-2.0

## English — simpler, tidier, lighter, easier to learn

BotForge Studio 4.0 is a friendliness release. Your blocks, projects and
exports from 1.x, 2.x and 3.x still open and behave the same. Nothing was
removed: advanced power is tucked away until you want it.

### What is new for you

- **Beginner mode is the default (stage 41).** One big **Make a bot** button,
  three calm cards, fewer toolbar icons and simple settings first. Creator and
  Pro modes bring every advanced tool back instantly.
- **Proper 5-minute quests (stage 42).** 8 step-by-step quests, starting with
  *Your first bot in 5 minutes*: create → answer `/start` → test → download.
  Each step has a check, a hint after a first slip, a show-me after two, and a
  one-click do-it-for-me with explanation. Nine 60-second block-family lessons
  include a tiny try-it sandbox. All EN/FA, offline, reduced-motion safe.
- **Exports a beginner understands (stage 43).** Pick *Run on my computer*,
  *Put it online*, or *Give to a developer* instead of framework names. Every
  export includes `README-BEGINNER.md` (English + Persian: what each file is,
  3 run steps, how to stop, where the token goes, common errors) and a safe
  `.env.example`. Files have plain explanations, internals fold under
  *Advanced options*, a before-export checklist catches missing start/reply,
  loose blocks and leaked tokens with fix-it buttons, and **Run my bot** checks
  the runtime without showing a terminal.
- **Core flow bug sweep (stage 44).** Regression tests prove crash recovery
  from autosave journal, v1 project migration with backup, backup restore,
  undo history cap, simulator replies and database designer migrations/rollback
  all keep your work safe.
- **Lighter and faster (stage 45).** Learn, Community and Examples load on
  demand after first paint; backups wait for idle time; CI enforces cold start
  <2s, open project <1s, idle RAM <180MB, installer <15MB and bundle caps.
- **Tidy design and feel (stage 46).** Text labels with header icons, 44px
  touch targets, spring snap cue with reduced-motion opt-out, one token source
  of truth, and a committed screenshot review pack in `docs/review/v4/`.
- **Human errors with fix-it (stage 47).** Validation errors say what happened,
  why, and offer a **Fix it** button that repairs the block for you. Gentle
  non-blocking hints appear while building. Crash screen reassures about
  autosave and copies redacted support details. Pro mode can view recent logs;
  beginners only see a short summary.
- **Ten real-user scenarios (stage 48).** Welcome menu, shop, quiz, channel,
  group guard, booking, assistant, score game, feedback box and poll maker are
  tested end-to-end in the simulator.

### Install

1. Download `BotForge.Studio_4.0.0_x64-setup.exe` from the GitHub Release.
2. Double-click it. No admin rights needed. SmartScreen may ask; choose
   *More info → Run anyway* only for this official page.
3. Open BotForge Studio and press **Make a bot**.

See [docs/25-windows-install.md](25-windows-install.md) and
[docs/migration-3-to-4.md](migration-3-to-4.md) for update, rollback and
migration details. Screenshots: `docs/review/v4/README.md`.

## فارسی — ساده‌تر، مرتب‌تر، سبک‌تر، راحت‌تر برای یادگیری

BotForge Studio 4.0 نسخه دوستانه‌تر است. بلوک‌ها، پروژه‌ها و خروجی‌های نسخه‌های
۱، ۲ و ۳ همان‌طور باز می‌شوند و کار می‌کنند. هیچ قابلیتی حذف نشد؛ ابزارهای
پیشرفته فقط تا وقتی بخواهی پنهان‌اند.

### چه چیز تازه‌ای برای تو دارد

- **حالت مبتدی پیش‌فرض است (مرحله ۴۱).** یک دکمه بزرگ «ساخت ربات»، سه کارت
  آرام، آیکون‌های کمتر نوار ابزار و تنظیمات ساده در ابتدا. حالت‌های سازنده و
  حرفه‌ای همه ابزارها را فوری برمی‌گردانند.
- **مأموریت‌های واقعی ۵ دقیقه‌ای (مرحله ۴۲).** ۸ مأموریت مرحله‌به‌مرحله، شروع با
  «اولین ربات تو در ۵ دقیقه»: ساخت ← پاسخ /start ← تست ← دریافت. هر مرحله
  بررسی دارد؛ بعد از لغزش راهنما، بعد از دو بار «نشانم بده» و سپس انجام
  یک‌کلیکی با توضیح. ۹ درس ۶۰ ثانیه‌ای خانواده بلوک با جعبه تمرین. همه EN/FA،
  آفلاین و سازگار با کاهش حرکت.
- **خروجی‌هایی که مبتدی می‌فهمد (مرحله ۴۳).** «اجرا روی رایانه من»، «گذاشتن
  روی اینترنت» یا «دادن به برنامه‌نویس» را انتخاب کن، نه نام زبان‌ها را. هر
  خروجی `README-BEGINNER.md` دوزبانه (فایل‌ها، ۳ قدم اجرا، توقف، محل توکن،
  خطاهای رایج) و `.env.example` امن دارد. توضیح ساده هر فایل، تاشوی
  «تنظیمات پیشرفته»، چک‌لیست قبل از خروجی با دکمه رفع و «رباتم را اجرا کن»
  بدون ترمینال.
- **رفع باگ جریان‌های اصلی (مرحله ۴۴).** تست‌های رگرسیون بازیابی پس از کرش،
  مهاجرت پروژه‌های قدیمی با پشتیبان، بازگردانی پشتیبان، تاریخچه undo، شبیه‌ساز
  و طراح دیتابیس را پوشش می‌دهند.
- **سبک‌تر و سریع‌تر (مرحله ۴۵).** Learn/Community/Examples فقط زمان نیاز
  بارگذاری می‌شوند، پشتیبان در زمان بیکاری اجرا می‌شود و CI بودجه شروع سرد
  <۲ثانیه، بازکردن پروژه <۱ثانیه، RAM بیکار <۱۸۰MB و نصب‌کننده <۱۵MB را
  بررسی می‌کند.
- **طراحی مرتب و حس خوب (مرحله ۴۶).** برچسب متنی کنار آیکون‌های هدر، هدف لمسی
  ۴۴px، حس فنری اسنپ با احترام به کاهش حرکت، منبع واحد توکن‌ها و بسته بررسی
  اسکرین‌شات در `docs/review/v4/`.
- **خطاهای انسانی با دکمه رفع (مرحله ۴۷).** هر خطا می‌گوید چه شد، چرا و دکمه
  «درستش کن» دارد که بلوک را خودکار تعمیر می‌کند. راهنمای ملایم حین ساخت،
  صفحه کرش دوستانه با اطمینان ذخیره خودکار و کپی جزئیات پاک‌سازی‌شده، و گزارش‌ها
  فقط در حالت حرفه‌ای.
- **ده سناریوی کاربر واقعی (مرحله ۴۸).** خوش‌آمد، فروشگاه، کوییز، کانال، گروه،
  نوبت‌دهی، دستیار، بازی امتیاز، صندوق بازخورد و نظرسنجی سرتاسری تست شدند.

### نصب

۱. فایل `BotForge.Studio_4.0.0_x64-setup.exe` را از GitHub Release بگیر.
۲. دوبار کلیک کن. دسترسی مدیر لازم نیست. اگر SmartScreen پرسید فقط برای همین
صفحه رسمی «More info ← Run anyway» را بزن.
۳. BotForge Studio را باز کن و «ساخت ربات» را بزن.

راهنمای کامل در [docs/25-windows-install.md](25-windows-install.md) و
[docs/migration-3-to-4.md](migration-3-to-4.md).
