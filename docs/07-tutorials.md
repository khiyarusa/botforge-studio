# آموزش داخل اپ

مرحله ۱۱ آموزش تعاملی، مسیر یادگیری و کتابخانه بازی‌پذیر را داخل خود استودیو می‌آورد: درس کوتاه، راهنمای قدم‌به‌قدم، برجسته‌سازی بلوک، چالش، نشان پیشرفت و دکمه «توضیح بده» روی هر بلوک، هر خطا و هر تنظیم خروجی. همه چیز فارسی و انگلیسی است و هیچ درسی بن‌بست ندارد.

## مسیر یادگیری (۶ درس)

مسیر از «اولین ربات در ۱۵ دقیقه» شروع می‌شود و بعد گروه، دیتابیس، بازی، فروشگاه و انتشار را می‌پوشاند:

1. **اولین ربات در ۱۵ دقیقه** — قالب Welcome، بلوک رویداد، پیام خوش‌آمد، اجرای `/start` در شبیه‌ساز و خروجی.
2. **نگهبان گروه** — عضویت تازه، حذف لینک با احترام به مدیرها و تست حالت گروه.
3. **داده را امن به یاد بسپار** — ذخیره داده، جدول رتبه و مایگریشن امن.
4. **بازی مسابقه‌ای** — دکمه‌های سؤال، جایزه یک‌بار، سکه روزانه/جان و رتبه.
5. **فروشگاه کامل** — سکه روزانه، خرید اتمی، کوله/رسید و وضعیت پرداخت/گزارش فروش.
6. **انتشار ربات** — بررسی پروژه، پیش‌نمایش کد سه زبان و ذخیره در پوشه امن.

## تجربه تعاملی

- **درس همراه (Lesson coach):** هنگام شروع هر درس، پروژه واقعی از قالب همان درس ساخته می‌شود و یک کارت راهنما بالای بوم مراحل را نشان می‌دهد. هر مرحله عنوان، توضیح ساده، نکته و در صورت وجود بلوک کانونی را دارد. بلوک کانونی روی بوم با حاشیه درخشان برجسته می‌شود و دکمه «توضیح بده» همان‌جا توضیح کامل را باز می‌کند.
- **همیشه قدم بعدی روشن:** هر درس حداقل سه مرحله دارد؛ دکمه «قدم بعدی» تا مرحله آخر و سپس «پایان درس و گرفتن نشان» دیده می‌شود. قانون داده‌ها و تست‌ها تضمین می‌کند هیچ درسی بدون مرحله بعد یا بن‌بست نیست و درس آخر به حالت «کل مسیر را تمام کردی» می‌رسد.
- **پیشرفت ذخیره‌شدنی:** پیشرفت در `localStorage` با کلید `botforge.learning-progress.v1` نگه داشته می‌شود (درس‌های کامل‌شده، درس فعال، شماره مرحله و شناسه پروژه). با «ذخیره و بازگشت به درس‌ها» یا بستن اپ، کارت «از همان‌جا که بودی ادامه بده» در صفحه یادگیری برمی‌گردد و با یک دکمه همان پروژه و مرحله باز می‌شود. مقادیر خراب یا خارج از محدوده به‌صورت امن اصلاح می‌شوند.
- **نشان و جشن:** هر درس یک نشان دارد؛ پس از پایان، درس با تیک و برچسب «کامل شده» و «نشان گرفته شد» نمایش داده می‌شود و درس بعدی با حاشیه رنگی به‌عنوان «قدم بعدی» برجسته است. انیمیشن‌ها با تنظیم کاهش حرکت خاموش می‌شوند.
- **کتابخانه قالب و مثال:** قالب‌های مرحله‌های قبل و سه مثال واقعی `echo` (اکو)، `reminder` (یادآور روزانه) و `mini-shop` (فروشگاه کوچک) همه فقط از بلوک ساخته شده‌اند و در `fixtures/templates/` زندگی می‌کنند. کلیک روی مثال آن را در یک قدم به پروژه واقعی قابل ویرایش در ویرایشگر تبدیل می‌کند.

## دکمه «توضیح بده»

- **هر بلوک:** نوار ابزار ویرایشگر و نوار «بلوک انتخاب‌شده» و نتیجه‌های جست‌وجو دکمه توضیح دارند. دیالوگ توضیح برای هر ۹۰ بلوک شامل «چه کار می‌کند»، یک مثال واقعی از جمله بلوک، «اشتباه رایج» (و هشدار ویژه بلوک‌های خطرناک)، بلوک‌های مرتبط قابل کلیک و «درس کوتاه» دسته است. داخل دیالوگ می‌توان بلوک دیگری را از فهرست کامل انتخاب کرد.
- **هر خطا:** هر مورد در پنل «بررسی پروژه» دکمه «توضیح بده» دارد که بخش «چرا این اتفاق می‌افتد»، «چطور درستش کنیم» و در صورت وجود بلوک، مثال و درس کوتاه همان بلوک را باز می‌کند.
- **هر تنظیم خروجی:** هر هشت تنظیم دیالوگ خروجی (زبان، حالت خروجی، ساختار، روش اجرا، زبان README، زبان کامنت، Docker و پوشه مقصد) دکمه «توضیح بده» با متن راهنمای ساده دارند.

## تست‌ها

