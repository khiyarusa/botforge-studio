# تغییرات

## Unreleased

- **مرحله ۲۲ — آموزش زنده، مأموریت‌ها و گالری (بسط نسخه ۲):**
  - **محتوای نسخه‌دار:** `fixtures/tutorials/tutorials.v1.json` (فرمت `botforge.tutorials`، نسخه ۱) شامل تعریف ۶ درس، ۳ مأموریت و ۲۲ ربات گالری با متن‌های EN/FA، XP/نشان، دستور/پاسخ مورد انتظار و مراحل wait/adapt؛ `tutorial-model.ts` و `quest-progress.ts` با نرمال‌سازی امن پیشرفت و ذخیره در `botforge.quest-progress.v1` (XP یک‌بار، نشان‌ها، سطح).
  - **تورهای تعاملی زنده:** `QuestCoach.tsx` با برجسته‌سازی واقعی UI (`data-tour` روی بوم/شبیه‌ساز/جست‌وجو/بررسی/خروجی/نوار ابزار)، انتظار برای رویداد واقعی شبیه‌ساز (`botforge:simulator-action`) یا ساخت واقعی بلوک (`botforge:workspace-action`)، واکنش سازگار به دستور/بلوک اشتباه، دکمه «خودت انجامش بده» برای انجام همان اقدام واقعی و Skip؛ اتصال به `SimulatorPanel` برای auto-run و گزارش پاسخ‌ها.
  - **سیستم مأموریت:** سه مأموریت «بگو رباتت سلام کند» (۳۰ XP / Hello Star)، «یک دکمه اضافه کن» (۴۰ XP / Button Builder) و «یک کالا بفروش» (۵۰ XP / Tiny Shopkeeper) با نقشه پیشرفت، نوار XP/سطح و قفسه نشان در صفحه یادگیری.
  - **راهنمای موقعیتی ماسکوت:** `errors/contextual-hints.ts` + `MascotHost` برای نمایش دقیق‌ترین راه‌حل با یک کلیک: افزودن بلوک شروع (جریان ناقص)، افزودن و وصل‌کردن بلوک کمکی سوکت (text/number/boolean/user/message/list/table)، اصلاح خودکار فیلد خالی/نامعتبر مثل `/start`، پرش به بلوک مشکل‌دار و افزودن بلوک سازگار بعد از اتصال اشتباه؛ پاک‌شدن خودکار پس از سالم‌شدن پروژه.
  - **گالری ۲۲ ربات کامل:** `ExamplesView.tsx` همه ۲۲ ربات را با Try و Remix و تور همراه نشان می‌دهد؛ سه قالب جدید `admin-console`، `poll-maker` و `feedback-box` (مجموع ۲۲ قالب) به `fixtures/templates`، `templates.ts` و TemplatesView اضافه شدند و در تست Rust هر سه زبان اعتبارسنجی/خروجی می‌شوند.
  - **تست‌ها و شواهد:** `TutorialsEN.test.tsx` و `TutorialsFA.test.tsx` همه ۶ درس + ۳ مأموریت + ۲۲ تور گالری را در UI واقعی هر دو زبان کامل می‌کنند؛ `QuestFlow.test.tsx` واکنش اشتباه/اقدام یک‌کلیکی/راهنمای موقعیتی/Remix را تست می‌کند؛ `tutorials.test.ts` داده، شبیه‌سازی همه دستورها و hint planها را بررسی می‌کند؛ اسکریپت زمان‌دار `scripts/usability/quest_walkthrough.mjs` (EN + FA، گزارش `docs/usability/stage-22-beginner-report.json`، ~۴–۵ ثانیه) و ۱۸ اسکرین‌شات EN/FA روشن/تیره؛ گام‌های CI لینوکس و ویندوز و artifactها؛ `BUGLOG.md` BL-007.
  - **مستندات:** `docs/07-tutorials.md`، `docs/21-guide-and-learning.md`، `docs/08-quality-no-bugs.md`، `docs/12-performance-and-ci.md`، `docs/18-risk-register.md`، `docs/24-release-checklist.md`، `docs/usability/stage-22-beginner.md`، `BENCHMARKS.md`، README/fa، DECISIONS، PROGRESS.
- **مرحله ۲۱ — ظاهر و تجربه اسکرچ‌مانند (بسط نسخه ۲):**
  - **سیستم بصری v2:** گردی ۱۶–۲۸ پیکسل (`--radius-sm/md/lg/xl`) و سایه‌های کلی‌مورفیک (`--shadow-clay`) در `packages/ui/src/tokens.css`، صیقل حالت تیره، فشردگی دکمه‌ها/کارت‌ها، و حفظ کنتراست WCAG AA همه خانواده‌های بلوک و پالت‌ها در تست‌های UI.
  - **حس بلوک و بوم:** درخشش snap، بلندشدن نرم هنگام کشیدن، انیمیشن اتصال، هم‌ترازی مغناطیسی خالص + شعاع مغناطیس قوی‌تر Blockly (`snapRadius=44`)، صداهای ملایم Web Audio اختیاری (پیش‌فرض خاموش، کلید `gentleSounds` در Advanced ← حرکت)، جست‌وجوی بلوک‌های موجود روی بوم با پرش/فوکوس (بر اساس نام، نوع، شناسه یا مقدار فیلد) و culling دیداری برای بوم‌های بزرگ (آستانه ۸۰ استک، حاشیه ۵۲۰px، اندازه‌های کش‌شده، اعمال همگام قبل از اولین رنگ‌آمیزی و به‌روزرسانی روی کشیدن/چرخ/زوم) تا بوم ۱٬۰۰۰–۵٬۰۰۰ بلوکی فقط استک‌های نزدیک را رنگ کند.
  - **ماسکوت و ریزتعامل‌ها:** ماسکوت غیرمسدودکننده با واکنش‌های جشن اولین خروجی (کانفتی، یک‌بار)، راهنما هنگام گیرکردن (دکمه «گیر کردم» + رویداد) و نگرانی هنگام خطای اعتبارسنجی، قابل بستن و سازگار با کاهش حرکت؛ موجودک‌های پیشرفت به‌جای اسپینر در بررسی پروژه/خروجی/به‌روزرسانی.
  - **تور ۱۰ دقیقه اول:** کارت خانه «۱۰ دقیقه اول» یک پروژه واقعی از قالب Welcome می‌سازد و تور شش‌قدمی قالب ← تغییر نام ← خراب‌کردن امن (خالی‌کردن متن خوش‌آمد و خطای ساده در بررسی پروژه) ← اصلاح یک‌کلیکی ← شبیه‌سازی `/start` با پاسخ واقعی ← بازکردن خروجی را اجرا می‌کند؛ قابل ردکردن و ذخیره/ادامه در `botforge.onboarding.v1` («Continue your tour — step N of 6») بعد از بستن/بازکردن اپ.
  - **شواهد و CI:** ۱۴ اسکرین‌شات EN/FA روشن/تیره (خانه، قالب‌ها، یادگیری، Advanced، onboarding، ویرایشگر + حالت تیره) با بررسی RTL/فارسی/امضای PNG؛ اسکریپت walkthrough خودکار مبتدی (`scripts/usability/walkthrough.mjs`، گزارش `docs/usability/walkthrough-report.json`، ۷/۷ قدم در ۵٫۹s)؛ بنچمارک کشیدن ۱٬۰۰۰ بلوکی و بارگذاری ۵٬۰۰۰ بلوکی (`scripts/bench/drag_benchmark.mjs`، گزارش `docs/bench/drag-benchmark.json`؛ میانه فریم ۱۶٫۷ms ≈۶۰fps با ۹۷۹ بلوک پنهان‌شده)؛ اجرای هر دو در CI لینوکس و ویندوز با آپلود artifact.
  - **مستندات:** `BUGLOG.md` (BL-006)، `BENCHMARKS.md`، `docs/usability/stage-21-usability.md`، `docs/20-ui-beauty-system.md`، `docs/21-guide-and-learning.md`، `docs/08-quality-no-bugs.md`، `docs/12-performance-and-ci.md`، `docs/18-risk-register.md`، `docs/24-release-checklist.md`، README/fa، DECISIONS، PROGRESS.
