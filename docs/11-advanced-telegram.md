# Advanced Telegram coverage

Goal: the most complex real Telegram bots must be buildable without dropping to code, and dropping to code must always remain possible.

## Full Bot API surface, layered
- Core: commands, messages, media, keyboards, callbacks, inline mode, deep links, join requests, reactions, polls/quizzes, topics, stories where the API allows, file download/upload, chat actions, message editing/deletion/pinning.
- Groups & channels: admin rights, moderation, anti-spam/anti-link/anti-flood, captcha, welcome, slow mode, permissions, channel posting queues, approval flows, statistics.
- Business & automation: business accounts, guest mode, bot-to-bot communication, managed bots, ephemeral messages, rich messages and streamed drafts, HTML widgets, bot settings automation (`setMySettings`) — track the official Bot API changelog every release and add blocks behind capability flags so old projects never break.
- Payments: Telegram Stars, invoices, subscriptions, refunds, promo codes, referral systems, order management.
- Mini Apps & games: visual Mini App builder, HTML5 games, leaderboards, origin protection — delivered in stage 17 (see `docs/29-mini-apps-widgets.md`); multiplayer/server-backed mini apps remain future work.
- Multi-bot: one project, many bots; shared blocks, per-bot settings, bot factory (create and manage child bots), multi-tenant SaaS mode with tenant isolation.

## Runtime engineering in generated bots
- Visual FSM (conversation state machine) designer — delivered in stage 24 (`docs/32-logic-engine.md`) with compile-to-IR conformance, error/fallback/retry blocks and back/cancel transitions; timed state transitions and middleware pipeline remain future work.
- Visual middleware pipeline: auth, rate limit, logging, i18n, anti-spam, analytics — reorderable blocks.
- Update deduplication and idempotency, flood-control-aware sending queues, retry with backoff, graceful shutdown, health checks.
- Polling and webhook modes, local Bot API server support, horizontal scaling with Redis queues and distributed locks.
- Escape hatches: custom code block (per language), raw Bot API call block, webhook receiver block. Power users are never trapped.
