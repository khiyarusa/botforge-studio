# کاتالوگ بلوک‌ها

دسته‌ها: رویدادها، پیام‌ها، منطق، متن و عدد، متغیر و لیست، کاربر، گروه و مدیریت، داده و دیتابیس، بازی و اقتصاد، فروشگاه و پرداخت، دیسکورد، اتوماسیون و API، بازی دوبعدی، API و اینترنت، هوش مصنوعی.

هر بلوک نام ساده فارسی/انگلیسی، توضیح، سوکت یا فیلد، مثال واقعی و وضعیت پشتیبانی یکسان در هر سه خروجی Python، TypeScript و Rust دارد. هر ۱۰۴ بلوک در هر سه زبان پشتیبانی می‌شوند و جدول سازگاری داخل اپ همیشه شفاف است.

## بلوک‌های خطرناک

بلوک‌های `ban_user`، `broadcast_message`، `set_role` و `db_clear` با برچسب dangerous مشخص شده‌اند و قبل از ماندن در بوم تأیید صریح می‌خواهند. در طراح دیتابیس هم حذف جدول/ستون اول هشدار ساده نشان می‌دهد.

## داده، بازی، اقتصاد و فروشگاه

- **دیتابیس:** طراح بصری جدول/ستون/کلید/رابطه یک‌به‌چند و چندبه‌چند، داده نمونه، پشتیبان‌گیری و مایگریشن افزایشی امن برای SQLite و PostgreSQL می‌سازد؛ بلوک‌های `db_*` روی جدول `data_items` کار می‌کنند.
- **بازی و اقتصاد:** `game_coins`, `game_xp`, `game_level` (هر ۱۰۰ تجربه یک سطح), `game_lives`, `game_set_lives`, `game_add_xp`, `game_daily_reward` (روزی یک‌بار با claim اتمی) و `game_reward_once` (هر نام جایزه فقط یک‌بار برای هر بازیکن) در تراکنش `BEGIN IMMEDIATE` اجرا می‌شوند؛ دوباره‌زدن دکمه یا تکرار درخواست سکه را دوبار اضافه نمی‌کند.
- **فروشگاه:** `shop_buy` به‌صورت اتمی سکه کم، آیتم را به کوله اضافه و سفارش با وضعیت `paid` ثبت می‌کند؛ اگر موجودی کافی نباشد هیچ تغییری رخ نمی‌دهد (نه سکه منفی، نه آیتم اضافه، نه سفارش). `shop_purchase_ok`, `shop_receipt`, `shop_payment_status`, `shop_set_payment_status`, `shop_sales_report`, `shop_inventory_count/add/remove` بقیه چرخه فروشگاه را پوشش می‌دهند.
- **لیدربورد:** `db_set`/نمره و `db_sort`/نمره و `db_rank` رتبه را بدون SQL می‌سازند؛ شبیه‌ساز سکه/تجربه/جان/کوله/سفارش و داده ذخیره‌شده را زنده نشان می‌دهد.
- **قالب‌ها:** `score-game` (امتیاز و مایگریشن), `quiz-game` (مسابقه، جایزه روزانه، جان، تجربه، رتبه) و `shop-store` (سکه روزانه، خرید امن، کوله، رسید، وضعیت پرداخت و گزارش فروش).

## API، هوش مصنوعی و اتوماسیون