- **مرحله ۲۰ — ممیزی عمیق و مدیریت باگ (بسط نسخه ۲):**
  - **ممیزی و وابستگی‌ها:** اسکریپت `scripts/audit/repo_audit.mjs --check` (TODO/FIXME، اسکن سکرت، لایسنس ۲۸۸ بسته Node، مجوز فضای کاری، مرزهای خطا) و گزارش `docs/audit/stage-20-audit.md`؛ ارتقای Vitest 3.2.7 → 5.1.2 و رفع ۲ آسیب‌پذیری critical و ۳ moderate توسعه‌ای (`pnpm audit` = ۰ آسیب‌پذیری)؛ افزودن فیلد لایسنس `MIT OR Apache-2.0` به packageهای استودیو/بلوک‌ها/UI؛ `playwright-core` 1.66.1 برای اسکرین‌شات‌ها.
  - **تاکسونومی خطا و مرز امن:** `errors/catalog.ts` با کد، عنوان/پیام/علت/راه‌حل انگلیسی و فارسی و دکمه اصلاح یک‌کلیکی برای همه کدهای IR، پروژه، خروجی/استقرار، جامعه/افزونه، هم‌خلبان، بررسی زنده، به‌روزرسانی و کرش؛ `ErrorNotice` و `ErrorBoundary` (بدون نمایش پشته خام)؛ `BUGLOG.md` برای رگرسیون‌های BL-001 تا BL-005.
  - **ایمنی کرش:** ژورنال ذخیره خودکار `botforge.project-journal.v1.<id>` با بازیابی خودکار و اعلان بازیابی (`recoveredFromJournal`)؛ نوشتن اتمیک فایل‌های خروجی در هسته Rust (اعتبارسنجی همه مسیرها قبل از نوشتن، فایل موقت + rename، پاک‌سازی موقت)؛ تست‌های kill-point و ژورنال خراب؛ گزارش کرش ناشناس اختیاری (خاموش پیش‌فرض) بدون محتوای پروژه/توکن + خروجی `botforge.bug-bundle.v1` و تنظیم حریم خصوصی در Advanced.
  - **فازینگ و ویژگی:** تست `fuzz-deep.test.ts` برای IR، پارسر پروژه، ورودی JSON بلوک‌ها، قالب‌ها و مانیفست افزونه‌ها با تعداد تکرار از `BOTFORGE_FUZZ_ITERATIONS`؛ گردش‌کار شبانه `.github/workflows/nightly-fuzz.yml` روی ۱۰۰٬۰۰۰ ورودی؛ تست‌های ویژگی TS (اعتبارسنجی/مهاجرت/شبیه‌سازی/رفت‌وبرگشت) و Rust (خروجی سه‌زبانه پروژه‌های تصادفی معتبر و رد ساختاریافته نامعتبر)؛ تست‌های Rust فاز با متغیر محیطی.
  - **اسکرین‌شات EN/FA RTL:** اسکریپت `scripts/screenshots/capture.mjs` با Chromium/Playwright-core که خانه، Advanced و ویرایشگر را در انگلیسی و فارسی RTL می‌گیرد، `dir=rtl` و متن فارسی را بررسی می‌کند و `docs/screenshots/` را می‌سازد؛ اجرای آن در CI با آپلود artifact.
- **مرحله ۱۹ — کارایی افراطی و مقیاس:**
  - تقسیم باندل فرانت‌اند با `manualChunks` (Blockly/React/locales) و کاهش ورودی اصلی از ~۳۹۲KB به ~۸۰KB gzip؛ اسکریپت `scripts/bench/check_frontend_budgets.mjs` با بودجه‌های JS/CSS و اجرای آن در CI بعد از build.
  - کش خروجی افزایشی در `botforge-core` (`cached_generate` بر اساس زبان+گزینه‌ها+IR، حداکثر ۳۲ ورودی، شمارنده hit/miss، `clear_export_cache`) و تست invalidation؛ بنچمارک CLI برای welcome و پروژه ۱٬۲۰۱ بلوکی در هر سه زبان با `--large --assert-budget` در CI و آپلود artifact `benchmark-results`.
  - تست کارایی ویرایشگر ۱۰٬۰۰۰ بلوکی + ثبت اعداد ۵٬۰۰۰/۱۰٬۰۰۰ بلوک، ۲۰٬۰۰۰ بررسی سوکت، سوکت/فایل، شروع و حافظه ربات‌های Python/TS/Rust و باندل‌ها در `BENCHMARKS.md` و `docs/12-performance-and-ci.md`.
  - صف Redis اختیاری در ربات‌های تولیدشده هر سه زبان (`BOTFORGE_REDIS_URL`, `BOTFORGE_WORKERS` ۱ تا ۳۲): کلاینت خالص RESP بدون وابستگی جدید (پشتیبانی AUTH/SELECT/رمز)، حذف تکراری با `SET NX EX 86400`، صف FIFO با `RPUSH`/`LPOP`، worker برای رویدادهای پیام/دکمه/واکنش/نظرسنجی/زمان‌بندی، لاگ ساخت‌یافته و fallback مستقیم در نبود/قطعی Redis؛ تست RESP در تست‌های تولیدی TS/Python/Rust و تست E2E محلی با سرور RESP ساختگی؛ سرویس `redis:7-alpine` با healthcheck و `BOTFORGE_WORKERS=2` در `docker-compose.yml` تولیدشده.
  - مستندات `docs/12-performance-and-ci.md`, `docs/17-data-and-scale.md`, `BENCHMARKS.md`, README/fa، DECISIONS و PROGRESS؛ تست‌های جدید ۱۰٬۰۰۰ بلوکی/کش/Redis؛ مجموع ۱۷۳ تست TS و ۵۹ تست Rust محلی (پس از افزودن تست‌ها).
