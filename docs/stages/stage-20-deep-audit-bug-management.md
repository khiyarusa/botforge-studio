# Stage 20 — Deep Audit & Bug Management

## Goal
Find and kill every latent bug class before new features; install a permanent bug-management system.

## Context
Stages 00-19 shipped v1 (104 blocks, 3 exports, CI green). This stage is part
of the v2 expansion (docs/30-v2-expansion-plan.md). Read that plan, AGENTS.md,
and the docs this stage touches before writing code. Continuous autonomous
mode applies: proceed when gates are green, stop only on real blockers,
irreversible choices, needed secrets/accounts, direction changes, or
completion. Never merge, skip, or rush stages.

## Scope
- Full-repo audit: dead code, TODO/FIXME triage, dependency vulnerabilities, license check
- Fuzzing: IR loader, project file parser, block JSON import, template import, plugin manifests — crashes are bugs, diagnostics are correct
- Property tests: random valid programs export+simulate identically in Python/TypeScript/Rust; random invalid programs never panic the studio
- Error taxonomy: every user-facing error has code, plain EN/FA message, cause, one-click fix; no raw stack traces anywhere
- Crash safety: autosave journal, atomic writes, recovery screen; kill-the-app tests at random points lose zero work
- Opt-in anonymous crash reports (no project content, no tokens), local bug-report bundle export
- Regression suite: every fixed bug gets a failing-first test; BUGLOG.md tracks severity, root cause, fix, test

## Bug-prevention rules for this stage
- Every new code path ships with tests; every fixed bug gets a regression test.
- User input never crashes the studio: diagnostics with EN/FA plain language.
- No silent feature drops across Python/TypeScript/Rust exports.
- Autosave/atomic-write guarantees from stage 20 must not regress.
- Persian RTL and English screenshots for every changed screen.
- Performance budgets from stage 19 must not regress; publish numbers.

## Acceptance gates
- [ ] Fuzzers run in CI nightly; zero panics on 100k mutated inputs
- [ ] Kill/recovery test passes; error catalog covers all error paths (grep-verified)
- [ ] All quality gates green; audit report committed
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence (tests, screenshots, numbers)
- [ ] Docs/README/CHANGELOG updated in the same commit series