- **API ساده و پیشرفته:** `http_get` و `http_post` آدرس، ورودی و خروجی را ساده نگه می‌دارند؛ `http_request_advanced` متد، هدرهای اضافه و نام متغیر کلید در `.env` را پشتیبانی می‌کند. کلید واقعی هرگز داخل بلوک یا پروژه نوشته نمی‌شود؛ اعتبارسنج جلوی هدر شبیه `Authorization` و نام غیرمتغیر محیطی را می‌گیرد. خروجی آخرین تماس با `api_response`, `api_ok`, `api_status` و `api_error` خوانده می‌شود.
- **هوش مصنوعی سازگار با OpenAI:** `ai_chat`, `ai_summarize`, `ai_translate` و `ai_classify` با `BOTFORGE_AI_API_KEY` و اختیاری `BOTFORGE_AI_BASE_URL` کار می‌کنند. اگر کلید نباشد یا سرویس قطع باشد ربات نمی‌خوابد؛ خلاصه/ترجمه متن اصلی و دسته‌بندی اولین برچسب را برمی‌گرداند و `api_error` توضیح ساده می‌دهد.
- **RSS، وب‌هوک، زمان‌بندی و ایمیل:** `rss_fetch`/ `rss_latest` جدیدترین عنوان خوراک را می‌خوانند، `http_post`/ `http_request_advanced` وب‌هوک خروجی را می‌فرستند، `event_schedule` زمان‌بندی موجود را نگه می‌دارد و `send_email` با `BOTFORGE_EMAIL_API_KEY`, `BOTFORGE_EMAIL_FROM` و `BOTFORGE_EMAIL_API_URL` ایمیل می‌فرستد.
- **مقاومت و محدودیت:** همه تماس‌های بیرونی مهلت ۱۰ ثانیه، یک تلاش دوباره برای خطای شبکه/۴۲۹/۵xx، فاصله حداقلی قابل‌تنظیم با `BOTFORGE_EXTERNAL_MIN_INTERVAL` و خطای ساده دارند. `BOTFORGE_OFFLINE=1` تست‌های تولیدی را بدون شبکه نگه می‌دارد. کلیدها فقط در `.env` هستند و `.env.example` فقط جای‌نگهدار دارد.
- **قالب‌ها و نمونه‌ها:** `ai-assistant` (چت، خلاصه، ترجمه، دسته‌بندی) و `api-hub` (آب‌وهوا با API، وب‌هوک خروجی، خبر RSS و ایمیل) فقط با بلوک ساخته شده‌اند.

## پک‌های توسعه (مرحله ۱۴)

- **پک دیسکورد:** `discord_webhook` و `discord_embed` پیام/امبد را با آدرس وب‌هوک در `.env` (پیش‌فرض `DISCORD_WEBHOOK_URL`) می‌فرستند؛ خطای شبکه یا نبود کلید پیام ساده می‌دهد و ربات را نمی‌خواباند.
- **پک اتوماسیون و API:** `json_get` فیلد JSON را با مسیر نقطه‌ای (`user.name` یا `items.0.title`) می‌خواند و `json_make` شیء JSON یک‌کلیدی می‌سازد.
- **پک بازی دوبعدی:** `scene_set_background`, `sprite_create`, `sprite_move`, `sprite_touching`, `sprite_position`, `scene_add_score` و `scene_score` صحنه، شخصیت، حرکت، برخورد و امتیاز را با همان زبان بلوکی و شبیه‌ساز زنده پوشش می‌دهند.
- **افزونه جامعه:** افزونه‌های JSON با فرمت `botforge.plugin.v1` فقط ماکرو بلوکی اعلامی (بدون کد اجرایی) اضافه می‌کنند؛ اعتبارسنج آن‌ها را قبل از نصب بررسی می‌کند و افزونه خراب با خطای ساده رد می‌شود. راهنمای کامل در `docs/15-plugin-system.md` و نمونه کامل در `fixtures/packs/example-plugin.json`.
- **قالب‌ها:** `discord-alerts`, `automation-demo` و `game2d-demo` فقط با بلوک ساخته شده‌اند و در هر سه زبان تست می‌شوند.

## مینی‌اپ و ویجت (مرحله ۱۷)

