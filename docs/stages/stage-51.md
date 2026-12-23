# Stage 51 — Radical simplicity 2.0: intent-first home
## سادگی رادیکال ۲: خانه‌ی قصد‌محور

Read first: `docs/80-v5-mega-plan.md`, `AGENTS.md`, `PROGRESS.md`, previous stage doc.
Pull latest main before starting. Verify `gh auth status` and push access first.

## Goal
Radical simplicity 2.0: intent-first home: deliver the complete, beginner-safe, professional version of this slice —
not a stub, not inflated numbers, not a demo. If part is impossible, document the
exact blocker and finish everything else.

## Tasks
1. Home screen max 3 primary choices (Make a bot / Continue / Learn) in fa/en; everything else behind search or progressive disclosure.
2. Intent wizard: plain-language goals (shop, group manager, quiz, booking, channel, game) generate a working starter bot in under 3 minutes, no jargon anywhere on the beginner path.
3. Command palette + universal search (Ctrl+K) over blocks, settings, tutorials, files; Persian and English aliases, fuzzy matching, keyboard-first.
4. Plain-language audit: every beginner-visible string passes a jargon blacklist and reading-level check in fa and en; advanced terms only inside collapsed 'Advanced' areas with one-line explanations.
5. Empty states that teach: every empty panel shows one example action, never a blank void.

## Edge cases & probable bugs (must handle + test)
- Persian/emoji names, RTL text, mixed fa/en strings in every new surface.
- Huge inputs (2000+ blocks), empty inputs, malformed imported files, offline mode.
- Rapid clicking / double submit / concurrent autosave; idempotent operations.
- Undo/redo across the new feature; crash mid-operation recovery.
- Token/secret accidentally pasted anywhere: detect, mask, warn in plain language.
- Weak system: throttled CPU, low RAM, no GPU acceleration, 125%/150% scaling.

## Acceptance criteria
- Zero-knowledge usability script: new user reaches a running welcome bot unaided in <=3 minutes in both languages.
- Screenshot pack fa/en light/dark proves 3-choice home and no clutter regression.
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
continue to stage 52.
