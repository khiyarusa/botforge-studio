# BotForge Studio v4 — Simpler, Tidier, Lighter, Understandable

## Why v4 exists (owner's v3 test verdict)
v3.0.0 is powerful and good, but: too complex (brain hangs), no proper tutorials,
many bugs, exports are weird and incomprehensible. v4 is a very strong update whose
only job is: **tidier, much more user-friendly, lighter, simpler** — a person with
zero programming knowledge must succeed without help. No new power features unless
they directly serve simplicity. Beginner mode is the default; advanced power is
hidden, never removed.

## Principles
1. First screen understood in 10 seconds; first working bot in under 5 minutes.
2. Plain language everywhere (EN primary, full FA RTL); no jargon without explanation.
3. One primary action per screen; progressive disclosure for everything advanced.
4. Every export explained file-by-file; one click to run; no terminal for beginners.
5. Every error says what happened, why, and offers one fix-it button.
6. Light: enforced startup/RAM/installer budgets in CI.
7. Never lose user work; old projects migrate losslessly.

## Stages
- Stage 40: Deep Audit & Bug Hunt — docs/stages/stage-40.md
- Stage 41: Radical Simplification — docs/stages/stage-41.md
- Stage 42: Proper Tutorials — docs/stages/stage-42.md
- Stage 43: Export Clarity — docs/stages/stage-43.md
- Stage 44: Bug Fixing Sweep I — Core Flows — docs/stages/stage-44.md
- Stage 45: Performance & Lightness — docs/stages/stage-45.md
- Stage 46: UX Polish & Tidy Design System — docs/stages/stage-46.md
- Stage 47: Human Error Messages + Fix-It — docs/stages/stage-47.md
- Stage 48: Bug Fixing Sweep II + Real-User Scenarios — docs/stages/stage-48.md
- Stage 49: Release 4.0 — docs/stages/stage-49.md

## Working rules
- Continuous autonomous mode: stage by stage, quality gates + CI green before moving on.
- Commit and push after every stage; never wait for approval.
- Heavy builds/tests on GitHub Actions; keep local builds light (small server).
- Stop only on: real blocker, needed secret/account, irreversible choice, direction change, completion.
- Milestone summary in PROGRESS.md every 5 stages with evidence.