- **مینی‌اپ HTML5:** `send_mini_app` پیام با دکمه `web_app` می‌فرستد و فقط آدرس‌های عمومی `https://` را می‌پذیرد. `event_mini_app` فقط با پیام سرویس `web_app_data` تلگرام اجرا می‌شود، نه متن معمولی چت یا دکمه؛ `mini_app_score` امتیاز ۰ تا ۱۰۰۰۰۰ را فقط وقتی JSON با `v:1`، `game:"tap"` و `duration` معتبر باشد برمی‌گرداند و در غیر این صورت ۰ می‌دهد.
- **بازی و جدول امتیاز:** طراح مینی‌اپ در هدر ویرایشگر عنوان، توضیح، رنگ، زمان دور (۵ تا ۱۲۰ ثانیه)، امتیاز هر لمس، متن دکمه‌ها و ظرفیت جدول امتیاز (۱ تا ۲۰) را تنظیم می‌کند و پیش‌نمایش آفلاین امن دارد. خروجی هر سه زبان پوشه `miniapp/index.html` را با CSP سخت‌گیرانه، جدول امتیاز محلی و `Telegram.WebApp.sendData` می‌سازد؛ توکن ربات هرگز داخل آن نمی‌رود.
- **ویجت پیام:** دکمه وب‌اپ روی پیام (`web_app` در کیبورد شیشه‌ای) و دکمه‌های تعاملی معمولی Bot API پشتیبانی می‌شوند؛ در گروه‌ها/کانال‌ها فقط ویجت‌های مجاز Bot API استفاده شود و مینی‌اپ برای چت خصوصی HTTPS است. جزئیات امنیتی در [29-mini-apps-widgets.md](29-mini-apps-widgets.md) است.

## فهرست کامل بلوک‌ها

### رویدادها

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `event_command` | وقتی دستور / When command | وقتی دستور %1 — مثال: «وقتی دستور /start» |
| `event_message` | وقتی پیام / When message | وقتی پیامی می‌رسد — مثال: «وقتی پیامی می‌رسد» |
| `event_button` | وقتی دکمه زده شد / When button tapped | وقتی دکمه %1 — مثال: «وقتی دکمه بله» |
| `event_photo` | وقتی عکس می‌رسد / When photo arrives | وقتی عکس می‌رسد — مثال: «وقتی عکس می‌رسد» |
| `event_file` | وقتی فایل می‌رسد / When file arrives | وقتی فایل می‌رسد — مثال: «وقتی فایل می‌رسد» |
| `event_join` | وقتی کسی عضو می‌شود / When someone joins | وقتی کسی وارد گروه می‌شود — مثال: «وقتی کسی وارد گروه می‌شود» |
| `event_reaction` | وقتی واکنش می‌دهد / When reaction added | وقتی واکنش %1 — مثال: «وقتی واکنش 👍» |
| `event_poll` | وقتی به نظرسنجی جواب می‌دهند / When poll answered | وقتی به نظرسنجی جواب می‌دهند — مثال: «وقتی به نظرسنجی جواب می‌دهند» |
| `event_mini_app` | وقتی مینی‌اپ داده فرستاد / When mini app sends data | وقتی مینی‌اپ داده فرستاد — مثال: «وقتی مینی‌اپ داده فرستاد» |
| `event_schedule` | طبق زمان‌بندی / On a schedule | هر %1 — مثال: «هر ساعت» |

### پیام‌ها

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `send_buttons` | ارسال با دکمه / Send with buttons | بفرست %1 با دکمه‌های %2 و %3 — مثال: «بفرست «سلام» با دکمه‌های بله و خیر» |
| `send_message` | پیام بفرست / Send message | پیام بفرست %1 — مثال: «پیام بفرست «سلام»» |
| `send_mini_app` | بازکردن مینی‌اپ / Open mini app | بفرست %1 برای بازکردن مینی‌اپ %2 با دکمه %3 — مثال: «بفرست «بازی کن» برای بازکردن مینی‌اپ «https://example.com/miniapp/index.html» با دکمه «بازی»» |
| `reply_to_message` | پاسخ به پیام / Reply to message | پاسخ بده به %1 با %2 — مثال: «پاسخ بده به پیام دریافتی با «سلام»» |
| `received_message` | پیام دریافتی / Incoming message | پیام دریافتی — مثال: «پیام دریافتی» |
| `message_text` | متن پیام / Message text | متن %1 — مثال: «متن پیام دریافتی» |
| `send_media` | ارسال رسانه / Send media | ارسال %1 از %2 با متن %3 — مثال: «ارسال عکس از «سلام» با متن «سلام»» |
| `send_reply_keyboard` | ارسال کیبورد معمولی / Send reply keyboard | ارسال %1 با دکمه‌های معمولی %2، %3، %4 — مثال: «ارسال «سلام» با دکمه‌های معمولی بله، خیر، راهنما» |
| `edit_message` | ویرایش پیام / Edit message | ویرایش %1 به %2 — مثال: «ویرایش پیام دریافتی به «سلام»» |
| `delete_message` | حذف پیام / Delete message | حذف %1 — مثال: «حذف پیام دریافتی» |
| `pin_message` | سنجاق پیام / Pin message | سنجاق %1 — مثال: «سنجاق پیام دریافتی» |
| `send_channel_post` | پست در کانال / Post to channel | پست به کانال %1: %2 — مثال: «پست به کانال «سلام»: «سلام»» |
| `queue_post` | صف انتشار / Queue post | صف انتشار برای کانال %1: %2 — مثال: «صف انتشار برای کانال «سلام»: «سلام»» |
| `approve_post` | تأیید و انتشار / Approve and publish | تأیید و انتشار %1 — مثال: «تأیید و انتشار «سلام»» |
| `schedule_post` | زمان‌بندی پست / Schedule post | در %1 پست به کانال %2: %3 — مثال: «در 09:00 پست به کانال «سلام»: «سلام»» |
| `content_stats` | آمار محتوا / Content stats | آمار محتوا — مثال: «آمار محتوا» |

