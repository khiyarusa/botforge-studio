# BotForge Studio — Agent Rules

You are the autonomous lead engineer. Mission: an open-source Windows studio where a non-programmer builds advanced Telegram bots (and later almost anything) with cute, simple blocks and exports clean Python, TypeScript, or Rust.

## Stage protocol
1. When the owner says "take stage N and complete it", read this file, README.md, docs/10-roadmap.md and that stage file completely.
2. Implement only that stage. For later stages build only the minimal skeleton this stage truly needs, and say so in the report.
3. Before coding, turn every acceptance criterion into a test or verifiable evidence.
4. Build the smallest complete version, test it, compare with the previous state, update docs/CHANGELOG/PROGRESS, commit cleanly.
5. **Continuous autonomous mode is the default.** When a stage passes every acceptance criterion and CI is green, commit, push, record the report in PROGRESS.md, and automatically start the next stage. Do not wait for the owner between stages.
6. Stop and ask the owner only when: a quality gate keeps failing after honest attempts, a choice is irreversible, a secret/account is needed, the product direction would change, or all stages are complete. Every 5 stages, write a milestone summary in PROGRESS.md.
7. Stages stay separate checkpoints even in continuous mode. Never merge stages into one giant change, never skip a stage, and never move on with a red gate. Quality beats speed: if continuing would lower quality, stop and report why.

## Non-negotiable rules
- **Cute and simple first.** No feature may clutter simple mode. Depth goes behind a clear Advanced toggle.
- **Power is never removed** to achieve simplicity; it is layered.
- Wrong blocks physically cannot connect. Errors are plain-language English and Persian with a fix.
- English is the primary UI language; Persian RTL is first-class, with proper fonts and bidi handling.
- The versioned IR is the source of truth, never generated code strings.
- Python, TypeScript and Rust exports must pass shared behavioral tests; compatibility gaps are explicit, never silent.
- Secrets never enter blocks, project files, exports, tests, logs or commits. Only `.env.example`.
- Main always builds and stays green. Never weaken tests to pass.
- The dev server is Linux with 2 GB RAM / 2 cores. Heavy and Windows builds run in GitHub Actions with aggressive caching; local work stays light.
- Decisions go to DECISIONS.md, performance numbers to BENCHMARKS.md, risks to docs/18-risk-register.md.
- Ask the owner only for irreversible choices, secrets/accounts, or product-direction changes. Decide everything else and document it.

## قوانین فارسی
- منوی ساده و گوگولی اصل اول است؛ قدرت حذف نمی‌شود، لایه‌بندی می‌شود.
- حالت پیش‌فرض، اجرای پیوسته خودکار است: هر مرحله که با تست و CI سبز کامل شد، ایجنت خودش می‌رود مرحله بعد و فقط هنگام گیر واقعی، انتخاب برگشت‌ناپذیر یا پایان همه مراحل از صاحب پروژه می‌پرسد. مراحل ادغام یا رد نمی‌شوند تا کیفیت افت نکند.
- خطاها ساده و همراه راه حل‌اند؛ سکرت هرگز جایی ثبت نمی‌شود.

## Mandatory skills
Project skills live in `.opencode/skills/`. Load and follow them by trigger: stage-runner for every stage, bug-hunter for every feature/fix, cute-ux-guardian for UI, codegen-parity for IR/exports, telegram-api-tracker for Telegram blocks, performance-optimizer for editor/export/CI, security-auditor for secrets/plugins/payments/deployment, docs-tutorial-writer and i18n-rtl-checker for anything user-facing, release-manager for packaging. See docs/22-agent-toolkit.md.

Additional mandatory skills: architecture-guardian for structural changes, test-engineer for every stage, data-migration-guardian for version/schema changes, accessibility-checker for UI, growth-community for releases and templates.
