# BotForge Studio v3 Expansion Plan (stages 30-39)

After v2 Release 2.0 (stage 29) completes, continue automatically into
v3. Same rules: continuous autonomous mode, never merge/skip/rush,
quality gates + CI green before advancing, EN/FA parity, beginner-first,
play-dough Scratch-true UI, export parity Python/TypeScript/Rust,
honest numbers, heavy builds on GitHub Actions.

## Stages
- 30 Deep audit & hardening II: full audit, fuzz/property expansion,
  crash safety, perf budgets, BUGLOG P0/P1 zero, SBOM + supply chain.
- 31 Bot intelligence: visual AI blocks (LLM chat, RAG over bot data,
  moderation, summarization; keys only via .env), smart replies,
  intent blocks, conversation memory designer.
- 32 Commerce & payments: shop builder, carts, orders, invoices,
  Telegram Payments + external gateways, subscriptions, coupons,
  inventory, admin analytics. Money math exact (minor units), tests.
- 33 Mini Apps pro: visual Mini App designer, themes, auth validation,
  payments inside Mini Apps, offline cache, preview on device sizes.
- 34 Channels & groups pro: channel automation, scheduled posts,
  anti-spam suite, welcome/captcha flows, polls/quizzes, statistics.
- 35 Multi-bot empire: bot fleets, shared database designer, cross-bot
  events, white-label exports, team roles & permissions in studio.
- 36 Live ops: deploy targets (VPS/Docker/serverless), zero-downtime
  updates, health dashboards, log viewer, alerting, backups, rollback.
- 37 Flexibility engine: plugin SDK v3, custom block designer,
  code-block escape hatches with typed sockets, importers (other
  builders), export to more frameworks, API for studio automation.
- 38 Accessibility & i18n deep: screen-reader narration, keyboard-only
  building, colorblind palettes, more locales, RTL proof, plain copy.
- 39 Release 3.0: signed installers, auto-updater, EN/FA release
  notes, migration guide, clean-install evidence, GitHub Release 3.0.

## Risks
- Payments correctness: exact money types, idempotency, webhook replay
  tests. Secrets: .env only + scanner. AI costs: budget caps + mocks
  in tests. Scope: each stage ships end-to-end or does not advance.