### منطق

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `logic_if` | اگر / If | اگر %1 — مثال: «اگر درست» |
| `logic_compare_number` | مقایسه عددها / Compare numbers | %1 %2 %3 — مثال: «۳ > ۳» |
| `logic_not` | نه / Not | نه %1 — مثال: «نه درست» |
| `boolean_literal` | درست یا نادرست / True or false | %1 — مثال: «درست» |
| `text_contains` | متن شامل / Text contains | %1 شامل %2 باشد — مثال: ««سلام» شامل «سلام» باشد» |
| `text_equals` | برابری متن / Text equals | %1 برابر %2 باشد — مثال: ««سلام» برابر «سلام» باشد» |

### متن و عدد

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `text_literal` | متن / Text | %1 — مثال: «سلام» |
| `number_literal` | عدد / Number | %1 — مثال: «1» |
| `text_join` | چسباندن متن / Join text | چسباندن %1 و %2 — مثال: «چسباندن «سلام» و «سلام»» |
| `math_add` | جمع عددها / Add numbers | %1 + %2 — مثال: «۳ + ۳» |
| `number_to_text` | عدد به متن / Number to text | متن %1 — مثال: «متن ۳» |

### متغیر و لیست

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `number_set` | تنظیم متغیر / Set variable | بگذار %1 برابر %2 — مثال: «بگذار امتیاز برابر ۳» |
| `number_get` | خواندن متغیر / Get variable | مقدار %1 — مثال: «مقدار امتیاز» |
| `list_create` | ساخت لیست / Make list | لیست %1 و %2 — مثال: «لیست «سلام» و «سلام»» |
| `list_length` | طول لیست / List length | طول %1 — مثال: «طول لیست» |

### کاربر، گروه و مدیریت

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `user_sender` | فرستنده پیام / Message sender | فرستنده پیام — مثال: «فرستنده پیام» |
| `user_name` | اسم کاربر / User name | اسم %1 — مثال: «اسم فرستنده» |
| `user_is_admin` | مدیر است؟ / Is admin | %1 مدیر است — مثال: «فرستنده مدیر است» |
| `subscribe_user` | ذخیره مشترک / Save subscriber | ذخیره من برای اطلاع‌رسانی — مثال: «ذخیره من برای اطلاع‌رسانی» |
| `broadcast_message` ⚠️ dangerous | پیام همگانی / Broadcast message | ارسال همگانی %1 — مثال: «ارسال همگانی «سلام»» |
| `warn_user` | اخطار به کاربر / Warn user | اخطار به %1: %2 — مثال: «اخطار به فرستنده: «سلام»» |
| `mute_user` | سکوت کاربر / Mute user | سکوت %1 برای %2 دقیقه — مثال: «سکوت فرستنده برای ۳ دقیقه» |
| `ban_user` ⚠️ dangerous | بن کاربر / Ban user | بن %1: %2 — مثال: «بن فرستنده: «سلام»» |
| `set_role` ⚠️ dangerous | تنظیم نقش عضو / Set member role | تنظیم نقش %1 برای %2 — مثال: «تنظیم نقش عضو برای فرستنده» |
| `user_id` | شناسه کاربر / User id | شناسه کاربر — مثال: «شناسه کاربر» |

