# Stage 44 — Bug Fixing Sweep I: Core Flows

## What was verified and locked with regression tests
`apps/studio/src/quality/v4-core-flows.test.ts` (4 tests):
- **Save/load integrity:** crash recovery from journal (main not updated), v1 document migration from workspace with raw migration backup kept, backup collect + replace restore round trip, Persian/emoji names preserved.
- **Undo/history:** 25 snapshots capped at 20 (`MAX_SNAPSHOTS`), latest snapshot restores exact IR + workspace.
- **Simulator fidelity:** welcome template validates and runs `/start` with real reply messages and no errors.
- **Database designer & game/DB core:** draft table/column creation, safe migration with rollback ops, rename preserving sample data, serialized backup re-parses, destructive drop flagged not rollback-safe.

Audit cross-check: V4-04 (quests), V4-05 (export clarity) fixed in stages 42–43; V4-01/02/03 fixed in stage 41. No P0/P1 defects reproducible in create/edit/save/simulate/export after fixes.

## Verification
- `vitest run src/quality/v4-core-flows.test.ts` 4/4 green; existing `project-file.test.ts`, `engine.test.ts`, `backup.test.ts`, `v4-audit.test.ts` remain green (covered in full suite/CI).
- `tsc --noEmit`, prettier, eslint clean on changed files.
