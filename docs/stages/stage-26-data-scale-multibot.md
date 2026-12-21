# Stage 26 — Data, Scale & Multi-Bot

## Goal
From toy bot to serious operation without rewriting.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Visual migration designer: schema diffs, safe migrations, rollback, seed data
- Backup/restore of projects and bot data (encrypted option), scheduled backups
- Multi-bot management: one studio, many bots, shared libraries, per-bot secrets via OS keychain
- Analytics blocks + dashboard: DAU, funnel, error rates — privacy-respecting, self-hosted

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] Migration round-trip tests on SQLite/Postgres/MySQL targets
- [ ] Restore drill documented and automated-tested
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