- `apps/studio/src/learning/progress.test.ts`: اعتبار مسیر شش‌درسی، نبود بن‌بست، وجود بلوک‌های کانونی و کلیدهای دوزبانه، ذخیره/بازیابی/محدودسازی پیشرفت و توضیح همه ۹۰ بلوک در دو زبان.
- `apps/studio/src/learning/LearningFlow.test.tsx`: ساخت و اجرای اولین ربات با درس همراه (`/start` در شبیه‌ساز)، گرفتن نشان و ذخیره پیشرفت، توقف و ادامه بعد از بازکردن دوباره اپ، و بازکردن توضیح برای بلوک، خطا و تنظیم خروجی.
- تست‌های قدیمی قالب/مثال و شبیه‌ساز به‌روز شدند و تولید همه قالب‌های جدید در تست Rust هسته بررسی می‌شود.

## Stage 22 — live dynamic tutorials, quests and example gallery

- **Versioned JSON content:** `fixtures/tutorials/tutorials.v1.json` (`format: botforge.tutorials`, `schemaVersion: 1`) stores the six lesson definitions, three quests and 22 gallery entries with localized EN/FA titles, summaries, step copy, wait/adapt hints, XP and badge metadata. Lesson step texts remain in the app locale JSON (EN/FA parity enforced by tests); all new content is in the versioned data file so translators can copy/translate one JSON file. `tutorial-model.ts` validates and builds runtime tours from this data; `lessons.ts` derives `LESSONS` from it.
- **Interactive guided tours that wait and adapt:** `QuestCoach.tsx` highlights the real target UI (`data-tour` attributes on canvas, simulator, block search, validation, export, toolbar) with a `.tour-highlight` outline, waits for an actual event (`botforge:simulator-action` after Send + Run all/auto-run, or `botforge:workspace-action` on real block creation), advances only when the command/reply or block matches and shows a specific adaptation message when the learner tries a different command or block. A one-click **Do it for me** action performs the same real simulator/workspace step for learners who need help; skipping is always available.
- **Quest system with XP, badges and map:** `quest-progress.ts` stores `botforge.quest-progress.v1` safely (normalized/clamped), grants XP and badges once per tour, computes levels, and drives the quest map, XP progress bar, badge shelf and per-quest cards in `LearnView`. Quests: *Make your bot say hello* (30 XP / Hello Star), *Add a button* (40 XP / Button Builder), *Sell an item* (50 XP / Tiny Shopkeeper).
- **Contextual hints with one click:** `errors/contextual-hints.ts` turns the first real diagnostic/warning or wrong-connection attempt into an exact hint plan and `MascotHost` shows it with a one-click action. Supported fixes: add a start block for incomplete flows, add and connect the right literal/helper block for a missing input socket, set the correct default for empty/invalid fields (e.g. `/start`), focus the broken block, or add a compatible helper after a wrong-type connection attempt. Hints clear when the project becomes healthy.
- **Example gallery (22 complete bots):** `ExamplesView.tsx` renders all 22 gallery bots from JSON — welcome, shop, support, group, channel, appointment, contest, score-game, quiz-game, shop-store, AI assistant, API hub, Echo, reminder, mini-shop, Discord alerts, JSON automation, 2D sprite game, mini app game plus new **Admin console**, **Poll maker** and **Feedback box** templates (`fixtures/templates/`). Each card is openable (**Try this example**), remixable (**Remix**, creates a fresh copy with a localized remix name) and automatically starts its own guided tour; cards show “Guided tour included / Tour complete”.
- **Tests:** `tutorials.test.ts` validates schema, bilingual data, all commands simulate expected replies, new templates and hint plans/progress; `QuestFlow.test.tsx` covers wrong-action adaptation, wrong-block adaptation, one-click assist, contextual fixes and remix; `TutorialsEN.test.tsx`/`TutorialsFA.test.tsx` complete every lesson, quest and all 22 gallery tours end-to-end in EN and FA RTL; `scripts/usability/quest_walkthrough.mjs` times the beginner path (EN + FA) and is published in `docs/usability/stage-22-beginner.md`.

## Stage 23 — community tutorial packs and importers
- The Learn page now renders **Community tutorial packs** installed by SDK v2 plugins (`plugin.tutorials`): each card shows the installed plugin name, localized summary, step count and every localized step title/body/tip, plus **Open pack template** to create a project from its bundled template id (or a blank project). The sample v2 plugin adds the EN/FA **Party API greeter** pack.
- New projects can also be imported from **New project → Import an existing bot** (`ImportersDialog`): BotFather command lists, best-effort aiogram Python skeletons (regex-only, never executed, with review warnings), or scanned template ZIPs. Imported bots become normal editable projects and can be completed/guided with the existing tutorial and quest tools.

## Stage 24 — logic engine tutorial coverage
- All 13 new blocks (error handling, async/time-travel, assert, regex/sanitize/mask) ship EN/FA name, description, sentence/defaults/options/statement labels, block explanation example and mini lesson, plus catalog examples.
- `fixtures/tutorials/stage24-snippets.json` is the versioned EN/FA tutorial snippet fixture for those blocks; `apps/studio/src/learning/stage24-learning.test.ts` asserts every block has both locales, a usable explain example (no `%` placeholders), a Persian snippet and documentation coverage.
- The toolbar opens the **state machine designer** (visual states/transitions → compiled blocks) and **validation toolbox** (live regex builder, sanitizer and mask examples); the simulator panel shows **Time travel** virtual clock controls and the last caught error.