- **مرحله ۱۸ — استقرار و مشاهده‌پذیری:**
  - جادوگر **Deploy** در هدر ویرایشگر (`DeployDialog`) برای هدف‌های محلی، Docker، VPS (systemd) و PaaS (Render/Railway/Fly) با انتخاب زبان و پولینگ/وب‌هوک؛ اعتبارسنجی پورت/دامنه و پیش‌نمایش فایل‌ها؛ فرمان Tauri و هسته `generate_deploy_bundle` با تولید `DEPLOY.md` دوزبانه، `deploy/env.production.example` فقط جای‌نگهدار، `deploy/manifest.json`، `deploy/backup.sh`، اسکریپت‌های محلی، `Dockerfile`/`docker-compose.yml`/`.dockerignore`، `botforge.service`/`install.sh`/`Caddyfile.example` و قالب‌های `render.yaml`/`railway.json`/`fly.toml`؛ پورت/healthcheck سلامت بر اساس پولینگ/وب‌هوک.
  - جادوگر توکن/وب‌هوک با بررسی زنده `getMe`، `getWebhookInfo`، `setWebhook` اختیاری و بررسی `/health`؛ توکن و رمز فقط در حافظه می‌مانند و هرگز در پروژه، `localStorage`، خروجی، لاگ یا تست ذخیره نمی‌شوند (تست UI بررسی می‌کند).
  - ربات‌های تولیدشده در هر سه زبان: لاگ ساخت‌یافته JSON (`logStructured`/`_log_structured`/`log_structured`)، شمارنده و گزارش خطای امن با حذف توکن (`recordError`/`record_error`)، متریک Prometheus در `/metrics`، سلامت `/health`، پنل وب خودبسنده امن `/admin` و APIهای محافظت‌شده با `BOTFORGE_ADMIN_TOKEN`: آمار کاربران/مشترکین/سفارش‌ها/درآمد/خطاها، پیام همگانی بخش‌بندی‌شده و قابل ادامه (`all/users/admins/subscribers/tag:<tag>` با offset/limit) و پشتیبان JSON شامل snapshot جدول‌های SQLite؛ مسیرهای ops در وب‌هوک روی همان پورت (Rust با merge در axum router) و در پولینگ روی `BOTFORGE_ADMIN_PORT` یا `PORT`.
  - افزودن `axum`/`serde_json` به خروجی Rust و وابستگی `botforge-export-common` به هسته؛ متدهای `admin_summary`/`adminSummary` و `backup_snapshot`/`backupSnapshot` در لایه دیتابیس هر سه زبان؛ خطاهای هندلرهای پیام/دکمه/واکنش/نظرسنجی/زمان‌بندی در گزارش خطا ثبت می‌شوند.
  - تست‌های جدید Rust (`deploy.rs`, `generate_deploy_bundle`، تست‌های تولیدکننده‌ها و تست رفتاری `admin_stats_backup_and_segments` در همه نمونه‌ها) و TS (`deploy/api.test.ts`, `deploy/telegram.test.ts`, `components/DeployDialog.test.tsx`)؛ مستند `docs/14-deployment-observability.md`، README/fa، DECISIONS و PROGRESS به‌روز شدند؛ مجموع ۱۷۲ تست TS و ۵۸ تست Rust پاس.
- **مرحله ۱۷ — مینی‌اپ و ویجت:**
  - مدل اختیاری `miniApp` در IR/`.botforge` با اعتبارسنجی هم‌ارز TS/Rust (رنگ hex، زمان دور ۵–۱۲۰، امتیاز هر لمس ۱–۱۰۰، ظرفیت جدول ۱–۲۰، طول متن‌ها) و مهاجرت خودکار پروژه‌های قدیمی.
  - طراح بصری `MiniAppDialog` در هدر ویرایشگر با رنگ‌انتخاب‌کن، پیش‌نمایش زنده آفلاین `renderMiniAppPreviewHtml` (`iframe sandbox="allow-scripts"`، CSP سخت‌گیرانه، escape کامل، بدون شبکه/توکن) و ذخیره/بازگشت در پروژه.
  - سه بلوک جدید (مجموع ۱۰۴): `send_mini_app` (دکمه `web_app`، فقط HTTPS)، `event_mini_app` (فقط `web_app_data` تلگرام، ضد جعل متن چت) و `mini_app_score` (اعتبارسنجی JSON با سقف ۲۰۴۸ بایت، `v:1`، `game:"tap"`، امتیاز ۰–۱۰۰۰۰۰ و زمان ۵–۱۲۰؛ نامعتبر = ۰) در IR، کاتالوگ، localeها، شبیه‌ساز و هر سه خروجی Python/TypeScript/Rust.
  - خروجی `miniapp/index.html` در هر سه زبان: بازی HTML5 خودبسنده با بوم سکه، زمان دور، امتیاز هر لمس، دکمه‌ها، جدول امتیاز محلی و ارسال فقط داخل تلگرام با `Telegram.WebApp.sendData`؛ CSP سخت‌گیرانه، اسکریپت فقط از `telegram.org` و بدون هیچ توکن/سکرت.
  - آداپتورهای Python/TypeScript/Rust: `message.web_app_data` تنها مبدأ رویداد، ارسال دکمه `web_app` با `WebAppInfo`/`webApp`، بررسی دوباره HTTPS و تست‌های تولیدی اعتبارسنجی داده؛ تست‌های شبیه‌ساز برای `/play`، امتیاز معتبر، امتیاز خارج از محدوده، داده بزرگ، جعل متن `[mini_app]` و آدرس `javascript:`.
  - قالب `mini-app-game` فقط با بلوک و نمونه‌های طلایی `examples/{python,typescript,rust}/mini-app-game` در CI؛ تست‌های جدید `miniapp/model.test.ts` و `MiniAppDesigner.test.tsx` و تست‌های تولیدکننده‌ها؛ مستندات `docs/29-mini-apps-widgets.md`، کاتالوگ ۱۰۴ بلوکی و به‌روزرسانی README/fa/DECISIONS/PROGRESS.
