# سیستم پک و افزونه

پک‌ها همان هسته BotForge را به دنیاهای تازه باز می‌کنند: دیسکورد، اتوماسیون/API و بازی دوبعدی. افزونه‌ها به جامعه اجازه می‌دهند بلوک سفارشی بسازند **بدون اجرای کد دلخواه**: هر بلوک افزونه یک ماکرو اعلامی است که فقط از بلوک‌های هسته ساخته می‌شود، قبل از اعتبارسنجی/خروجی/شبیه‌ساز به بلوک‌های هسته باز می‌شود و فایل پروژه همیشه IR هسته معتبر نگه می‌دارد.

## پک‌های داخلی (مرحله ۱۴)

| پک | بلوک‌ها | توضیح |
|---|---|---|
| `discord` | `discord_webhook`, `discord_embed` | ارسال پیام و امبد از طریق آدرس وب‌هوک در `.env` (`DISCORD_WEBHOOK_URL`)؛ مقاوم در برابر قطعی و خطای ساده |
| `automation` | `json_get`, `json_make` | خواندن فیلد JSON با مسیر نقطه‌ای و ساخت شیء JSON برای API/وب‌هوک |
| `game2d` | `scene_set_background`, `sprite_create`, `sprite_move`, `sprite_touching`, `sprite_position`, `scene_add_score`, `scene_score` | صحنه، شخصیت، حرکت، برخورد (AABB) و امتیاز در شبیه‌ساز و هر سه خروجی |

قالب‌های آماده: `discord-alerts`, `automation-demo`, `game2d-demo`. پک‌ها فقط اضافه می‌کنند؛ هیچ شناسه یا رفتار بلوک قدیمی تغییر نکرده و پروژه‌های قبلی بدون تغییر باز و خروجی می‌شوند.

## افزونه جامعه: ساخت بلوک سفارشی بدون کد

یک افزونه یک فایل JSON با فرمت `botforge.plugin.v1` است که در **Advanced → Packs & plugins** نصب می‌شود. مثال کامل و قابل نصب در `fixtures/packs/example-plugin.json` قرار دارد:

```json
{
  "format": "botforge.plugin.v1",
  "id": "com.example.warm-welcome",
  "name": "Warm welcome pack",
  "version": "1.0.0",
  "author": "BotForge community",
  "description": "A tiny example plugin that adds two safe statement macros built only from core blocks.",
  "permissions": [],
  "blocks": [
    {
      "type": "plugin_warm_welcome",
      "category": "messages",
      "name": { "en": "Warm welcome", "fa": "خوش‌آمد گرم" },
      "description": {
        "en": "Sends a friendly welcome message with a name using a core Send message block.",
        "fa": "یک پیام خوش‌آمد مهربان با نام را با بلوک هسته ارسال پیام می‌فرستد."
      },
      "sentence": { "en": "warm welcome %1", "fa": "خوش‌آمد گرم به %1" },
      "parts": [{ "kind": "input-value", "name": "name", "socket": "text" }],
      "previousStatement": true,
      "nextStatement": true,
      "body": [
        { "id": "send", "type": "send_message", "inputs": { "text": "$name" } }
      ],
      "helpers": []
    },
    {
      "type": "plugin_community_cheer",
      "category": "messages",
      "name": { "en": "Community cheer", "fa": "تشویق جامعه" },
      "sentence": { "en": "community cheer", "fa": "تشویق جامعه" },
      "description": { "en": "Sends a fixed cheer.", "fa": "یک تشویق ثابت می‌فرستد." },
      "parts": [],
      "previousStatement": true,
      "nextStatement": true,
      "body": [{ "id": "send", "type": "send_message", "inputs": { "text": "#cheer" } }],
      "helpers": [
        { "id": "cheer", "type": "text_literal", "fields": { "value": "BotForge community rocks!" } }
      ]
    }
  ]
}
```

### قوانین مانیفست

- **فرمت و شناسه:** `format` باید `botforge.plugin.v1` باشد؛ `id` با ۳ تا ۶۴ حرف کوچک/عدد/نقطه/خط تیره، `version` غیرخالی، `author` و `description` کوتاه.
- **دسترسی‌ها:** فقط `[]` یا `["network"]` مجاز است. ماکروها هیچ کد یا دسترسی مستقیم اجرا نمی‌کنند؛ بلوک‌های هسته (مثل HTTP) خودشان قوانین `.env` و مقاومت را رعایت می‌کنند.
- **بلوک سفارشی:** حداکثر ۲۰ بلوک؛ `type` باید با `plugin_` شروع شود و با بلوک‌های داخلی/افزونه دیگر تکراری نباشد. نوع بلوک در نسخه ۱ فقط **statement** با `previousStatement` و `nextStatement: true` است؛ `statementInputs` و بلوک‌های مقدار پشتیبانی نمی‌شوند.
- **parts:** حداکثر ۱۲ بخش `field-text`, `field-number`, `field-dropdown`, `input-value` با سوکت‌های معتبر؛ `defaults` فقط برای نام فیلدها.
- **body:** ۱ تا ۲۰ بلوک **core** از نوع action (نه event، نه dangerous، نه branching مثل `logic_if`). ارجاع ورودی‌ها به `$inputName` (ورودی بلوک سفارشی) یا `#helperId` (مقدار ثابت helper) است؛ مقدار فیلدها می‌تواند `$fieldName` باشد. اگر `next` نباشد، بلوک‌های body به‌ترتیب زنجیر و بلوک آخر به `next` خود بلوک سفارشی وصل می‌شود؛ `$next` هم به همان `next` وصل می‌کند.
- **helpers:** حداکثر ۱۰ مقدار ثابت `text_literal`, `number_literal`, `boolean_literal` برای جای‌گذاری در ورودی‌ها.
- **متن‌ها:** `name`, `description`, `sentence` باید انگلیسی (`en`) داشته باشند؛ فارسی (`fa`) اختیاری است و در صورت نبود انگلیسی نمایش داده می‌شود. `sentence` از `%1` تا `%n` برای بخش‌ها استفاده می‌کند.

