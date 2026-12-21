# Stage 21 — Scratch-True UI/UX Overhaul

## Goal
The studio must feel like play-dough: blocks snap with life, everything is cute, instant, and understandable in 10 seconds.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Block feel: snap glow + soft shadow lift while dragging, magnetic alignment, satisfying connect animation, optional gentle sounds (off by default, toggle in settings)
- Canvas: infinite pan/zoom smoothness at 5,000 blocks, minimap, tidy-up auto-layout, block search with jump-to
- Mascot with reactions (celebrate first bot, hint when stuck, worry on error) — never blocking, dismissible, reduced-motion aware
- Visual system v2: claymorphism depth, rounded 16-28px, pastel families kept, dark mode polish, EN/FA screenshot tests in CI for every key screen
- First-10-minutes onboarding: template -> rename -> break safely -> fix -> simulate -> export, skippable and resumable
- Micro-interactions: button squish, confetti on first export, progress creatures instead of spinners

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] Usability walkthrough script passes for a total beginner (documented)
- [ ] 60fps drag at 1,000 blocks on a mid Windows laptop (measured, published)
- [ ] EN + FA RTL screenshots updated; WCAG AA contrast kept
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
