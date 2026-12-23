# Stage 53 — Block power expansion & refactor tools
## گسترش قدرت بلوک‌ها و ابزار بازآرایی

Read first: `docs/80-v5-mega-plan.md`, `AGENTS.md`, `PROGRESS.md`, previous stage doc.
Pull latest main before starting. Verify `gh auth status` and push access first.

## Goal
Block power expansion & refactor tools: deliver the complete, beginner-safe, professional version of this slice —
not a stub, not inflated numbers, not a demo. If part is impossible, document the
exact blocker and finish everything else.

## Tasks
1. New/expanded block families where gaps exist: scheduling & reminders, moderation rules, payments flow, inline mode, web apps data, file/media pipelines, external API calls with safe secret references (never literal tokens in blocks).
2. Typed sockets everywhere with human mismatch messages and one-click converters; invalid connections impossible, not just warned.
3. Refactor tools: rename variable/function everywhere, extract blocks to reusable function, find usages, duplicate-with-rename; all undoable as one step.
4. Database designer pro: relations visual editor, migrations preview with data-loss warnings, seed data editor, query blocks with safe parameterization (no string-built SQL).
5. Block search by intent in fa/en ('send photo', 'ارسال عکس') with recent/favorites and keyboard insertion.

## Edge cases & probable bugs (must handle + test)
- Persian/emoji names, RTL text, mixed fa/en strings in every new surface.
- Huge inputs (2000+ blocks), empty inputs, malformed imported files, offline mode.
- Rapid clicking / double submit / concurrent autosave; idempotent operations.
- Undo/redo across the new feature; crash mid-operation recovery.
- Token/secret accidentally pasted anywhere: detect, mask, warn in plain language.
- Weak system: throttled CPU, low RAM, no GPU acceleration, 125%/150% scaling.

## Acceptance criteria
- Every new block: codegen parity Python/TypeScript/Rust or explicit documented limitation, simulator support, tutorial snippet, tests.
- Refactor operations property-tested: project behavior identical before/after (simulator scenario diff).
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
continue to stage 54.