### امنیت: چرا افزونه خراب هسته را نمی‌خواباند؟

1. `validatePluginManifest` هر ورودی ناشناخته (null، عدد، آرایه، JSON خراب، فرمت اشتباه، بلوک ناشناخته، سوکت نامعتبر، ارجاع شکسته، بلوک خطرناک در body و...) را داخل `try/catch` بررسی و به لیست خطاهای ساده تبدیل می‌کند؛ هیچ استثنایی بیرون نمی‌زند.
2. نصب فقط از طریق `installPluginText` انجام می‌شود؛ JSON نامعتبر یا مانیفست ردشده هیچ تغییری در `localStorage` (`botforge.plugins.v1`) نمی‌دهد و خطا در دیالوگ نمایش داده می‌شود.
3. در بارگذاری، هر ورودی ذخیره‌شده دوباره اعتبارسنجی می‌شود و ورودی خراب نادیده گرفته می‌شود؛ `loadInstalledPlugins` هرگز crash نمی‌کند.
4. موقع ساخت IR، `expandPluginMacros` فقط ماکرو را با بلوک‌های هسته جایگزین می‌کند و خطای غیرمنتظره را می‌گیرد؛ بلوک خطرناک/کد دلخواهی اصلاً قابل تعریف نیست. خروجی نهایی فقط بلوک‌های هسته دارد، پس اعتبارسنج Rust و هر سه تولیدکننده بدون تغییر کار می‌کنند.
5. IR ذخیره‌شده در فایل پروژه همیشه گسترش‌یافته (هسته) است؛ بنابراین خروجی و بررسی پروژه حتی مستقل از افزونه سالم می‌مانند.

## تست و شاهد

- `apps/studio/src/packs/packs.test.ts`: اعتبارسنجی مثال کامل، رد ۱۵ نوع افزونه خراب/خطرناک/بزرگ، ذخیره/جایگزینی/حذف و نادیده‌گرفتن `localStorage` خراب، گسترش ماکرو با rewiring والدها و IR معتبر، و مقاومت در برابر مانیفست خراب در زمان گسترش.
- `apps/studio/src/packs/packs-ui.test.tsx`: نصب مثال از دیالوگ، نمایش بلوک در جست‌وجو، ذخیره workspace و نمایش خطای ساده برای JSON خراب.
- `apps/studio/src/simulator/engine.test.ts`: شبیه‌سازی سه پک (Discord با/بدون کلید، JSON، بازی دوبعدی با حرکت/برخورد/امتیاز).
- تست‌های Rust هسته (`crates/core`) همه قالب‌های `discord-alerts`, `automation-demo`, `game2d-demo` را در هر سه زبان معتبر و قابل خروجی می‌سنجند و نمونه‌های طلایی در CI تست می‌شوند.

## SDK v2 (مرحله ۲۳)

- فرمت جدید `botforge.plugin.v2` در کنار `botforge.plugin.v1` (با هشدار منسوخ‌شدن و سیاست حذف فقط در نسخه ۳٫۰) پذیرفته می‌شود: بلوک‌های سفارشی مقداری (`output` + یک عبارت هسته) و دستوری، پوسته‌های رنگی امن با بررسی کنتراست WCAG AA، بسته‌های آموزشی EN/FA برای نمایش در صفحه یادگیری، اجبار دسترسی `network` برای بلوک‌های شبکه‌ای، و امضای ECDSA P-256 با کلیدهای عمومی مورد اعتماد.
- نصب افزونه‌های دارای دسترسی یا نسخه ۲ همیشه پنجره تأیید دسترسی و وضعیت امضا را نشان می‌دهد؛ امضای نامعتبر رد می‌شود و کلید ناشناس هشدار/تأیید می‌خواهد. نمونه کامل `fixtures/packs/example-plugin-v2.json` و سند کامل `docs/plugin-sdk-v2.md` است.
- «خروجی‌دهنده» افزونه همچنان زبان‌مستقل است: ماکروها قبل از اعتبارسنجی/شبیه‌ساز/خروجی به بلوک‌های هسته باز می‌شوند و تست Rust خروجی نمونه گسترش‌یافته را در Python/TypeScript/Rust بررسی می‌کند؛ هیچ کد دلخواهی اجرا نمی‌شود.

## Stage 28 — plugin install trust gate
- `verifyPluginInstallPolicy` scans plugin JSON, validates the manifest and verifies the ECDSA P-256 signature; invalid signatures, unsupported checks and malware always block install. Unsigned/unknown-key plugins return `needsTrust` and the permission dialog requires the explicit trust checkbox before confirm is enabled.
- PackManagerDialog now shows permission disclosure and signature status for every plugin; shared community plugins use the same trust dialog; tests cover unsigned v1, signed v2, tampered signature and malware.

