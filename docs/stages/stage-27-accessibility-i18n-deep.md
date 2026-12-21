# Stage 27 — Accessibility & i18n Deep Pass

## Goal
Everyone can build: keyboard, screen reader, more languages.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Full keyboard flow for canvas (navigate, connect, edit blocks), screen-reader labels and live regions, focus visibility
- Reduced motion, high contrast, scalable UI text; colorblind-safe block family alternatives
- i18n: add at least 4 new UI languages via community files; RTL/LTR mixed-content tests; Jalali + Gregorian calendars
- Plain-language pass: every string reviewed for a 12-year-old reader, EN and FA

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] Keyboard-only build of the welcome bot passes; axe/a11y checks in CI
- [ ] New languages ship with screenshot tests
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