### داده و دیتابیس

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `table_row` | سطر جدول / Table row | سطر %1 = %2 — مثال: «سطر «سلام» = «سلام»» |
| `table_save` | ذخیره سطر / Save row | ذخیره %1 — مثال: «ذخیره سطر جدول» |
| `db_set` | ذخیره داده / Save data | ذخیره %1 با مقدار %2 و عدد %3 — مثال: «ذخیره «سلام» با مقدار «سلام» و عدد ۳» |
| `db_update` | به‌روزرسانی داده / Update data | به‌روزرسانی %1 به مقدار %2 و عدد %3 — مثال: «به‌روزرسانی «سلام» به مقدار «سلام» و عدد ۳» |
| `db_get` | پیدا کردن مقدار / Find saved value | مقدار ذخیره‌شده %1 — مثال: «مقدار ذخیره‌شده «سلام»» |
| `db_delete` | حذف داده / Delete saved data | حذف ذخیره %1 — مثال: «حذف ذخیره «سلام»» |
| `db_clear` ⚠️ dangerous | حذف همه داده‌ها / Delete all saved data | حذف همه داده‌های ذخیره‌شده — مثال: «حذف همه داده‌های ذخیره‌شده» |
| `db_count` | شمارش داده‌ها / Count saved items | شمارش داده‌های ذخیره‌شده — مثال: «شمارش داده‌های ذخیره‌شده» |
| `db_sort` | مرتب‌سازی کلیدها / Sort saved keys | مرتب‌سازی کلیدها %1 — مثال: «مرتب‌سازی کلیدها نزولی» |
| `db_rank` | رتبه ذخیره‌شده / Saved rank | رتبه %1 — مثال: «رتبه «سلام»» |

### بازی و اقتصاد

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `game_coins` | سکه‌ها / Coins | سکه‌ها — مثال: «سکه‌ها» |
| `game_xp` | تجربه / Experience | تجربه — مثال: «تجربه» |
| `game_level` | سطح / Level | سطح — مثال: «سطح» |
| `game_lives` | جان‌ها / Lives | جان‌ها — مثال: «جان‌ها» |
| `game_set_lives` | تنظیم جان / Set lives | جان را %1 کن — مثال: «جان را ۳ کن» |
| `game_add_xp` | افزودن تجربه / Add experience | افزودن %1 تجربه — مثال: «افزودن ۳ تجربه» |
| `game_reward_once` | جایزه سکه یک‌بار / One-time coin reward | جایزه %1 یک‌بار با %2 سکه — مثال: «جایزه mission1 یک‌بار با ۳ سکه» |
| `game_daily_reward` | جایزه روزانه سکه / Daily coin reward | جایزه روزانه %1 سکه — مثال: «جایزه روزانه ۳ سکه» |
| `mini_app_score` | امتیاز مینی‌اپ / Mini app score | امتیاز مینی‌اپ — مثال: «امتیاز مینی‌اپ» |

### فروشگاه و پرداخت

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `shop_buy` | خرید آیتم / Buy item | خرید %1 با %2 سکه — مثال: «خرید apple با ۳ سکه» |
| `shop_purchase_ok` | خرید آخر موفق بود / Last purchase succeeded | خرید آخر موفق بود — مثال: «خرید آخر موفق بود» |
| `shop_inventory_count` | تعداد در کوله / Bag count | تعداد %1 در کوله — مثال: «تعداد «سلام» در کوله» |
| `shop_inventory_add` | افزودن به کوله / Add to bag | افزودن %1 با تعداد %2 به کوله — مثال: «افزودن «سلام» با تعداد ۳ به کوله» |
| `shop_inventory_remove` | استفاده از کوله / Use from bag | استفاده %1 با تعداد %2 از کوله — مثال: «استفاده «سلام» با تعداد ۳ از کوله» |
| `shop_sales_report` | گزارش فروش / Sales report | گزارش فروش — مثال: «گزارش فروش» |
| `shop_receipt` | آخرین رسید / Last receipt | آخرین رسید — مثال: «آخرین رسید» |
| `shop_payment_status` | وضعیت پرداخت / Payment status | وضعیت پرداخت — مثال: «وضعیت پرداخت» |
| `shop_set_payment_status` | تنظیم وضعیت پرداخت / Set payment status | وضعیت پرداخت را %1 کن — مثال: «وضعیت پرداخت را در انتظار کن» |

