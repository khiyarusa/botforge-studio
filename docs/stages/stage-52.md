# Stage 52 — Living tutorials & quests 2.0
## آموزش زنده و مأموریت‌ها ۲

Read first: `docs/80-v5-mega-plan.md`, `AGENTS.md`, `PROGRESS.md`, previous stage doc.
Pull latest main before starting. Verify `gh auth status` and push access first.

## Goal
Living tutorials & quests 2.0: deliver the complete, beginner-safe, professional version of this slice —
not a stub, not inflated numbers, not a demo. If part is impossible, document the
exact blocker and finish everything else.

## Tasks
1. Interactive overlay tutorials that highlight the real UI, wait for the real action, and recover gracefully from wrong clicks (never dead-end, always 'show me' fallback).
2. Quest chains per bot type (shop, group, quiz, booking) with progress, checkpoints, resume after restart, and a finished working bot as the reward.
3. Text + visual demo for every concept: short animated demo, one-sentence explanation, try-it-now step; fa/en parity checked by test.
4. Mistake-friendly design: undo everywhere in tutorials, sandbox copy of project so learning can never break real work.
5. Tutorial analytics-free completion tracking stored locally only; no telemetry leaves the machine.

## Edge cases & probable bugs (must handle + test)
- Persian/emoji names, RTL text, mixed fa/en strings in every new surface.
- Huge inputs (2000+ blocks), empty inputs, malformed imported files, offline mode.
- Rapid clicking / double submit / concurrent autosave; idempotent operations.
- Undo/redo across the new feature; crash mid-operation recovery.
- Token/secret accidentally pasted anywhere: detect, mask, warn in plain language.
- Weak system: throttled CPU, low RAM, no GPU acceleration, 125%/150% scaling.

## Acceptance criteria
- Every quest completable start-to-finish in automated UI tests; broken-step detection fails CI.
- Beginner script: first quest finished unaided; tutorial strings pass plain-language audit.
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
continue to stage 53.
