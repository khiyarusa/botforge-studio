# Stage 57 — Alive design system, accessibility & RTL
# مرحله ۵۷ — دیزاین‌سیستم زنده، دسترسی‌پذیری و راست‌به‌چپ

## English (plain language)
- **Clay system with one source of truth:** Spacing, radius, soft clay shadows, pastel block families, light/dark/high-contrast themes and spring/motion tokens come from `@botforge/ui` tokens. Reduced motion and the full-off motion setting both remove animation.
- **RTL is first class:** New helpers (`v5/design.ts`) mirror arrows/progress/export icons in RTL, use logical margins and keep Persian/emoji text safe. Styles use `dir="rtl"` rules instead of patching pixels.
- **Accessibility in CI:** Every main screen plus the new command palette and intent wizard pass axe-core with zero serious/critical issues (30 screens). Keyboard-only paths cover the three-choice home, intent wizard, palette search and Persian RTL; buttons/inputs are at least 44px and focus rings are visible.
- **Visual QA with human review:** The refreshed 64-image screenshot pack lives in `docs/screenshots/` with hashes in `docs/review/v5/screenshots.sha256.json`. CI fails if a committed screenshot changes without a human `--approve`; the checklist is signed in `docs/review/v5/README.md`.
- **Typography and scaling:** Tabular numbers, readable Fa/En pairing, `overflow-wrap: anywhere` and flexible grids are checked at 125% and 150% widths in EN/FA with no horizontal clipping (`docs/bench/v5-scale-report.json`).

## فارسی (زبان ساده)
- **سیستم خمیری با منبع واحد:** فاصله‌ها، گردی، سایه‌های نرم، رنگ‌های پاستلی بلوک‌ها، تم روشن/تیره/کنتراست بالا و توکن‌های فنری/حرکت از `@botforge/ui` می‌آیند. کاهش حرکت و خاموش‌کردن کامل حرکت هر دو انیمیشن را حذف می‌کنند.
- **راست‌به‌چپ درجه‌یک:** کمک‌تابع‌های تازه (`v5/design.ts`) فلش‌ها/پیشرفت/خروجی را در RTL قرینه می‌کنند، حاشیه منطقی می‌گذارند و متن فارسی/ایموجی را ایمن نگه می‌دارند. استایل‌ها از قاعده‌های `dir="rtl"` استفاده می‌کنند نه وصله پیکسلی.
- **دسترسی‌پذیری در CI:** همه صفحه‌های اصلی به‌علاوه فرمان‌یاب و جادوگر هدف جدید بدون خطای serious/critical در axe-core قبول شدند (۳۰ صفحه). مسیر فقط‌کیبورد خانه سه‌انتخابی، جادوگر هدف، جست‌وجوی فرمان‌یاب و RTL فارسی را پوشش می‌دهد؛ دکمه/ورودی حداقل ۴۴px و حلقه فوکوس دیده می‌شود.
- **بررسی بصری با تأیید انسانی:** بسته تازه‌شده ۶۴ تصویر در `docs/screenshots/` با هش در `docs/review/v5/screenshots.sha256.json` است. اگر تصویر ثبت‌شده بدون `--approve` انسانی عوض شود CI قرمز می‌شود؛ چک‌لیست در `docs/review/v5/README.md` امضا شده است.
- **تایپوگرافی و بزرگ‌نمایی:** عددهای هم‌عرض، ترکیب خوانای فارسی/انگلیسی، `overflow-wrap: anywhere` و شبکه‌های انعطاف‌پذیر در عرض‌های ۱۲۵٪ و ۱۵۰٪ فارسی/انگلیسی بدون بریدگی افقی بررسی شدند (`docs/bench/v5-scale-report.json`).
