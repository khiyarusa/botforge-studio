# موتور خروجی

کاربر انتخاب می‌کند: زبان Python/TypeScript/Rust، تک‌فایلی یا چندفایلی، نام پروژه، دیتابیس هیچ‌کدام/SQLite/PostgreSQL، پولینگ یا وب‌هوک، Docker روشن/خاموش، زبان README و کامنت‌ها و پوشه مقصد. قبل از ساخت، درخت فایل‌ها پیش‌نمایش داده می‌شود.

خروجی باید بدون دست‌کاری اجرا شود، تست خودش را داشته باشد، سکرت نداشته باشد و کدش آن‌قدر تمیز باشد که برنامه‌نویس انسانی ادامه‌اش دهد.


بلوک‌های پک تلگرام مرحله ۰۷ در هر سه تولیدکننده یک قرارداد ترابری مشترک دارند (`send_message`, `send_media`, `send_keyboard`, `edit_message`, `delete_message`, `pin_message`, `send_to_channel`, `warn_user`, `mute_user`, `ban_user`, `set_role`). آداپتورها این عملیات را به API واقعی aiogram/grammY/teloxide نگاشت می‌کنند و تست‌ها/شبیه‌ساز از ترابری فرضی استفاده می‌کنند. رویداد `event_schedule` فقط وقتی `BOTFORGE_ADMIN_CHAT_ID` عددی در `.env` باشد در پس‌زمینه اجرا می‌شود و رویدادهای رسانه‌ای با triggerهای `[photo]`, `[file]`, `[join]`, `[reaction] <emoji>`, `[poll]`, `[schedule:<every>]` به Logic می‌رسند. بلوک‌های خطرناک در کاتالوگ علامت‌گذاری شده‌اند و UI قبل از نگه‌داشتنشان تأیید می‌گیرد.

## Stage 25 — lockfiles, SBOM and runtime hardening in every export
- Every export includes minimal pinned dependencies plus lockfiles: Python `requirements.lock` (18-package aiogram closure), TypeScript `package-lock.json` v3, and a feature-matched Rust `Cargo.lock` that passes `--locked`. A CycloneDX 1.5 `sbom.cdx.json` lists purls for each ecosystem.
- Generated adapters share transport selection (`BOTFORGE_TRANSPORT`), webhook→polling failover (`transport.failover`), graceful SIGINT/SIGTERM shutdown (`bot.shutdown`) and a bounded 24h duplicate-update cache (`update.duplicate`); Redis queues honor `BOTFORGE_QUEUE_MAX` via `queue.backpressure` and fall back to direct handling.
- See `docs/33-runtime-hardening.md` and `fixtures/ir/conformance-suite.json` for the 240-program parity suite.

## Stage 26 — seeds, MySQL and bot restore
- Database exports include `seeds/seed.sql` (dialect-aware INSERTs from sample rows) alongside migrations; MySQL dialect is supported next to SQLite/PostgreSQL.
- Generated bots expose `restoreBackupJson` / `restore_backup_json` and token-protected `POST /admin/api/restore`; `/admin/api/stats` includes privacy-safe `analytics` summary; `/admin` renders analytics cards and restore controls.

## Stage 31 — AI/memory codegen and cost cap
- New blocks `ai_rag_answer`, `ai_moderate`, `ai_intent`, `memory_save`, `memory_recall` generate in Python/TypeScript/Rust with local fallbacks and per-user table storage `memory:<user_id>:<key>`. Generated AI helpers enforce `BOTFORGE_AI_MAX_CALLS` (default 40) and return fallback + plain error when the cap is reached; `.env` remains the only credential source.