- **مرحله ۱۶ — هم‌خلبان هوش مصنوعی و همکاری:**
  - برنامه‌ریز آفلاین دوزبانه `copilot/planner.ts` برای ساخت بلوک از دستور ساده (دستور/پیام/عضویت با دکمه‌های اختیاری) با اعتبارسنجی IR و خطاهای ساده؛ دیالوگ `CopilotDialog` با پیش‌نمایش و دکمه اجباری «اعمال بلوک‌ها»؛ هیچ تغییری بدون تأیید کاربر اعمال نمی‌شود و قبل از اعمال نسخه پشتیبان «Before copilot apply» ذخیره می‌شود.
  - حالت آنلاین اختیاری `copilot/provider.ts` (OpenAI-compatible) با اعتبارسنجی JSON/IR و خطاهای شبکه/HTTP؛ کلید فقط در گاوصندوق سیستم‌عامل با فرمان‌های Tauri `copilot_keychain_available/save_key/load_key/has_key/delete_key` و crate `keyring` روی ویندوز/مک نگه داشته می‌شود؛ هیچ کلیدی در پروژه یا `localStorage` ذخیره نمی‌شود و حالت آفلاین بدون اینترنت/کلید کامل کار می‌کند.
  - تاریخچه نسخه محلی `collab/history.ts` (حداکثر ۲۰ نسخه با برچسب خودکار/دستی/قبل از بازگرداندن/قبل از هم‌خلبان، ذخیره خودکار در autosave) و تفاوت بصری Added/Removed/Changed؛ دیالوگ `HistoryDialog` با انتخاب نسخه، تأیید دو مرحله‌ای بازگرداندن و ذخیره پشتیبان قبل از بازگرداندن.
  - نظر روی بلوک با `collab/comments.ts` (`botforge.block-comments.v1.<projectId>`) و تب Comments در `HistoryDialog`: انتخاب بلوک، نویسنده، متن (حداکثر ۵۰۰)، حل/بازکردن و حذف؛ مقاوم در برابر `localStorage` خراب.
  - تست‌های `planner.test.ts`, `keychain.test.ts`, `history.test.ts`, `CopilotHistory.test.tsx`؛ مجموع ۱۵۹ تست TS و ۴۶ تست Rust پاس.
- **مرحله ۱۵ — جامعه و بازارچه قالب:**
  - گالری جامعه داخل اپ (`CommunityView`) با پنج قالب منتخب، امتیازدهی ۱ تا ۵ ستاره ذخیره‌شده محلی، «استفاده از قالب» یک‌کلیکی برای ساخت پروژه واقعی، نمایشگاه و چالش ماهانه و لینک‌های حاکمیت.
  - اشتراک امن قالب با فرمت `botforge.template.v1` (فقط متادیتا + IR هسته، بدون workspace/سکرت) در `apps/studio/src/community/model.ts`: اعتبارسنجی فرمت/فیلد/اندازه (حداکثر ۴۰۰KB و ۵۰۰ بلوک)، اعتبار IR، رد بلوک خطرناک، اسکن الگوهای سکرت/Bearer/کلید خصوصی، اسکریپت/HTML، آدرس با رمز/user:pass و فیلد ناشناخته؛ آماده‌سازی/دانلود/کپی/انتشار محلی و واردکردن قالب یا افزونه از متن/فایل با پیام‌های ساده انگلیسی/فارسی.
  - نصب افزونه‌های اشتراکی از گالری با همان اعتبارسنج امن و ذخیره امن `localStorage` (`botforge.community.items.v1` و `botforge.community.ratings.v1`) با نادیده‌گرفتن ورودی خراب.
  - حاکمیت و مشارکت: `COMMUNITY.md`، `docs/27-community-governance.md`، `docs/28-community-showcase.md`، به‌روزرسانی `CONTRIBUTING.md` و فرم‌های Issue (`good-first-issue`, `template_proposal`, `translation`)؛ مسیر مشارکت بدون سکرت، چرخش نگه‌دارنده و ادامه جامعه بدون صاحب‌یگانه.
  - تست‌های `community/model.test.ts` (۶ تست)، `community/CommunityView.test.tsx` (۳ تست UI) و `community/governance.test.ts` (سند/امنیت)؛ مجموع ۱۴۸ تست TS و ۴۶ تست Rust پاس.
- **مرحله ۱۴ — پک‌های توسعه:**
  - ۱۱ بلوک جدید (مجموع ۱۰۱) در سه دسته/پک: دیسکورد (`discord_webhook`, `discord_embed` با وب‌هوک `.env`)، اتوماسیون/API (`json_get`, `json_make`) و بازی دوبعدی (`scene_set_background`, `sprite_create`, `sprite_move`, `sprite_touching`, `sprite_position`, `scene_add_score`, `scene_score`) در Rust IR، کاتالوگ TS، localeها، شبیه‌ساز و هر سه خروجی Python/TypeScript/Rust.
  - شبیه‌ساز با `SceneState` زنده (پس‌زمینه، شخصیت‌ها، برخورد AABB، امتیاز) و پشتیبانی Discord/JSON؛ تست‌های قالب‌های `discord-alerts`, `automation-demo`, `game2d-demo` و نمونه‌های طلایی سه‌زبانه در CI.
  - سیستم افزونه جامعه (`fixtures/packs/example-plugin.json` و `validatePluginManifest` در `@botforge/blocks`): فقط ماکروهای statement اعلامی از بلوک‌های هسته، بررسی کامل فرمت/شناسه/دسترسی/سوکت/ارجاع/بلوک خطرناک/حجم؛ نصب/ذخیره/بارگذاری در `localStorage` (`botforge.plugins.v1`) با نادیده‌گرفتن امن ورودی خراب؛ گسترش ماکرو به IR هسته با rewiring والدها (`packs/macro.ts`)؛ دیالوگ مدیر پک در Advanced و افزودن بلوک‌های افزونه به جعبه‌ابزار/جست‌وجو/Blockly.
  - مستندات کامل ساخت افزونه `docs/15-plugin-system.md` با مثال کامل، مرور پک‌ها `docs/26-extension-packs.md`، کاتالوگ ۱۰۱ بلوکی `docs/03-block-catalog.md` و تست‌های واحد/UI/شبیه‌ساز/هم‌گامی؛ مجموع ۱۳۸ تست TS و ۴۶ تست Rust پاس.
