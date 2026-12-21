# Stage 28 — Community & Marketplace Trust

## Goal
Sharing is safe: signed, scanned, rated, moderated.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Template/plugin signing + malware scanning + permission disclosure before install
- Ratings/reviews for templates with anti-spam rules; report/block; moderation queue
- Remix lineage: forks credit originals; license picker with plain-language explanations
- Showcase: featured bots, monthly challenge, export-to-GitHub one click

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] Unsigned/unscanned packages cannot install silently; tests prove it
- [ ] Moderation runbook committed
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
