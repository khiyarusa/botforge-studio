# BotForge Studio v5 — Findings register (Stage 50)

Each finding has a reproducible path, user impact and a fix owner stage. Findings are closed only by tests.

| ID | Severity | Status | File:line (before) | Reproduction | User impact | Fixed / owner |
| --- | --- | --- | --- | --- | --- | --- |
| V5-01 | P1 | fixed | `apps/studio/src/ir/migrate.ts:128-171` | Open a v1-v4 IR file after IR v5 shipped | Older projects could be rejected or rewritten without a recoverable backup | Stage 50 (migration + backup + rollback tests) |
| V5-02 | P1 | fixed | `apps/studio/src/project-file.ts:374` | Save a v5 project with an old IR; inspect migration backup | Only format migrations kept a raw backup, not IR schema migrations | Stage 50 (`v5-migration.ts` + `parseProjectRecord`) |
| V5-03 | P2 | fixed | `apps/studio/src/ir/migrate.ts:64-99` | Load IR containing plugin/forward-compatible keys | Unknown fields were silently dropped on load | Stage 50 (preserve unknown fields test) |
| V5-04 | P2 | fixed | `apps/studio/src/ir/migrate.ts` | Preview migration before saving | No dry-run diff existed for IR upgrades | Stage 50 (`previewIrMigration`, `diffIr`) |
| V5-05 | P2 | fixed | `.github/workflows/ci.yml` docs job | Change a dependency or license | License inventory / unused dependency check was manual | Stage 50 (`dependency_audit.mjs` wired in CI) |
| V5-06 | P2 | fixed | `crates/codegen-*/tests/generator.rs` | Export the same project twice | Determinism and golden hashes were not pinned in one place | Stage 50 (golden hash test in `crates/core`) |
| V5-07 | P2 | fixed | `apps/studio/src/quality/` | Feed malformed/truncated/huge IR into loader | Crash corpus was spread across old tests | Stage 50 (`v5-ir-v5.test.ts` + `fixtures/fuzz/v5-corpus.json`) |
| V5-08 | P3 | fixed | `apps/studio/src/importers/*.ts` | Inspect generated starter IR version | New builders emitted the old IR version literal | Stage 50 (all builders emit IR v5) |
| V5-09 | P3 | open (owner: Stage 59) | `.github/workflows/release.yml` | Sign Windows installer | Unsigned installer shows SmartScreen warning; cert is owner-only | Stage 59 documents honestly; signing waits for owner secret |

Open P0/P1: **0**. Open P2: **0**. Open P3: **1 documented, owner Stage 59**.