## 1.0.0 — انتشار ویندوز (۲۰ دسامبر ۲۰۲۶)

**یادداشت انتشار ۱٫۰:** اولین انتشار ویندوز BotForge Studio با ۹۰ بلوک، خروجی Python/TypeScript/Rust، شبیه‌ساز، دیتابیس، بازی/فروشگاه، API/AI، آموزش تعاملی، نصبی NSIS با WebView2 خودکار، بررسی به‌روزرسانی از GitHub Releases و مهاجرت خودکار پروژه‌های قدیمی. جزئیات کامل در `docs/release-notes-1.0.md` و `docs/25-windows-install.md`.

- **مرحله ۱۳ — انتشار ویندوز:**
  - نسخه ۱٫۰٫۰ در Cargo workspace، packageها، `tauri.conf.json` و `app-info` هماهنگ شد؛ `APP_VERSION` و گزارش باگ به ۱٫۰ رسیدند.
  - نصبی NSIS در `tauri.conf.json` (`targets: ["nsis"]`) با نصب `currentUser`، انتخاب زبان English/Farsi و `webviewInstallMode: embedBootstrapper` (نصب خودکار WebView2 هنگام نبود)؛ `publisher`, `shortDescription`, `longDescription` و `category` تنظیم شد.
  - ورک‌فلوی `Windows build` اکنون `tauri build --bundles nsis` می‌سازد، نصب بی‌صدا در پوشه تمیز را آزمایش می‌کند و دو آرتیفکت `botforge-studio-windows-x64` و `botforge-studio-windows-installer` (شامل `SHA256SUMS.txt`) آپلود می‌کند. ورک‌فلوی جدید `release.yml` با تگ `v*` یا دستی، نصب‌کننده و checksum را در GitHub Release منتشر می‌کند.
  - بررسی به‌روزرسانی داخل اپ (`src/updates.ts` و بخش Updates در پنل حرفه‌ای): مقایسه نسخه معنایی، خواندن آخرین GitHub Release، انتخاب فایل `setup.exe`، لینک دانلود/صفحه انتشار و پیام آرام در قطعی شبکه؛ اپ هرگز به‌خاطر خطای شبکه نمی‌خوابد.
  - صفحه دانلود عمومی دوزبانه در `site/` با دکمه دانلود، توضیح SmartScreen، انیمیشن SVG (`demo.svg`) و راهنمای نصب؛ مستندات `docs/25-windows-install.md` و `docs/release-notes-1.0.md`؛ مسیر مهاجرت v1/v2→v3 با پشتیبان/بازگرداندن تست شد.
  - تست‌های جدید `updates.test.tsx` (نسخه‌ها، موفق/هم‌نسخه/خطا، UI) و `quality/release.test.ts` (هم‌گامی نسخه‌ها، پیکربندی NSIS/WebView2، ورک‌فلوها، سایت و مهاجرت قدیمی)؛ مجموع ۱۲۹ تست TS و ۴۶ تست Rust پاس.

- **مرحله ۱۲ — سخت‌گیری کیفیت و شکار باگ:**
  - فازینگ قطعی و بدون وابستگی جدید: ۳۰۰ فایل پروژه جهش‌یافته/بریده/تصادفی و ۳۰۰ IR در `apps/studio/src/quality/fuzz.test.ts`، تست فایل خراب ۲۰۰ کیلوبایتی در localStorage، ۲۴۰ ورودی تصادفی workspace/شبیه‌ساز، و ۷۵۰ ورودی تصادفی/جهشی `validate_json`/`migrate_json` در `crates/ir/tests/fuzz.rs`؛ همه ورودی‌های خراب خطای ساختاریافته برمی‌گردانند و هیچ کرشی رخ نمی‌دهد.
  - گزارش باگ داخل اپ در پنل حرفه‌ای: دیالوگ امن با یادداشت کاربر، پیش‌نمایش گزارش شامل نسخه/تنظیمات/تعداد پروژه‌ها/پلتفرم، حذف خودکار الگوهای توکن/کلید/Bearer/رمز (`scrubSecrets`)، کپی/دانلود متنی و بستن با Escape بدون بستن پنل حرفه‌ای؛ هیچ محتوای پروژه/چت/توکنی وارد گزارش نمی‌شود.
  - چک‌لیست انتشار و سیاست رگرسیون در `docs/24-release-checklist.md` (انگلیسی/فارسی) و به‌روزرسانی `docs/08-quality-no-bugs.md`, `docs/12-performance-and-ci.md`, `docs/18-risk-register.md`.
  - بنچمارک‌های مرحله ۱۲ با روند در `BENCHMARKS.md`: باندل فرانت‌اند (JS ۱٬۲۸۳٬۰۷۲ بایت / gzip ۳۴۴٬۷۵۱؛ CSS ۶۶٬۶۲۰ / gzip ۱۶٬۲۷۸)، زمان خروجی CLI سه زبان و شش قالب، شروع/حافظه سناریوی مشترک (Python ۱۱۸٫۶ms، TS ۱۶۰٫۶ms، Rust ۳٫۲ms)، کارایی ۵٬۰۰۰ بلوک و اندازه آرتیفکت ویندوز (۲٬۳۷۱٬۰۴۷ بایت)؛ اسکریپت بازتولید `scripts/bench/export_bench.py`.
  - تست‌های جدید فازینگ و گزارش باگ؛ مجموع ۱۲۱ تست TS و ۴۶ تست Rust پاس.
