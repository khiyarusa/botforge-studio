# حاکمیت اوپن‌سورس و مشارکت جامعه

مرحله ۱۵ جامعه، ترجمه، قالب‌ها و چارچوب حاکمیت را شفاف کرد تا پروژه بدون اتکا به یک صاحب‌حساب ادامه پیدا کند. اصل راهنما: **مشارکت امن بدون سکرت، انتشار قالب امن، تصمیم‌های عمومی.**

## نقش‌ها و چرخش نگه‌دارنده‌ها

- **مشارکت‌کننده:** هر کسی می‌تواند Issue باز کند، ترجمه/مستند/قالب بفرستد یا PR ارسال کند؛ برای هیچ‌کدام دسترسی به توکن، `.env` یا حساب صاحب پروژه لازم نیست.
- **نگه‌دارنده:** چند مشارکت‌کننده منظم با دسترسی merge/triage؛ وظایف چرخشی: پاسخ به Issueهای `good first issue`، بازبینی امنیتی قالب/افزونه، به‌روزرسانی CHANGELOG/DECISIONS و پیگیری CI.
- **فقدان صاحب‌یگانه:** همه چیز در مخزن است (کد، CI، اسکریپت‌ها، قالب‌ها، مستندات، چک‌لیست انتشار). ورک‌فلوی `release.yml` از `GITHUB_TOKEN` مخزن استفاده می‌کند؛ فورک یا انتقال نگهداری هیچ زیرساخت خصوصی نمی‌خواهد.

## مسیرهای مشارکت

1. **شروع خوب (`good first issue`):** برچسب‌های `good first issue` و `help wanted` برای کارهای کوچک مستند/UI/متن. قالب `.github/ISSUE_TEMPLATE/good-first-issue.md` راهنما دارد.
2. **گزارش باگ:** دکمه **Advanced → Report a bug** گزارش امن با حذف خودکار سکرت می‌سازد؛ هیچ محتوای پروژه/چت وارد نمی‌شود.
3. **اشتراک قالب:** از **Community gallery → Share your template**؛ فایل اشتراک فقط متادیتا + IR هسته معتبر دارد و اسکنر قبل از انتشار اجرا می‌شود.
4. **اشتراک بلوک/افزونه:** افزونه JSON با `botforge.plugin.v1` فقط ماکرو بلوکی اعلامی است؛ راهنما در `docs/15-plugin-system.md` و مدیر نصب در **Advanced → Packs & plugins**.
5. **ترجمه:** فایل‌های `en.json`/`fa.json` و برچسب‌های `fa` در مانیفست افزونه؛ تست تقارن کلیدها و placeholderها در CI.
6. **نمایشگاه و چالش:** جزئیات در `docs/28-community-showcase.md`؛ هر ماه یک چالش و نمایش پروژه‌های ساخته‌شده با BotForge.

## بازبینی امنیتی قالب و افزونه (قبل از انتشار)

`apps/studio/src/community/model.ts` در زمان اشتراک/واردکردن این موارد را بررسی می‌کند و پیام ساده دوزبانه می‌دهد:

- فرمت/فیلدهای ضروری/طول مجاز/شناسه و نسخه؛ فیلد ناشناخته ممنوع.
- اعتبار IR با `validateIr` + `migrateIrObject`؛ بلوک ناشناخته یا ورودی ناقص رد می‌شود.
- الگوهای سکرت (`ghp_`, `github_pat_`, `sk-`, `AKIA`, کلید خصوصی، Bearer، `token=...`, `password=...`, `api_key=...`) با کد `secret`.
- محتوای اسکریپتی/HTML (`<script>`, `iframe`, `javascript:`, `on...=`, `eval(`, `document.cookie`, `data:text/html`) با کد `unsafe-script`.
- آدرس‌های حساس (`https://user:pass@...`, `file://`) با کد `unsafe-url`.
- بلوک‌های خطرناک (`ban_user`, `broadcast_message`, `set_role`, `db_clear`) با کد `dangerous-block`.
- حجم فایل (حداکثر ۴۰۰KB) و تعداد بلوک (حداکثر ۵۰۰) برای جلوگیری از سوءاستفاده.
- افزونه‌ها با `validatePluginManifest` (فرمت، شناسه `plugin_`، فقط statement، body فقط هسته غیرخطرناک/غیرbranching، ارجاع‌های معتبر، helperهای ثابت، دسترسی فقط `network` یا خالی) و اسکن متن.

در بارگذاری از `localStorage` همه موارد دوباره اعتبارسنجی می‌شوند؛ ورودی خراب نادیده گرفته می‌شود و هیچ کدی از فایل/قالب اجرا نمی‌شود. تست‌های `community/model.test.ts` و `community/CommunityView.test.tsx` این مسیرها را در CI تضمین می‌کنند.

## حاکمیت تصمیم و انتشار

- نقشه راه عمومی: `docs/10-roadmap.md`؛ تصمیم‌ها و گزینه‌های ردشده: `DECISIONS.md`.
- تغییرات بزرگ ابتدا در Issue/PR بحث می‌شوند؛ اگر اجماع روشن نبود، یک نگه‌دارنده گزینه‌ها، هزینه‌ها و پیش‌فرض برگشت‌پذیر را می‌نویسد و برای بازخورد صبر می‌کند.
- چک‌لیست انتشار: `docs/24-release-checklist.md`؛ هیچ رگرسیونی بدون تست برگشتی بسته نمی‌شود.
- گزارش‌های امنیتی خصوصی از طریق GitHub Security Advisories یا پیام خصوصی به نگه‌دارنده‌ها پیگیری می‌شوند؛ در Issue عمومی سکرت نگذارید.

## English summary

The project is MIT OR Apache-2.0 open source. Contributors never need owner secrets: templates are shared from the gallery through a local security scanner (format, IR validity, secrets, scripts, private URLs, dangerous blocks, size), plugins are declarative macros validated in `@botforge/blocks`, and releases use repository-scoped CI tokens. Maintainer roles rotate; roadmap and decisions are public in docs/10-roadmap.md and DECISIONS.md; translations, docs, good-first issues and monthly challenges keep the community able to continue without a single owner.

## Stage 28 — scanned, signed and moderated sharing
- Every shared template/plugin is scanned for secrets, scripts, unsafe URLs, dangerous blocks, malware commands and obfuscated payloads; scanner version/verdict/findings are stored with local items (`CommunityScanReport`). Optional ECDSA P-256 signatures are verified against trusted keys (`botforge-sample`, `botforge-community`).
- Unsigned packages cannot be imported, published, installed or used silently: a trust dialog shows scan result, signature status, derived permissions (`templatePermissions`) and requires an explicit checkbox. Lineage and license are included in shared metadata.
- Reviews/ratings have anti-spam limits (24h cooldown, duplicate/unsafe rejection, 20 reviews/item, 3 ratings/minute); reports feed a local moderation queue with Dismiss/Hide/Block. See `docs/moderation-runbook.md`.

