# استقرار و مشاهده‌پذیری

مرحله ۱۸ انتشار یک‌کلیکی (محلی، Docker، VPS و PaaS)، جادوگر توکن/وب‌هوک با بررسی زنده، پنل مدیریت وب، آمار، پیام همگانی بخش‌بندی‌شده، پشتیبان و لاگ/متریک/گزارش خطای ساخت‌یافته را اضافه کرد. همه چیز بدون ذخیره سکرت در پروژه یا خروجی کار می‌کند.

## جادوگر استقرار در استودیو

- دکمه **Deploy / استقرار** در هدر ویرایشگر دیالوگ `DeployDialog` را باز می‌کند. کاربر هدف (`local`, `docker`, `vps`, `paas`)، زبان (`python`, `typescript`, `rust`)، روش اتصال (`polling`, `webhook`)، دامنه HTTPS، پورت ربات/وب‌هوک و پورت ادمین/سلامت را انتخاب می‌کند؛ برای PaaS یکی از `render`, `railway`, `fly` انتخاب می‌شود. اعتبارسنجی سمت TS (`deploy/api.ts`) پورت‌ها، تفاوت پورت‌ها و دامنه HTTPS عمومی بدون نام کاربری را بررسی می‌کند.
- **بسته استقرار:** فرمان Tauri `generate_deploy_bundle` در `crates/core` از تولیدکننده زبان مربوطه استفاده می‌کند و فایل‌های `crates/export-common/src/deploy.rs` را اضافه می‌کند:
  - همیشه: `DEPLOY.md` (راهنمای انگلیسی/فارسی گام‌به‌گام)، `deploy/env.production.example` (فقط جای‌نگهدار؛ هیچ سکرت واقعی)، `deploy/manifest.json` (مسیرهای `/health`, `/metrics`, `/admin`, `/admin/api/stats`, `/admin/api/broadcast`, `/admin/api/backup` و تنظیمات هدف) و `deploy/backup.sh` (با `BOTFORGE_ADMIN_URL` و `BOTFORGE_ADMIN_TOKEN` از محیط، بدون ذخیره سکرت).
  - `local`: `deploy/local/start.sh` و `start.bat` که وجود `.env` را بررسی و ربات را اجرا می‌کنند.
  - `docker`: `Dockerfile` چندمرحله‌ای/امن با کاربر غیرroot، `EXPOSE`, `HEALTHCHECK` روی `/health`, `VOLUME /data` هنگام وجود دیتابیس، `.dockerignore` که `.env` را رد می‌کند و `docker-compose.yml` با `env_file`، پورت‌ها و healthcheck.
  - `vps`: `deploy/vps/botforge.service` (systemd با `Restart=always`, `NoNewPrivileges`, `PrivateTmp`, `EnvironmentFile`)، `deploy/vps/install.sh` و `Caddyfile.example` برای HTTPS خودکار.
  - `paas`: `render.yaml`، `railway.json` یا `fly.toml` همراه `Dockerfile` و `.dockerignore`؛ بررسی سلامت روی `/health` و متغیرهای سکرت با `sync: false` یا Secrets میزبان.
- استودیو بسته را در پوشه خالی/جدید می‌نویسد (`write_export_files`) و در صورت نبود Tauri پیام ساده «فقط دسکتاپ» نشان می‌دهد. کاربر می‌تواند فایل‌ها را قبل از انتشار در دیالوگ پیش‌نمایش ببیند.

## جادوگر توکن و وب‌هوک با بررسی زنده

- `apps/studio/src/deploy/telegram.ts` توکن BotFather را فقط در حافظه نگه می‌دارد (فیلد password، هرگز در پروژه، `localStorage`، فایل `.env` خروجی، لاگ یا تست نوشته نمی‌شود؛ تست UI حضور توکن در `localStorage` را بررسی می‌کند).
- «Check token live» با `getMe` تلگرام (با timeout و خطاهای ساده `token-shape/network/http/telegram`) توکن را بررسی و نام کاربری/نام ربات را نشان می‌دهد. «Check webhook live» با `getWebhookInfo` آدرس فعلی، تعداد به‌روزرسانی‌های در انتظار و تطابق با `https://domain/telegram` را نشان می‌دهد. «Register webhook» به‌صورت اختیاری `setWebhook` را با همان URL و رمز اختیاری (فقط در حافظه) صدا می‌زند. هیچ‌کدام توکن یا رمز را در خروجی/خطا برنمی‌گردانند.
- «Check health live» آدرس `${domain}/health` را (فقط HTTPS عمومی یا http روی localhost/127.0.0.1) بررسی می‌کند و `ok` بودن، نام سرویس و uptime را نشان می‌دهد. کل جادوگر آفلاین هم کار می‌کند؛ بررسی‌های زنده اختیاری‌اند.