- **مرحله ۱۱ — آموزش تعاملی و قالب‌ها:**
  - مسیر یادگیری شش‌درسی داخل اپ: اولین ربات در ۱۵ دقیقه، نگهبان گروه، دیتابیس، بازی مسابقه‌ای، فروشگاه کامل و انتشار؛ هر درس حداقل سه مرحله با قدم بعدی روشن و نشان پایان درس.
  - راهنمای درس همراه در ویرایشگر با شمارنده قدم، نقطه‌های پیشرفت، عنوان/توضیح/نکته، بلوک کانونی با برجسته‌سازی روی بوم، دستور آزمایشی (`/start`) و دکمه‌های قبلی/بعدی/پایان/توقف.
  - ذخیره و ادامه پیشرفت در `localStorage` (`botforge.learning-progress.v1`) با اعتبارسنجی و محدودسازی امن؛ کارت «از همان‌جا که بودی ادامه بده» و بازگشایی همان پروژه و مرحله بعد از بستن اپ.
  - کتابخانه مثال واقعی `echo`, `reminder`, `mini-shop` در `fixtures/templates/` و تبدیل یک‌کلیکی مثال به پروژه واقعی قابل ویرایش.
  - دکمه «توضیح بده» روی هر ۹۰ بلوک (با انتخابگر کامل بلوک‌ها، مثال واقعی، اشتباه رایج، بلوک‌های مرتبط و درس کوتاه دسته)، روی هر خطای بررسی پروژه و روی هر هشت تنظیم خروجی؛ همه به انگلیسی و فارسی.
  - تست‌های جدید مسیر یادگیری/پیشرفت/توضیح بلوک‌ها و جریان کامل ساخت و اجرای اولین ربات، ذخیره/ادامه بعد از بازکردن مجدد و جست‌وجوی قالب‌های جدید در Rust؛ مجموع ۱۱۴ تست TS و ۴۳ تست Rust پاس.
- **مرحله ۱۰ — هوش مصنوعی، API و اتوماسیون:**
  - ۱۴ بلوک جدید (مجموع ۹۰) در دسته‌های جدید API و اینترنت و هوش مصنوعی: `http_get`, `http_post`, `http_request_advanced`, `api_response`, `api_ok`, `api_status`, `api_error`, `ai_chat`, `ai_summarize`, `ai_translate`, `ai_classify`, `rss_fetch`, `rss_latest`, `send_email` در IR، کاتالوگ، شبیه‌ساز و هر سه خروجی.
  - مدیریت امن سکرت: بلوک‌ها فقط نام متغیر محیطی را نگه می‌دارند؛ اعتبارسنج IR و UI نام متغیر نامعتبر (`ir.invalid_env_name`) و هدر شبیه کلید (`ir.secret_in_block`) را رد می‌کند؛ `.env.example` فقط جای‌نگهدار دارد.
  - تماس بیرونی مقاوم در Python/TypeScript/Rust: مهلت ۱۰ ثانیه، تلاش دوباره برای شبکه/۴۲۹/۵xx، فاصله حداقلی `BOTFORGE_EXTERNAL_MIN_INTERVAL`، خطای ساده ۴۰۱/۴۰۴/۴۲۹/۵xx و پاسخ جایگزین امن برای AI؛ قطع سرویس ربات را نمی‌خواباند.
  - شبیه‌ساز آخرین نتیجه API/AI/RSS/ایمیل را با موفق/ناموفق، کد وضعیت، پاسخ و خطا نشان می‌دهد؛ URL یا متن حاوی `offline` مسیر خطای امن را تمرین می‌دهد.
  - قالب‌های کامل `ai-assistant` و `api-hub` فقط با بلوک (چت/خلاصه/ترجمه/دسته‌بندی، API آب‌وهوا، وب‌هوک خروجی با کلید .env، RSS و ایمیل)؛ نمونه‌های طلایی سه‌زبانه با تست `external_services_fail_safely` و `BOTFORGE_OFFLINE=1` در CI؛ به‌روزرسانی کاتالوگ ۹۰ بلوکی و مستندات.
- **مرحله ۰۹ — بازی و اقتصاد و فروشگاه:**
  - ۱۹ بلوک جدید (مجموع ۷۶) برای اقتصاد بازی (`game_coins`, `game_xp`, `game_level`, `game_lives`, `game_set_lives`, `game_add_xp`, `game_reward_once`, `game_daily_reward`)، فروشگاه (`shop_buy`, `shop_purchase_ok`, `shop_inventory_count`, `shop_inventory_add`, `shop_inventory_remove`, `shop_sales_report`, `shop_receipt`, `shop_payment_status`, `shop_set_payment_status`) و کمکی‌های متنی (`text_equals`, `number_to_text`) در Rust IR، کاتالوگ TS، شبیه‌ساز و هر سه خروجی.
  - مایگریشن اقتصاد تولیدی برای پروژه‌های دارای بلوک بازی/فروشگاه با جدول‌های `wallets`, `inventory`, `reward_claims`, `orders`؛ جایزه یک‌بار/روزانه با کلید یکتا و `BEGIN IMMEDIATE`، خرید اتمی با کم‌کردن شرطی سکه، جلوگیری از سکه منفی و دوباره‌خرج‌کردن، حذف شرطی از کوله.
  - تست تولیدشده `test_economy_is_atomic_and_replay_safe`/معادل در Python، TypeScript و Rust که تکرار جایزه، سکه روزانه، خرید ناکافی، کوله، سطح، جان، رسید، وضعیت پرداخت و گزارش فروش را بررسی می‌کند.
  - شبیه‌ساز با وضعیت زنده اقتصاد/کوله/سفارش‌ها و تست‌های ضد تکرار و ضد دوباره‌خرج‌کردن؛ قالب‌های کامل `quiz-game` و `shop-store` فقط با بلوک؛ نمونه‌های طلایی سه‌زبانه جدید و اجرای تست‌هایشان در CI؛ به‌روزرسانی مستندات و کاتالوگ ۷۶ بلوکی.
- **مرحله ۰۸ — طراح بصری دیتابیس:**
  - مدل `database` در IR و `.botforge` نسخه ۳ (مهاجرت از v1/v2 با پشتیبان): موتور SQLite/PostgreSQL، جدول‌ها و ستون‌ها با کلید اصلی/یکتا/ارجاع، رابطه‌های یک‌به‌چند و چندبه‌چند، داده نمونه و مایگریشن‌های عملیاتی نسخه‌دار.
  - دیالوگ طراح دیتابیس با بوم جدول‌ها، ویرایش ستون‌ها، ساخت رابطه‌ها، داده نمونه، پشتیبان‌گیری/برگرداندن، اعتبارسنجی ساده و هشدار تأیید قبل از حذف جدول/ستون.
  - تولید `migrations/*.sql` افزایشی (حفظ داده هنگام افزودن/تغییرنام جدول و ستون) و لایه دیتابیس در Python (`sqlite3`)، TypeScript (`node:sqlite`) و Rust (`rusqlite` bundled) با اجرای idempotent و تست حفظ سطر قدیمی هنگام `ADD COLUMN`.
  - ۸ بلوک داده (`db_set`, `db_update`, `db_get`, `db_delete`, `db_clear`, `db_count`, `db_sort`, `db_rank`) در هر سه زبان، شبیه‌ساز و مستندات؛ مجموع ۵۷ بلوک.
  - قالب بازی امتیازی بدون SQL و نمونه‌های طلایی `examples/{python,typescript,rust}/score-game` با تست در CI؛ پشتیبانی SQL لهجه PostgreSQL و تست تولید آن در هر سه زبان.
  - ۱۰۳ تست TS و ۴۳ تست Rust پاس.