### API و اینترنت

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `http_get` | درخواست API (GET) / Call API (GET) | درخواست GET به %1 — مثال: «درخواست GET به «سلام»» |
| `http_post` | درخواست API (POST) / Call API (POST) | درخواست POST به %1 با بدنه %2 — مثال: «درخواست POST به «سلام» با بدنه «سلام»» |
| `http_request_advanced` | درخواست پیشرفته API / Advanced API request | درخواست پیشرفته %1 به %2 با بدنه %3 هدر %4 کلید از .env %5 — مثال: «درخواست پیشرفته GET به «سلام» با بدنه «سلام» هدر Accept: application/json کلید از .env none» |
| `api_response` | پاسخ API / API reply | پاسخ API — مثال: «پاسخ API» |
| `api_ok` | API موفق بود / API succeeded | API موفق بود — مثال: «API موفق بود» |
| `api_status` | وضعیت API / API status | وضعیت API — مثال: «وضعیت API» |
| `api_error` | خطای API / API error | خطای API — مثال: «خطای API» |
| `rss_fetch` | خواندن خوراک RSS / Read RSS feed | خواندن خوراک RSS %1 — مثال: «خواندن خوراک RSS «سلام»» |
| `rss_latest` | جدیدترین عنوان RSS / Latest RSS title | جدیدترین عنوان RSS — مثال: «جدیدترین عنوان RSS» |
| `send_email` | ارسال ایمیل / Send email | ارسال ایمیل به %1 با موضوع %2 و متن %3 — مثال: «ارسال ایمیل به «سلام» با موضوع «سلام» و متن «سلام»» |

### هوش مصنوعی

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `ai_chat` | پرسش از هوش مصنوعی / Ask AI | پرسش از هوش مصنوعی مدل %1: %2 — مثال: «پرسش از هوش مصنوعی مدل gpt-4o-mini: «سلام»» |
| `ai_summarize` | خلاصه با هوش مصنوعی / AI summarize | خلاصه با هوش مصنوعی مدل %1 در %2 کلمه: %3 — مثال: «خلاصه با هوش مصنوعی مدل gpt-4o-mini در 60 کلمه: «سلام»» |
| `ai_translate` | ترجمه با هوش مصنوعی / AI translate | ترجمه با هوش مصنوعی مدل %1 به %2: %3 — مثال: «ترجمه با هوش مصنوعی مدل gpt-4o-mini به English: «سلام»» |
| `ai_classify` | دسته‌بندی با هوش مصنوعی / AI classify | دسته‌بندی با هوش مصنوعی مدل %1 برچسب‌ها %2: %3 — مثال: «دسته‌بندی با هوش مصنوعی مدل gpt-4o-mini برچسب‌ها positive, negative, question: «سلام»» |

### دیسکورد

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `discord_webhook` | ارسال پیام دیسکورد / Send Discord message | با وب‌هوک دیسکورد %1 بفرست %2 — مثال: «با وب‌هوک دیسکورد DISCORD_WEBHOOK_URL بفرست «سلام»» |
| `discord_embed` | ارسال امبد دیسکورد / Send Discord embed | با وب‌هوک دیسکورد %1 بفرست امبد عنوان %2 توضیح %3 — مثال: «با وب‌هوک دیسکورد DISCORD_WEBHOOK_URL بفرست امبد عنوان «سلام» توضیح «سلام»» |

