# Data and scale

- Visual ERD designer generating schema, migrations and typed models for SQLite (default) and PostgreSQL; Redis blocks for cache, queues, locks and rate limits; full-text search and vector store blocks for AI/RAG bots.
- Data safety: migration previews, automatic pre-migration backup, seed data, soft-delete patterns, audit log blocks.
- Scale path: single-file bot on a laptop -> Docker on a VPS -> webhook + queue + workers -> multi-tenant platform. The same blocks, different export profile; the studio warns before a design outgrows its profile.
- Analytics blocks: funnels, retention, command usage, revenue; privacy-respecting defaults and data export.


## Stage 19 implemented scale path
- Redis update queue: set `BOTFORGE_REDIS_URL=redis://[:password@]host:6379/0` and `BOTFORGE_WORKERS=1..32`. Incoming message/callback/reaction/poll/schedule events are deduplicated with `SET <queue>:seen:<eventKey> 1 NX EX 86400` and pushed with `RPUSH`; workers pop with `LPOP` and run `Logic.handleMessage`. Multiple webhook workers can share one Redis queue; if Redis is missing or unreachable the adapter logs a structured warning and handles the event directly, so single-process/offline bots keep working. Keys use `botforge:<package>:updates`.
- Docker compose deployment bundles include a `redis:7-alpine` service with AOF persistence and `BOTFORGE_REDIS_URL=redis://redis:6379/0`; PaaS/VPS users can point `BOTFORGE_REDIS_URL` at a managed Redis.
- Export/editor scaling: content-hash export cache in Rust core, Vite manualChunks, 10,000-block headless budget test and CI budget checks (`scripts/bench/*`). Multi-tenant server mode and vector/full-text stores remain future work.

## Stage 25 — queue backpressure and load evidence
- Redis queue depth is bounded by `BOTFORGE_QUEUE_MAX` (default 10000); `LLEN` is checked after the dedupe claim, and when full the seen key is released so the update is processed directly (no silent drop). Structured `queue.backpressure` logs expose depth/limit.
- 1k/10k synthetic update load tests for generated Python/TypeScript/Rust bots publish wall/CPU/peak RSS in `BENCHMARKS.md` and `docs/bench/load-report.json`; fake RESP E2E test verifies dedupe, FIFO, cap and offline fallback.

## Stage 26 — migrations and backups at scale
- Migration designer supports rollback safety and MySQL/SQLite/PostgreSQL seed SQL; backups are encrypted (AES-256-GCM/PBKDF2), scheduled up to 3 local snapshots, and restorable with merge/replace; bot data restore endpoint validates shape. Analytics aggregates keep storage bounded to event/funnel keys and hashed daily DAU markers rather than per-message logs.