- **مرحله ۰۷ — پک غول تلگرام:**
  - ۲۴ بلوک جدید (مجموع ۴۹) برای رویدادهای عکس/فایل/عضویت/واکنش/نظرسنجی/زمان‌بندی، رسانه، کیبورد معمولی، ویرایش/حذف/سنجاق، پست کانال، صف انتشار/تأیید/زمان‌بندی/آمار محتوا، مشترک و پیام همگانی، اخطار/سکوت/بن/نقش و کمکی‌های متن/شناسه کاربر.
  - پیاده‌سازی یکسان در هر سه خروجی Python/TypeScript/Rust با قرارداد ترابری گسترده و آداپتورهای واقعی؛ رویداد زمان‌بندی با `BOTFORGE_ADMIN_CHAT_ID`.
  - هفت قالب آماده فقط با بلوک (خوش‌آمد، فروشگاه، پشتیبانی، نگهبان گروه، برنامه‌ریز کانال، رزرو نوبت، مسابقه) با تست‌های اعتبارسنجی و رفت‌وبرگشت IR↔Blockly و تولید موفق در هر سه زبان.
  - دیالوگ تأیید و بنر هشدار برای بلوک‌های خطرناک (بن، پیام همگانی، تغییر نقش) و مستندات کامل هر ۴۹ بلوک با مثال واقعی.
  - تست‌های شبیه‌ساز، UI، قالب‌ها و مستندات؛ ۹۵ تست TS و ۴۱ تست Rust پاس.
- **مرحله ۰۶ — خروجی Rust:**
  - تولیدکننده Rust `botforge-codegen-rust` با teloxide 0.17.0 و Tokio، خطاهای تایپ‌دار `BotError`، لاگ `env_logger`، تنظیمات `.env`، پولینگ/وب‌هوک axum، تلاش دوباره `retry_after`، Docker، README دوزبانه با راهنمای قدم‌به‌قدم ویندوز و اسکریپت‌های اجرا.
  - ساختار تک‌فایلی (`src/lib.rs`) و چندفایلی package/flat، منطق خوانای `Logic`/`Transport` بدون ماکرو و تست‌های `cargo test` با ترابری فرضی.
  - فرمان Tauri `generate_rust_export`، فعال‌شدن Rust در دیالوگ خروجی و پوشش کامل ۲۵ بلوک در جدول سازگاری برای هر سه زبان.
  - نمونه‌های طلایی `examples/rust/welcome-single` و `welcome-multi` با تست هم‌گامی Rust، جاب CI جدید `rust-export` (clippy/test نمونه‌ها) و بررسی هم‌ارزی سناریوی مشترک سه‌زبانه.
  - بنچمارک اندازه، سرعت شروع و حافظه هر سه خروجی در `BENCHMARKS.md` و ۳۹ تست Rust پاس.
- **مرحله ۰۵ — خروجی TypeScript:**
  - کرات مشترک `botforge-export-common` برای گزینه‌ها، نقشه فایل و پاسخ JSON مشترک Python/TypeScript.
  - تولیدکننده Rust `botforge-codegen-typescript` با grammY 1.48.0، TypeScript 5.7.2 سخت‌گیرانه (strict/noUncheckedIndexedAccess/NodeNext)، پولینگ و وب‌هوک `node:http`، Docker، README/کامنت دوزبانه و تست‌های `node:test` با ترابری فرضی.
  - جدول سازگاری بلوک‌ها داخل دیالوگ خروجی (Python و TypeScript کامل، Rust شفاف به مرحله ۰۶ موکول) و فعال‌شدن انتخاب زبان TypeScript در UI.
  - نمونه‌های طلایی `examples/typescript/welcome-single` و `welcome-multi` با تست هم‌گامی Rust، جاب CI جدید `typescript-export` (typecheck/test/build) و بررسی هم‌ارزی سناریوی مشترک Python/TypeScript.
  - ۸۷ تست TS و ۳۳ تست Rust پاس.
- **مرحله ۰۴ — خروجی Python:**
  - تولیدکننده Rust `botforge-codegen-python` با گزینه‌های تک‌فایلی/چندفایلی (پوشه پکیج یا تخت)، پولینگ/وب‌هوک، Docker، زبان README و کامنت؛ اعتبارسنجی IR قبل از تولید.
  - کد تمیز aiogram 3.34.0 با `Logic`/`Transport` جدا از آداپتور، مدیریت `TelegramRetryAfter` و فاصله ارسال، بارگذاری `.env` بدون سکرت، اسکریپت اجرا، README دوزبانه و تست‌های `unittest` با تلگرام فرضی.
  - فرمان‌های Tauri `generate_python_export` و `write_export_files` با جلوگیری از پوشه غیرخالی و مسیر ناامن؛ دیالوگ خروجی با پیش‌نمایش فایل‌ها و انتخاب گزینه‌ها.
  - نمونه‌های طلایی `examples/python/welcome-single` و `welcome-multi` با تست هم‌گامی Rust و جاب جدید Python در CI (تست‌ها، کامپایل، بررسی آداپتور aiogram).
  - ۸۵ تست TS و ۲۷ تست Rust پاس.