### اتوماسیون و API

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `json_get` | خواندن فیلد JSON / Read JSON field | در JSON %1 مسیر %2 را بخوان — مثال: «در JSON «سلام» مسیر «سلام» را بخوان» |
| `json_make` | ساخت شیء JSON / Make JSON object | بساز JSON کلید %1 مقدار %2 — مثال: «بساز JSON کلید «سلام» مقدار «سلام»» |

### بازی دوبعدی

| بلوک | نام فارسی / English | مثال واقعی |
|---|---|---|
| `scene_set_background` | تنظیم پس‌زمینه صحنه / Set scene background | پس‌زمینه صحنه را %1 کن — مثال: «پس‌زمینه صحنه را #fff8f2 کن» |
| `sprite_create` | ساخت شخصیت / Create sprite | بساز شخصیت %1 اندازه %2 × %3 در x %4 و y %5 — مثال: «بساز شخصیت hero اندازه 16 × 16 در x ۳ و y ۳» |
| `sprite_move` | حرکت شخصیت / Move sprite | حرکت بده شخصیت %1 را با x %2 و y %3 — مثال: «حرکت بده شخصیت hero را با x ۳ و y ۳» |
| `sprite_touching` | برخورد شخصیت‌ها / Sprites touching | شخصیت %1 به شخصیت %2 می‌خورد — مثال: «شخصیت hero به شخصیت coin می‌خورد» |
| `sprite_position` | موقعیت شخصیت / Sprite position | موقعیت %2 از شخصیت %1 — مثال: «موقعیت x از شخصیت hero» |
| `scene_add_score` | افزودن امتیاز صحنه / Add scene score | اضافه کن %1 امتیاز صحنه — مثال: «اضافه کن ۳ امتیاز صحنه» |
| `scene_score` | امتیاز صحنه / Scene score | امتیاز صحنه — مثال: «امتیاز صحنه» |

## نمونه ترکیب واقعی

- بازی مسابقه‌ای: `/quiz` با `send_buttons`، پاسخ درست با `game_reward_once` (ضد تکرار جایزه)، `game_add_xp`، `game_daily_reward` (روزی یک‌بار)، `game_lives`/`game_set_lives` و ذخیره نمره با `db_set` + `db_rank` برای لیدربورد.
- فروشگاه کامل: `/daily` سکه روزانه، `/shop` با دکمه‌ها، `shop_buy` اتمی ضد دوباره‌خرج‌کردن، `shop_purchase_ok` برای رسید یا پیام کمبود سکه، `shop_inventory_count`/`shop_inventory_remove` برای کوله، `shop_set_payment_status`/`shop_payment_status` برای وضعیت پرداخت و `shop_sales_report` برای گزارش فروش.
- دستیار هوش مصنوعی: `/ask` با `ai_chat`، `/summary` با `ai_summarize`، `/translate` با `ai_translate` و `/classify` با `ai_classify`؛ همه با `api_ok`/`api_response`/`api_error` و پاسخ امن هنگام قطع سرویس.
- مرکز سرویس‌ها: `/weather` با `http_get`، `/notify` با `http_request_advanced` و `WEBHOOK_SECRET` از `.env`، `/news` با `rss_fetch`/`rss_latest` و `/subscribe` با `send_email`.
- پک‌ها: `discord-alerts` (وب‌هوک/امبد دیسکورد)، `automation-demo` (`json_make` + `json_get`) و `game2d-demo` (`sprite_create`/`sprite_move`/`sprite_touching`/`scene_add_score`).
- مینی‌اپ بازی: `/play` با `send_mini_app` بازی را باز می‌کند و `event_mini_app` + `mini_app_score` امتیاز اعتبارسنجی‌شده را با `send_message` جواب می‌دهد؛ قالب `mini-app-game` و طراحی `miniapp/index.html` را در هر سه زبان می‌سازد.
- نمونه‌های طلایی `examples/{python,typescript,rust}/{score-game,quiz-game,shop-store,ai-assistant,api-hub,discord-alerts,automation-demo,game2d-demo,mini-app-game}` تست‌های داده، مایگریشن، اقتصاد اتمی، مقاومت سرویس بیرونی، بلوک‌های پک و اعتبارسنجی مینی‌اپ را دارند.

## مرحله ۲۴ — بلوک‌های خطا، async، تست و اعتبارسنجی داده