## مشاهده‌پذیری در ربات‌های تولیدشده

- **لاگ ساخت‌یافته:** هر سه زبان لاگ JSON با فیلدهای `ts`, `level`, `event` و جزئیات امن تولید می‌کنند (`logStructured` در TS، `_log_structured` در Python، `log_structured` در Rust) برای شروع ربات، شنود وب‌هوک/ادمین، خطاهای هندلر، پیام همگانی و بکاپ. متن پیام‌های کاربر و توکن‌ها لاگ نمی‌شوند.
- **گزارش خطا:** هر سه زبان `recordError`/`record_error`/`record_error` دارند که شمارنده خطا را زیاد و حداکثر ۱۰ خطای آخر را با حذف الگوهای شبیه توکن (`[redacted]`) و برش ۲۴۰ کاراکتری نگه می‌دارد؛ خطاهای هندلرهای پیام/دکمه/واکنش/نظرسنجی/زمان‌بندی به آن وصل شده‌اند و در آمار/بکاپ پنل ادمین دیده می‌شوند.
- **متریک Prometheus:** مسیر `/metrics` (با توکن ادمین) شمارنده‌های `botforge_updates_total`, `botforge_errors_total`, `botforge_known_users`, `botforge_subscribers`, `botforge_orders_total` و `botforge_uptime_seconds` را برمی‌گرداند. شمارنده‌ها در `Logic` نگه داشته می‌شوند و نیاز به سرویس بیرونی/کتابخانه اضافه ندارند.
- **سلامت:** `/health` بدون احراز هویت `{"ok":true,"service":"botforge-bot","uptimeSeconds":N}` برمی‌گرداند تا healthcheck داکر/میزبان و جادوگر استودیو کار کنند.
- **پنل ادمین وب:** `/admin` صفحه HTML خودبسنده و امن (`admin_panel_html` در `export-common/src/ops.rs`، CSP سخت‌گیرانه، بدون منبع خارجی، بدون توکن تعبیه‌شده) را سرو می‌کند. کاربر `BOTFORGE_ADMIN_TOKEN` را در حافظه وارد می‌کند و درخواست‌ها با هدر `Authorization: Bearer ...` به APIهای محافظت‌شده می‌روند:
  - `GET /admin/api/stats`: آمار `updates`, `errors`, `users`, `subscribers`, `orders`, `revenue`, `paid`, `lastErrors` و `uptimeSeconds`. اگر دیتابیس فعال باشد `Database.admin_summary/adminSummary/admin_summary` سفارش‌ها و درآمد را از جدول `orders` می‌خواند (در نبود جدول ۰ برمی‌گرداند).
  - `POST /admin/api/broadcast`: بدنه `{text, segment, offset, limit}` با `text` غیرخالی حداکثر ۴۰۹۶ کاراکتر؛ بخش‌ها: `all` (کاربران شناخته‌شده + مشترکین)، `users`، `admins`، `subscribers` و `tag:<tag>` (کلیدهای `segment:<tag>:<id>`). گیرندگان یکتا/مرتب می‌شوند، ارسال با فاصله‌گذاری ترابری انجام می‌شود و پاسخ `{ok, segment, total, sent, failed, nextOffset}` ارسال تدریجی قابل ادامه را ممکن می‌کند.
  - `GET/POST /admin/api/backup`: خروجی JSON شامل نام پروژه، متغیرها، جدول‌ها، کاربران شناخته‌شده، خطاهای اخیر و در صورت فعال بودن دیتابیس، snapshot همه جدول‌های SQLite (`backupSnapshot/backup_snapshot/backup_snapshot`).
  - دروازه امنیتی: اگر `BOTFORGE_ADMIN_TOKEN` خالی یا جای‌نگهدار باشد، این مسیرها ۴۰۳ می‌دهند (فقط `/health` و صفحه `/admin` بدون داده باز هستند). توکن هرگز در کد/بکاپ ذخیره نمی‌شود.