- **مرحله ۰۳ — IR نسخه‌دار، اعتبارسنج و شبیه‌ساز:**
  - IR نسخه ۱ با شناسه‌های پایدار، تبدیل از workspace بلوکی، مهاجرت v0→v1 و `.botforge` نسخه ۲ با `ir` و سناریوها؛ مهاجرت خودکار v1 با پشتیبان و دکمه بازگرداندن.
  - اعتبارسنج کامل در کرات Rust `botforge-ir` و نمای `botforge-core`/فرمان Tauri `validate_ir` با هم‌ارزی fixture با اعتبارسنج TS؛ تشخیص ساختاریافته با کد، بلوک، ورودی/فیلد، مورد انتظار و یافته.
  - خطاهای دوزبانه انسانی با «چه شد/کجا/راه‌حل» در پنل بررسی پروژه و پرش/برجسته‌سازی بلوک با کلیک؛ هشدارهای غیرمسدودکننده برای پروژه بدون رویداد یا بلوک جدا.
  - شبیه‌ساز چت بدون توکن با کاربر/گروه فرضی، مدیر آزمایشی، دکمه‌ها، پاسخ به پیام، متغیرهای زنده، جدول‌ها و اجرای قدم‌به‌قدم با روشن‌شدن بلوک فعال.
  - تست‌های سناریویی داخل اپ (بفرست/انتظار پاسخ)، ذخیره در پروژه و نمایش نتیجه هر قدم.
  - بلوک‌های حداقلی `event_button` و `send_buttons` برای شبیه‌سازی دکمه‌ها.
  - ۸۰ تست TS (شامل ۱۴ تست IR، ۱۳ تست موتور/سناریو و ۱۰ تست ویرایشگر) و ۱۹ تست Rust پاس.

- **مرحله ۰۲ — هسته ویرایشگر بلوکی:**
  - ویرایشگر Blockly 13 با رندرر Zelos، تم اختصاصی BotForge، دسته‌بندی‌های رنگی، RTL کامل و چیدمان واکنش‌گرا.
  - کاتالوگ ۲۳ بلوک هسته در ۷ دسته در `@botforge/blocks` و جست‌وجوی جمله ساده انگلیسی/فارسی با نرمال‌سازی حروف.
  - سوکت‌های تایپ‌دار هفت‌گانه، رد اتصال نادرست و پیام راهنمای دوزبانه با دلیل و پیشنهاد اصلاح.
  - نوار ابزار واگرد/از نو/زوم/جای‌دادن و ابزارهای حرفه‌ای (کپی/تکرار، گروه‌بندی و جمع‌کردن، بازکردن، مرتب‌کردن، مینی‌مپ) پشت دکمه «حرفه‌ای».
  - ذخیره خودکار محلی با دیبانس و نوشتن فوری هنگام بسته/مخفی‌شدن صفحه، بازیابی پروژه، و فایل نسخه‌دار `.botforge` (نسخه ۱) با ذخیره/بازکردن و خطاهای ساده.
  - بنچمارک ۵٬۰۰۰ بلوک و ۲۰٬۰۰۰ بررسی سوکت در `BENCHMARKS.md` ثبت شد؛ ۴۷ تست پاس.

- **مرحله ۰۱ — پوسته گوگولی و سیستم طراحی:**
  - دیزاین‌سیستم در `@botforge/ui`: رنگ دسته‌بندی‌شده ۱۴ خانواده بلوک برای تم روشن/تیره، تم کنتراست بالا، توکن‌های فاصله/گردی/سایه/حرکت، آیکون‌های SVG اختصاصی و تست کنتراست WCAG AA.
  - فونت‌های بسته‌بندی‌شده Inter، وزیرمتن، IBM Plex Sans Arabic، Noto Naskh Arabic و JetBrains Mono با انتخابگر فونت در حالت حرفه‌ای.
  - صفحه خانه دوزبانه با کارت‌های بزرگ «پروژه جدید»، «از قالب آماده»، «ادامه بده»، «یاد بگیر» و «نمونه‌ها» و جریان ساخت پروژه در دو کلیک.
  - پنل تنظیمات حرفه‌ای پشت یک دکمه با تم، فونت، اندازه متن، کنتراست بالا، کاهش حرکت، اعداد فارسی و بازگشت به پیش‌فرض؛ به‌همراه محبوس‌کردن فوکوس، Escape و بازگشت فوکوس.
  - چیدمان کامل RTL فارسی، تاریخ جلالی و ارقام فارسی با Intl، لینک پرش به محتوا و احترام به کاهش حرکت سیستم.
  - ذخیره تنظیمات و پروژه‌های اخیر در `localStorage` برای «ادامه بده»؛ ویرایشگر بلوک و فایل `.botforge` در مراحل بعد.
  - تست‌ها: ۲۰ تست پاس شامل ۹ تست رابط اپ، ۴ تست کمکی، ۶ تست دیزاین‌سیستم و ۱ تست پکیج بلوک.

- **مرحله ۰۰ — پی‌ریزی و اسکلت پروژه:**
  - ساختار monorepo با `apps/studio`، `crates/core`، `crates/ir`، `crates/codegen-python/typescript/rust`، `packages/ui`، `packages/blocks`، `examples` و `docs`.
  - پوسته خالی Tauri 2 + React + TypeScript با صفحه پایه دوزبانه انگلیسی/فارسی و آزمون‌های Vitest برای رندر، تغییر RTL و تقارن locale.
  - ورک‌اسپیس Rust با کریت‌های اسکلت و تست‌های پایه؛ ورک‌فلوی CI برای فرمت، لینت، تایپ‌چک، تست، بیلد فرانت‌اند و Rust و اسکن سکرت.
  - ورک‌فلوی بیلد ویندوز در GitHub Actions و آرتیفکت `botforge-studio.exe`.
  - قوانین کامیت و نسخه‌بندی معنایی در `CONTRIBUTING.md`، به‌روزرسانی قالب‌های Issue/PR، `DECISIONS.md`، `README.md` و `README.fa.md`.

- سند چشم‌انداز، معماری و مراحل ۰۰ تا ۱۵ اضافه شد.

- نسخه دوم برنامه: اسناد تلگرام پیشرفته، کارایی و CI، هم‌خلبان هوش مصنوعی، استقرار، افزونه، زبان و فونت، داده و مقیاس و ریسک‌ها؛ مراحل ۱۶ تا ۱۹؛ README انگلیسی‌اول و README.fa.md.

- نسخه سوم برنامه: سفرهای کاربر و حالت‌های لبه‌ای، سیستم زیبایی رابط، راهنمای کامل یادگیری، ۱۰ اسکیل اختصاصی ایجنت در .opencode/skills و قوانین ابزار ایجنت.

- پنج اسکیل تکمیلی ایجنت اضافه شد: نگهبان معماری، مهندس تست، نگهبان مهاجرت داده، چک‌کننده دسترسی‌پذیری و رشد جامعه؛ مجموع اسکیل‌ها ۱۵ تا شد.
