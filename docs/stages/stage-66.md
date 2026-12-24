# Stage 66 — Beginner flow (max 3 choices) + DatabaseDesigner re-verification

Skills to use: cute-ux-guardian, data-migration-guardian (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
A beginner's brain must not hang; the database designer must stay proven.
- Audit every beginner-first screen for >3 choices; cut, group, or move behind one deliberate disclosure. Empty canvas: one sentence, one button, 3 starter intents. First-run: pick intent -> guided first block -> Run, timed walkthrough fa+en recorded (target first working bot <=3 min unaided).
- Tutorials live in the right sidebar contextually (current step, hint, 'show me'), progress persisted, skippable, resumable; no modal tutorial walls over the canvas.
- DatabaseDesigner: visual schema editing inside its panel (tables, columns, relations) with the same spacious rules; export includes database + migrations; CI test builds a schema visually-equivalent fixture, exports Python+TypeScript+Rust bots, runs migrations on temp DBs, asserts exact tables/columns, starts each bot against a fake Telegram endpoint. No hand-written SQL anywhere in the flow. Screenshot fa+en.
- Templates/examples reachable in <=2 clicks from home, each with one plain sentence saying what it makes.

## Contract
requires: stages 61-65 (shell, panels, identity, text, copy) so flow is judged on the real v6 UI.
ensures: max-3 audit table in PROGRESS; timed first-bot evidence fa+en; DatabaseDesigner CI evidence with run URLs.
Property tests: random visual schemas -> exported migrations create exactly that schema (proptest/fast-check); tutorial state machine never dead-ends (always next/back/skip/exit).

## Rules that apply here (from docs/90-v6-mega-plan.md)
- Thinking High. Short reasoning, small steps, act fast. Muse supervises/docs only; you code.
- Stage DONE only with: pushed commit(s) + green CI on HEAD + evidence in PROGRESS.md (SHAs + CI run URLs). Claims alone never count.
- Red CI: read the log same run, fix first, push fix, then continue. Never start next stage on red.
- Stuck >20 min on one bug: log in BUGLOG.md what you tried, move to next independent task, return later.
- Beginner-first: max 3 choices on beginner screens, plain fa/en, human errors with a next step.
- fa RTL and en LTR both first-class; light/dark; reduced motion; keyboard path. No literal secrets, no telemetry, offline core flows.
- Heavy builds on GitHub Actions; keep local work light (weak 2 GB server). Profile before optimising; no new heavy dependency without DECISIONS.md justification.
- Contracts: write requires/ensures at every core boundary you touch; add/extend property tests (proptest in Rust, fast-check in TS) for the invariants named below. Keep shrinking on; save failing seeds.
- Repo is PRIVATE (khiyarusa/botforge-studio): never change visibility, never delete, never mirror publicly.

## Evidence to record in PROGRESS.md
- What was built (plain words), commit SHAs, CI run URLs (green), screenshots/bench numbers where named above, honest limits or deferrals with reasons.
