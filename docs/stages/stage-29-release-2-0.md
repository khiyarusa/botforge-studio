# Stage 29 — Release 2.0 — Publish

## Goal
Ship it like a real product: signed, auto-updating, announced.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Version bump to 2.0.0, changelog + release notes EN/FA, migration guide from 1.x
- Signed Windows installer (code signing if cert available; otherwise documented SmartScreen guidance), auto-update channel with rollback
- Final gates: full CI, Windows clean-install test on Win10+Win11, performance budgets, security scan, secret scan
- Publish GitHub Release with installer + checksums + screenshots + demo GIF; update README badges and download links
- Launch checklist executed and committed; post-release monitoring plan (issues triage, hotfix path)

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] GitHub Release 2.0.0 published with installer and checksums
- [ ] Fresh Windows VM: install -> onboarding -> simulated bot -> export, all green
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
