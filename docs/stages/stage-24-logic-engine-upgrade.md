# Stage 24 — Logic Engine Upgrade

## Goal
More power without more complexity: complex bot logic stays visual and safe.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Visual state-machine designer (conversation flows as states+transitions) compiling to the same IR
- Error-handling blocks: try/catch, retry with backoff, fallback reply, dead-letter queue for failed updates
- Async patterns: delays, scheduled jobs, debouncing, rate-limit blocks, per-user locks — with simulator support for time travel
- Testing blocks: assert blocks + scenario runner inside the studio; export tests alongside bot code
- Data validation blocks: regex builder, input masks, sanitizers with live examples

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] State-machine and block versions of the same bot behave identically in simulator conformance tests
- [ ] Every new block has EN/FA text, tutorial snippet, and 3-language export parity
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
