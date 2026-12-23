# Stage 57 — Alive design system, accessibility & RTL
## دیزاین‌سیستم زنده، دسترسی‌پذیری و راست‌به‌چپ

Read first: `docs/80-v5-mega-plan.md`, `AGENTS.md`, `PROGRESS.md`, previous stage doc.
Pull latest main before starting. Verify `gh auth status` and push access first.

## Goal
Alive design system, accessibility & RTL: deliver the complete, beginner-safe, professional version of this slice —
not a stub, not inflated numbers, not a demo. If part is impossible, document the
exact blocker and finish everything else.

## Tasks
1. Clay/play-dough feel refined: magnetic snap, spring motion, soft shadows, pastel families; motion respects reduced-motion and can be fully disabled.
2. Design tokens single source of truth; light/dark/high-contrast themes; fa RTL is first-class, not mirrored-afterthought (icons, sliders, canvas, tutorials).
3. Accessibility: full keyboard path for core flows, screen-reader labels fa/en, focus visible, 44px targets, axe checks on every main screen in CI.
4. Visual QA: screenshot baselines fa/en x light/dark for all key screens; visual diff review required, not auto-accepted.
5. Typography: readable fa/en pairing, numbers tabular where needed, no clipped text at 125%/150% scaling.

## Edge cases & probable bugs (must handle + test)
- Persian/emoji names, RTL text, mixed fa/en strings in every new surface.
- Huge inputs (2000+ blocks), empty inputs, malformed imported files, offline mode.
- Rapid clicking / double submit / concurrent autosave; idempotent operations.
- Undo/redo across the new feature; crash mid-operation recovery.
- Token/secret accidentally pasted anywhere: detect, mask, warn in plain language.
- Weak system: throttled CPU, low RAM, no GPU acceleration, 125%/150% scaling.

## Acceptance criteria
- Axe zero serious violations on key screens; keyboard-only first-bot script passes.
- Screenshot pack reviewed and committed; RTL checklist signed off in docs.
- Tests added for new behavior (unit + scenario/UI where relevant), full suite green.
- Docs updated (fa/en where user-visible), screenshots refreshed if UI changed.
- PROGRESS.md updated with evidence: pushed commit SHA(s) + CI run result.

## Non-negotiable rules (every stage)
- Muse writes docs/supervises only; the building agent codes. Thinking level High.
- Short reasoning, small steps. Never merge/skip/rush stages. One stage = one focused commit series, pushed.
- A stage is DONE only with pushed commit(s) on GitHub + green CI evidence recorded in PROGRESS.md. Agent claims and doc claims alone never count.
- Verify GitHub auth first (`gh auth status`, `git remote -v`, test push). If push fails, fix auth before building.
- Beginner-first: home max 3 choices, advanced hidden until needed, plain fa/en, no jargon on beginner path, human errors with fix-it.
- Never break existing projects: migrations keep backups, exports stay deterministic, undo always available.
- No literal secrets in code/blocks/docs/logs. No telemetry. Offline core flows.
- Heavy builds on GitHub Actions; keep local builds light for weak servers.
- If stuck on a bug >20 minutes: write down what was tried, move to the next independent task, return later. Never loop silently.

## Done means
Pushed to GitHub main + CI green + evidence in PROGRESS.md. Then, and only then,
continue to stage 58.
