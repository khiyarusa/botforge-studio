# BotForge Studio v5 — Mega Plan (stages 50-59)

Owner request (2026-12-23): a huge update making everything stronger, more complete,
more precise, more professional, and simpler to learn and use — by orders of magnitude.
BotForge is the owner's most important project; treat quality accordingly.

Baseline: v4.0.0 released (stages 40-49, CI green). v5 builds on it; nothing that
works for beginners may regress.

## Themes
1. Simpler: intent-first home, 3-minute first bot, living tutorials, plain fa/en.
2. Stronger: more block power, database pro, refactor tools, debugger pro.
3. More complete: deploy/operate one-click, secrets done right, offline-first.
4. More precise: IR v5, deterministic codegen, fuzzing, budgets enforced in CI.
5. More professional: design system, accessibility/RTL first-class, visual QA,
   reliability/security/privacy, honest release evidence.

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

## Stages
- Stage 50: Deep audit, IR v5 & architecture hardening — `docs/stages/stage-50.md`
- Stage 51: Radical simplicity 2.0: intent-first home — `docs/stages/stage-51.md`
- Stage 52: Living tutorials & quests 2.0 — `docs/stages/stage-52.md`
- Stage 53: Block power expansion & refactor tools — `docs/stages/stage-53.md`
- Stage 54: Simulator & debugger pro — `docs/stages/stage-54.md`
- Stage 55: One-click export, deploy & operate — `docs/stages/stage-55.md`
- Stage 56: Performance & lightness for weak systems — `docs/stages/stage-56.md`
- Stage 57: Alive design system, accessibility & RTL — `docs/stages/stage-57.md`
- Stage 58: Reliability, security, privacy & bug sweep — `docs/stages/stage-58.md`
- Stage 59: Release 5.0.0 — `docs/stages/stage-59.md`

## Acceptance for v5 as a whole
- Zero-knowledge beginner: first working bot unaided in <=3 minutes (fa and en).
- Power user: complex bot (database, payments, moderation, scheduling) buildable
  without leaving blocks, exportable to Python/TypeScript/Rust with parity.
- Weak system: budgets in stage 56 met and CI-enforced.
- Release 5.0.0 public with installer, checksums, notes, migration guide.
- Evidence: every stage pushed + CI green, recorded in PROGRESS.md.
