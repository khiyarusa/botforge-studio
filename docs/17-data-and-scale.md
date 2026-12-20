# Data and scale

- Visual ERD designer generating schema, migrations and typed models for SQLite (default) and PostgreSQL; Redis blocks for cache, queues, locks and rate limits; full-text search and vector store blocks for AI/RAG bots.
- Data safety: migration previews, automatic pre-migration backup, seed data, soft-delete patterns, audit log blocks.
- Scale path: single-file bot on a laptop -> Docker on a VPS -> webhook + queue + workers -> multi-tenant platform. The same blocks, different export profile; the studio warns before a design outgrows its profile.
- Analytics blocks: funnels, retention, command usage, revenue; privacy-respecting defaults and data export.
