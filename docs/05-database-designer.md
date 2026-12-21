# طراح بصری دیتابیس

جدول و رابطه با کشیدن و رهاکردن ساخته می‌شود. اسم‌ها انسانی‌اند: «کاربرها»، «سفارش‌ها»، «امتیازها». نوع داده با مثال توضیح داده می‌شود. SQLite پیش‌فرض و PostgreSQL اختیاری است. اسکیما، مایگریشن و مدل تایپ‌دار برای هر سه زبان خودکار ساخته و تست می‌شود. حذف داده واقعی همیشه هشدار و پشتیبان می‌خواهد.

## پیاده‌سازی مرحله ۰۸

- **بوم ERD:** دکمه **دیتابیس** در هدر ویرایشگر دیالوگ طراح را باز می‌کند. هر جدول یک کارت با نام، ستون‌ها، نوع (`text`, `integer`, `real`, `boolean`, `datetime`)، کلید اصلی و یکتا دارد. رابطه یک‌به‌چند ستون `<parent>_id` با ارجاع به کلید والد به جدول فرزند اضافه می‌کند و رابطه چندبه‌چند جدول واسط `<first>_<second>` با کلید اصلی و دو ارجاع می‌سازد. همه نام‌ها و ارجاع‌ها با زبان ساده اعتبارسنجی می‌شوند.
- **مایگریشن افزایشی:** هر بار «اعمال تغییرات اسکیما» زده شود، تفاوت جدول‌ها به ops ساختاری (`create_table`, `add_column`, `rename_column`, `rename_table`, `drop_column`, `drop_table`) تبدیل و به‌عنوان مایگریشن جدید با نسخه بعدی ذخیره می‌شود. پروژه‌های جدید نسخه ۱ می‌گیرند و تغییر بعدی نسخه ۲ و ... . عملیات افزایشی داده قبلی را پاک نمی‌کنند؛ برای حذف جدول/ستون اول هشدار تأیید نمایش داده می‌شود.
- **SQLite و PostgreSQL:** موتور پیش‌فرض SQLite است. با انتخاب PostgreSQL همان ops با تایپ‌های `DOUBLE PRECISION`, `TIMESTAMP`, `BOOLEAN` به SQL تبدیل می‌شوند. فایل‌های `migrations/0000_data_items.sql` و `migrations/NNNN_*.sql` در هر سه خروجی تولید می‌شوند و اجراکننده داخلی آن‌ها را با جدول `schema_migrations` به‌صورت تکرارپذیر اجرا می‌کند.
- **بلوک‌های داده:** `db_set`, `db_update`, `db_get`, `db_delete`, `db_clear`, `db_count`, `db_sort`, `db_rank` روی جدول داخلی `data_items` (کلید، مقدار متنی، عدد) کار می‌کنند و در Python/TypeScript/Rust/شبیه‌ساز یکسان‌اند. `db_clear` خطرناک است و تأیید می‌گیرد.
- **داده نمونه و پشتیبان:** سطرهای نمونه کنار هر جدول در طراح ویرایش می‌شوند و در فایل پروژه می‌مانند. دکمه‌های «پشتیبان دیتابیس» و «برگرداندن پشتیبان» طراحی را در localStorage با کلید `botforge.database-backup.v1.<projectId>` نگه می‌دارند.
- **تست‌ها:** تست TS برای مدل/مایگریشن/رابطه/اعتبارسنجی/پشتیبان و UI طراح؛ تست شبیه‌ساز برای بلوک‌های داده؛ تست Rust برای SQL هر دو موتور، تولید همه قالب‌ها و اجرای واقعی تست‌های data/migration در نمونه‌های طلایی Python/TypeScript/Rust (`examples/*/score-game`) در CI.

## Stage 26 — MySQL, migration designer and seed SQL
- Added MySQL/MariaDB engine support with dialect-correct migration SQL and seed SQL for SQLite/PostgreSQL/MySQL.
- Database dialog now includes a Migration designer section: live pending diff, safe/destructive analysis, safe rollback of the latest migration (with sample-data migration on renames), seed SQL preview/copy, and rollback badges in history.
- Exports include `seeds/seed.sql` when sample rows exist; see `docs/34-data-scale-multibot.md`.

