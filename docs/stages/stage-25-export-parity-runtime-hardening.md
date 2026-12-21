# Stage 25 — Export Parity & Runtime Hardening

## Goal
Python, TypeScript and Rust exports are the same bot, provably, under load.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Conformance suite expanded: hundreds of scenario programs, identical observable behavior across simulator + 3 exports, in CI
- Load tests: exported bots under 1k/10k synthetic updates, memory/CPU published; backpressure and queue behavior verified
- Runtime hardening: graceful shutdown, webhook/polling failover, idempotent update handling, secret rotation guide
- Dependency diet: exported projects pin minimal deps, lockfiles, SBOM, vulnerability scan in template CI

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] Conformance suite 100% green on all backends; load report committed
- [ ] No silent feature drops: capability matrix enforced by tests
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
