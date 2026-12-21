# Stage 22 — Live Dynamic Tutorials & Quests

## Goal
Teaching inside the app, alive: the tutorial watches what you do and reacts.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Interactive guided tours that highlight real UI, wait for the real action, and adapt when the user does something else
- Quest system: small missions (make the bot say hello, add a button, sell an item) with XP, badges, and a friendly progress map
- Contextual hints: when a block is misused or a flow is incomplete, the mascot offers the exact fix with one click
- Tutorial content as data (versioned JSON), EN/FA, community-translatable; every tutorial step is automated-tested against the real UI
- Example gallery: 20+ complete bots (shop, game, quiz, admin, AI chat) openable, remixable, each with a guided tour

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] Every tutorial completes end-to-end in automated UI tests, EN and FA
- [ ] A beginner reaches a working simulated bot in under 10 minutes (timed walkthrough)
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
