# Stage 23 — Architecture Flexibility & Plugin SDK v2

## Goal
No architecture can trap the user: everything extensible, migratable, scriptable.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Plugin SDK v2: custom blocks, exporters, themes, tutorial packs; sandboxed, permission prompts, signed packages, versioned API with deprecation policy
- IR versioning: forward migrations for every past IR version, golden-file tests, project files from v1 open forever
- Headless CLI: validate, simulate, export, and test projects from terminal/CI without the GUI
- Importers: from BotFather command lists, from existing Python aiogram skeletons (best-effort, clearly labeled), from template zips with safety scanning
- Multi-project workspace: tabs, shared block libraries, copy blocks between projects

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] A third-party-style sample plugin built only from SDK docs works
- [ ] CLI exports byte-identical output to GUI for the conformance suite
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
