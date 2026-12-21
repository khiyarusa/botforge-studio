# BotForge Plugin SDK v2

**English** · [Persian summary below](#خلاصه-فارسی)

SDK v2 keeps the v1 guarantee: **plugins never execute arbitrary code**. Every custom block is a declarative macro that expands into safe core blocks before validation, simulation, CLI commands and all three exports (Python, TypeScript, Rust). SDK v2 adds value-returning blocks, safe theme palettes, tutorial packs, explicit network permission enforcement, signed packages and a documented deprecation policy.

## Install the third-party-style sample (built only from this document)

1. Start the studio (`pnpm dev` or `pnpm tauri dev`) and open **Advanced → Packs & plugins**.
2. Click **Load SDK v2 example** (file: `fixtures/packs/example-plugin-v2.json`), then **Install**.
3. Confirm the permission prompt. It shows `network` and **“Signed package verified by trusted publisher key botforge-sample”**; click **Allow and install**.
4. Close the pack manager. In **Advanced → Look and feel → Plugin theme**, pick **Sunset clay**; the app palette changes immediately and is saved in settings.
5. Open **Learn**: the **Community tutorial packs** section shows **Party API greeter** with both localized steps; **Open pack template** creates the bundled Welcome project.
6. Open a blank project and search the canvas for **Shout text** (value block, `text` socket) or **API ping** (statement block, uses `network`). A block like `shout` + `Text: Hello SDK` expands to `text_join("Hello SDK", "!")`; `API ping` expands to core `http_get`. Validation, the simulator and all three exports work unchanged.

The sample is signed with an ECDSA P-256 key whose **public** JWK is embedded in `DEFAULT_TRUSTED_PLUGIN_KEYS` (`packages/blocks/src/plugins.ts`); the private key is not part of the repository. Editing any signed field makes installation fail with “The package signature is invalid or the file changed after signing.”

## Manifest at a glance (`botforge.plugin.v2`)

```json
{
  "format": "botforge.plugin.v2",
  "id": "com.example.my-plugin",
  "name": "My plugin",
  "version": "2.0.0",
  "author": "Your name",
  "description": "What the plugin adds in one or two sentences.",
  "permissions": ["network"],
  "blocks": [
    {
      "type": "plugin_my_value",
      "category": "text-numbers",
      "name": { "en": "Shout text", "fa": "متن با علامت تعجب" },
      "description": { "en": "Adds ! to a text value." },
      "sentence": { "en": "shout %1" },
      "parts": [{ "kind": "input-value", "name": "text", "socket": "text" }],
      "output": "text",
      "body": [
        { "id": "join", "type": "text_join", "inputs": { "a": "$text", "b": "#bang" } }
      ],
      "helpers": [{ "id": "bang", "type": "text_literal", "fields": { "value": "!" } }]
    }
  ],
  "themes": [],
  "tutorials": [],
  "signature": { "algorithm": "ECDSA-P256-SHA256", "keyId": "my-publisher", "value": "<base64>" }
}
```

### Blocks

- **Statement macros (v1 + v2):** `previousStatement: true`, `nextStatement: true`, no `output`. `body` contains 1–20 non-event, non-dangerous, non-branching **core action blocks**; references use `$inputName`, `$fieldName`, `#helperId` and `$next`. The last body block connects to whatever sits below the macro instance.
- **Value macros (v2 only):** declare `output` as one of `text | number | boolean | user | message | list | table`; the single `body` entry must be a core expression block with the same output socket. Helpers are literal blocks (`text_literal`, `number_literal`, `boolean_literal`). Value macros plug into ordinary round sockets and expand into core expression subgraphs, so all three generators stay unchanged.
- **Limits & safety:** up to 20 blocks, 12 parts, 10 helpers, 20 body entries; all ids/types/categories/sockets/references are validated; `validatePluginManifest` never throws on hostile JSON.
- **Network permission:** any v2 block body using a block from `internet-api`, `ai` or `discord` requires `"network"` in `permissions`. The UI always shows a consent prompt for non-empty permissions (and for every v2 install) before calling the installer.

### Themes

`themes` (v2, max 5) contains `{ id, mode: "light"|"dark", name: {en,fa?}, palette }`. Every palette key (`background, surface, surfaceSoft, text, muted, primary, primaryStrong, onPrimary, accent, onAccent, border, focus`) must be `#RRGGBB`; contrast checks enforce WCAG AA ≥ 4.5 for text/background, text/surface, muted/background, onPrimary/primary and onAccent/accent. Installed themes appear in **Advanced → Look and feel → Plugin theme**; selecting one applies CSS variables immediately and persists `pluginTheme` in settings. Removing the plugin resets the selection.

### Tutorial packs

`tutorials` (v2, max 3 packs, 1–8 steps each) contains localized title/summary and optional `templateId`; each step has localized title/body and optional tip. Packs are shown under **Learn → Community tutorial packs** with every step visible in the active locale; **Open pack template** creates a project from the template (if it is a known template id) or a blank project.

### Signed packages

`signature` is optional: `{ algorithm: "ECDSA-P256-SHA256", keyId, value }` where `value` is the base64 WebCrypto ECDSA signature over `canonicalPluginPayload(manifest)` — stable-key JSON of the validated manifest **without** the `signature` field. The installer verifies it before prompting; invalid signatures are rejected, unknown keys show a warning and still require confirmation. Trusted public keys live in `DEFAULT_TRUSTED_PLUGIN_KEYS`.

### Versioning & deprecation policy

- `botforge.plugin.v1` remains accepted; `pluginDeprecationNotice()` returns a plain warning shown in the pack manager. v1 features are frozen (statement macros only, no themes/tutorials/signatures).
- `botforge.plugin.v2` is the recommended format (`PLUGIN_SDK_API_VERSION = "2.0"`). New fields and block output types are additive within v2.
- Removing v1 support requires a future major release (3.0) and at least 12 months of deprecation notice in `CHANGELOG.md`; unknown formats are rejected cleanly.
- A plugin is upgraded by changing `format` to `botforge.plugin.v2`, keeping v1 block ids and bodies valid (v1 statement blocks stay valid in v2), and optionally adding themes/tutorials/value blocks/signature.

## Verification map

- `apps/studio/src/packs/sdk-v2.test.ts`: sample validation/signature/tamper/unknown/unsigned, v1 deprecation, network permission enforcement, theme contrast rejection, value socket mismatch, value+statement macro expansion, simulator parity, registry storage.
- `apps/studio/src/packs/sdk-v2-ui.test.tsx`: permission prompt/cancel/confirm, signed verification display, theme select applies CSS variables, tutorial pack in Learn opens template, Persian prompt, tampered signature rejection.
- `crates/core` test `sdk_v2_sample_plugin_expansion_validates_and_exports_in_all_languages`: expanded sample fixture validates and exports Python, TypeScript and Rust with expected text/URL.
- `fixtures/packs/example-plugin-v2.json` is the complete SDK-only sample; `packages/blocks/src/plugins.ts` is the validator/verifier implementation.

---

## خلاصه فارسی

- **SDK نسخه ۲** همان تضمین نسخه ۱ را دارد: افزونه هیچ کدی اجرا نمی‌کند و بلوک‌های سفارشی فقط ماکرو اعلامی هستند که قبل از اعتبارسنجی/شبیه‌ساز/خروجی به بلوک‌های هسته باز می‌شوند. تازه‌ها: بلوک‌های مقدار (`output`) با یک عبارت هسته، پوسته‌های امن با بررسی کنتراست WCAG AA، بسته‌های آموزشی EN/FA، اجبار دسترسی `network` برای بلوک‌های شبکه‌ای، امضای ECDSA P-256 و سیاست منسوخ‌شدن.
- نمونه کامل `fixtures/packs/example-plugin-v2.json` با کلید عمومی `botforge-sample` در `DEFAULT_TRUSTED_PLUGIN_KEYS` امضا شده و فقط با همین سند قابل نصب/آزمایش است: از **حرفه‌ای ← پک‌ها و افزونه‌ها ← بارگذاری نمونه SDK نسخه ۲** نصب کن، دسترسی شبکه را تأیید کن، در **حرفه‌ای ← ظاهر ← پوسته افزونه** «کلی غروب» را انتخاب کن و در **یاد بگیر ← بسته‌های آموزشی جامعه** بسته «سلام‌کننده API مهمانی» را باز کن. بلوک‌های «متن با علامت تعجب» (مقداری) و «پینگ API» (دستوری) به بلوک‌های هسته باز می‌شوند و در هر سه خروجی کار می‌کنند.
- **امنیت:** هر تغییر در فایل امضاشده در نصب رد می‌شود؛ کلید ناشناس هشدار و تأیید می‌خواهد؛ امضا روی JSON پایدار بدون فیلد `signature` محاسبه می‌شود. نسخه `botforge.plugin.v1` هنوز پذیرفته می‌شود ولی هشدار منسوخ‌شدن نشان می‌دهد و حذف آن فقط در نسخه ۳٫۰ با اطلاع ۱۲ ماهه ممکن است.