- **حالت اجرا:** در وب‌هوک، مسیرهای ops روی همان سرور و پورت وب‌هوک سرو می‌شوند (TS/Python در سرور HTTP موجود؛ Rust با merge کردن `ops_router` در `webhooks::axum_to_router`) تا healthcheck پلتفرم روی همان پورت کار کند. در پولینگ، اگر `BOTFORGE_ADMIN_PORT` یا `PORT` تنظیم شده باشد سرور ops روی آن پورت (میزبان `BOTFORGE_ADMIN_HOST`، پیش‌فرض `127.0.0.1`) اجرا می‌شود. `BOTFORGE_ADMIN_HOST=0.0.0.0` در قالب‌های استقرار تنظیم می‌شود.
- **خطا/امنیت:** ورودی‌ها محدود شده‌اند (بدنه JSON حداکثر ۸ کیلوبایت در TS، اعتبارسنجی طول متن/segment، پورت‌های معتبر)، دروازه توکن قبل از هر عملیات اداری بررسی می‌شود، خروجی بکاپ هیچ سکرت/توکنی ندارد و هیچ درخواست شبکه‌ای در تست‌های تولیدی انجام نمی‌شود.

## تست‌ها و CI

- Rust: تست‌های `crates/export-common/src/deploy.rs` (بسته‌های Docker/PaaS/VPS/local، healthcheck، جای‌نگهدارها و نبود سکرت) و `crates/core` (`generate_deploy_bundle` برای هر سه زبان، فایل‌های هدف، رد زبان ناشناخته)؛ تست‌های تولیدکننده‌ها وجود `ops_router`/`/health`/`/metrics`/`/admin` و متدهای `admin_*` را در هر سه زبان بررسی می‌کنند.
- تست‌های رفتاری تولیدشده در هر سه زبان در همه قالب‌ها/نمونه‌ها `admin_stats_backup_and_segments` را اجرا می‌کنند (شمارش کاربر/خطا، بخش‌های users/admins/all، بکاپ JSON، حذف توکن از خطای اخیر) و در CI هر سه زبان کامپایل/تست می‌شوند.
- استودیو TS: `deploy/api.test.ts` (اعتبارسنجی تنظیمات، پل Tauri و حالت desktop-only)، `deploy/telegram.test.ts` (توکن/وب‌هوک/سلامت با fetch ساختگی، خطاها و عدم بازگشت توکن)، `components/DeployDialog.test.tsx` (جریان کامل انتخاب PaaS/Fly/وب‌هوک، بررسی زنده توکن/وب‌هوک، ساخت/پیش‌نمایش/انتشار بسته، بررسی سلامت و نبود توکن در `localStorage`).
- بررسی عملی محلی: سرور ops تولیدشده TypeScript با `BOTFORGE_ADMIN_PORT` اجرا و `/health`, `/admin`, `/admin/api/stats`, `/metrics`, `/admin/api/backup`, `/admin/api/broadcast` و پاسخ ۴۰۳ بدون توکن آزمایش شد؛ نمونه‌های Python/Rust تست‌های رفتاری جدید را پاس کردند.
- عمداً در CI تست واقعی تلگرام/میزبان انجام نمی‌شود (نیاز به توکن/حساب/شبکه)؛ بررسی‌های زنده با fetch ساختگی تست و در اپ واقعی اختیاری‌اند.

## Stage 25 — runtime lifecycle and failover
- Generated bots read `BOTFORGE_TRANSPORT` (`polling`/`webhook`) to override the export setting; if webhook setup fails (missing/invalid base URL, port conflict, bind/`setWebhook` error) they log `transport.failover` and start polling automatically. Polling mode also honors the override.
- SIGINT/SIGTERM triggers graceful shutdown (`bot.shutdown`); webhook servers close via graceful shutdown hooks, polling stops/disposes cleanly and bot sessions are closed where supported.
- Duplicate webhook deliveries are suppressed for 24h in a bounded in-memory cache (`update.duplicate`) and, with Redis configured, via `SET NX EX 86400`. Queue backpressure: `BOTFORGE_QUEUE_MAX` caps Redis queue depth; when full the adapter logs `queue.backpressure` and handles the update directly instead of dropping it.
- Secret rotation runbook: `docs/33-runtime-hardening.md`.

## Stage 26 — admin restore and analytics cards
- `POST /admin/api/restore` restores variables/tables from a validated backup JSON using the admin Bearer token; `/admin/api/stats` includes `analytics` (DAU, events, funnel, errorRate) and `/admin` renders cards/bars plus a restore file input. Tokens remain memory-only.

