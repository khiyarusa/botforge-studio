# Release 3.0.0 — v3 Expansion Summary

Release 3.0.0 packages v3 stages 30–39 on top of 2.0.0:

| Stage | Capability | Evidence |
| --- | --- | --- |
| 30 | Deep audit & hardening II | `scripts/audit/deep_audit.mjs`, `docs/37-v3-deep-audit.md` |
| 31 | Bot intelligence (5 blocks, 127 total) | `docs/38-bot-intelligence.md`, `fixtures/ir/stage31-ai.json` |
| 32 | Exact commerce & Shop builder | `docs/39-commerce-payments.md`, `fixtures/ir/stage32-commerce.json` |
| 33 | Mini Apps pro | `docs/40-miniapps-pro.md` |
| 34 | Channels & groups ops | `docs/41-channels-groups-pro.md`, `fixtures/ir/stage34-channels.json` |
| 35 | Multi-bot fleet & team roles | `docs/42-multi-bot-fleet.md` |
| 36 | Live Ops plans/health/logs/backups | `docs/43-live-ops.md` |
| 37 | Flexibility engine | `docs/44-flexibility-engine.md` |
| 38 | Accessibility & i18n deep (8 locales) | `docs/45-accessibility-i18n-v3.md` |
| 39 | Version 3.0.0, notes EN/FA, migration 2→3, Windows release | `docs/release-notes-3.0.md`, `docs/migration-2-to-3.md`, `docs/launch-checklist-3.0.md` |

## Final gates

- TS tests: **359** (347 studio + 8 UI + 4 blocks); Rust tests: **80**.
- Bundles: 5 chunks, entry 164,721 B gzip, total JS 509,923 B gzip
  (<512,000), CSS 22,870 B gzip, largest raw 829,304 B.
- axe-core: 24 screens, 0 serious/critical; screenshots: **64 PNG**.
- 36 generated example SBOMs updated to tool version 3.0.0; capability matrix
  covers conformance, stage 24, 26, 26 MySQL, 31, 32 and 34 fixtures across
  Python/TypeScript/Rust.
- Version 3.0.0 aligned in package.json, studio package.json, Tauri config,
  Cargo workspace/Cargo.lock, app-info, CLI `--version` and SBOM renderer.

## Migration & rollback

See `docs/migration-2-to-3.md` (EN/FA) for backup, install, workspace defaults,
re-export/testing and rollback instructions. Release notes EN/FA are in
`docs/release-notes-3.0.md`; launch and post-release monitoring steps are in
`docs/launch-checklist-3.0.md`.