- **`try_catch`** — Try / catch — اجرای زنجیره تلاش و در صورت خطا اجرای زنجیره جبران. مثال: try send_message catch fallback_reply
- **`retry_backoff`** — Retry with backoff — چند بار تلاش با فاصله نمایی. مثال: retry up to 3 times, waiting 10 ms first
- **`fallback_reply`** — Fallback reply — ارسال پیام مهربان بعد از خطا. مثال: fallback reply "Try again in a moment"
- **`dead_letter`** — Dead-letter queue — ذخیره به‌روزرسانی ناموفق با دلیل. مثال: dead letter payload reason
- **`delay_ms`** — Delay — تأخیر با زمان مجازی در شبیه‌ساز. مثال: wait 100 ms
- **`rate_limit`** — Rate limit — محدودکردن تعداد اجرا در بازه زمانی. مثال: limit demo to 3 times per 60000 ms
- **`per_user_lock`** — Per-user lock — جلوگیری از اجرای هم‌زمان برای یک کاربر. مثال: lock for this user action
- **`debounce`** — Debounce — نادیده‌گرفتن تکرارهای سریع. مثال: debounce demo for 500 ms
- **`assert_condition`** — Assert condition — تست شرط و ایجاد خطای کنترل‌شده. مثال: assert condition — check
- **`regex_matches`** — Text matches regex — بررسی تطبیق متن با الگوی regex. مثال: text matches regex ^[a-z]+$
- **`text_sanitize`** — Sanitize text — پاک‌سازی متن (trim/lower/upper/digits/alnum/strip_html). مثال: sanitize " <b>Hi</b> " as strip_html
- **`text_mask`** — Mask text — مخفی‌سازی ایمیل/تلفن/کارت. مثال: mask "mina@example.com" as email
- **`schedule_job`** — زمان‌بندی کار با تأخیر در صف کارها (برای کارهای کند بدون قفل‌کردن پاسخ). مثال: after 1000 ms schedule job payload

## مرحله ۲۶ — بلوک‌های تحلیلی و داده

- **`analytics_track`** — ثبت رویداد تحلیلی با هش یک‌طرفه کاربر (بدون ذخیره شناسه خام) — مثال: track analytics event «order_paid»
- **`analytics_funnel`** — ثبت مرحله قیف با ترتیب — مثال: funnel step «start» at order 1
- **`analytics_count`** — خواندن تعداد رویداد — مثال: event count for «order_paid»
- **`analytics_dau`** — کاربران فعال امروز (تعداد هش‌های یکتا) — مثال: daily active users today
- **`analytics_error_rate`** — درصد خطا از به‌روزرسانی‌ها — مثال: error rate percent


## Stage 31 — AI intelligence and conversation memory (v3)

New AI/memory blocks: `ai_rag_answer` (retrieves matching `rag:`/`doc:` rows from bot tables and answers with AI or the best snippet fallback), `ai_moderate` (local blocked-word moderation sets `api_ok`/`api_response`), `ai_intent` (lightweight intent match for greeting/help/buy/custom labels), `memory_save` (stores `memory:<user>:<key>` in bot tables) and `memory_recall` (reads a user memory or fallback). All keys stay in `.env` (`BOTFORGE_AI_API_KEY`, `BOTFORGE_AI_BASE_URL`) and generated bots cap AI calls with `BOTFORGE_AI_MAX_CALLS` (default 40). The visual **AI memory designer** adds remember/recall blocks and lists used keys. See `docs/38-bot-intelligence.md`.

## Stage 53 — Reminder and web app data blocks (v5)

- **`schedule_reminder`** — یادآوری بفرست / Send reminder — یک یادآوری برای یک دقیقه، ساعت یا روز بعد ذخیره می‌کند. مثال: «یادآوری «سلام» در یک ساعت» / example: remind «Hello» in an hour.
- **`webapp_data_save`** — ذخیره داده وب‌اپ / Save web app data — یک کلید و متن از مینی‌اپ را در دیتابیس ربات ذخیره می‌کند. مثال: «ذخیره داده وب «score» = «10»» / example: save web data «score» = «10».
