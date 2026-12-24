# Stage 65 — Human plain copy sweep (fa/en) + creator corner

Skills to use: human-copy-editor, docs-tutorial-writer (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Remove AI-sounding marketing text everywhere; write like a person.
- Work the stage-60 copy audit list to zero: locale files, home, editor, panels, sidebar help, errors, onboarding, About, README.md, README.fa.md, release-note templates. Ban list from docs/90 section 5 enforced by CI grep gate over locale+README+About strings (changelog history allowlisted with justification).
- fa: natural, spoken-leaning, clear; en: plain and warm. Meaning/tone parity, locale key parity tests green. Short sentences, concrete verbs, every string says what it is / what happens / what to do next.
- Errors rewritten: what happened + why if known + next step; no lone 'Something went wrong', no user-blame, stack traces behind details disclosure only.
- Creator corner: exactly 'Amin · Telegram @mozrd', small, at the very end of About. Nowhere else in the app or README. Screenshot evidence fa+en.
- Human spot-check recorded in PROGRESS: home, editor empty state, About, three common errors, README fa/en — read aloud test noted.

## Contract
requires: stage 60 audit list.
ensures: ban-list gate green; parity tests green; creator corner screenshot committed; no string longer than its container allows (stage-64 guard still green with new copy).
Property tests: locale parity + placeholder parity property over all keys; ban-list gate self-test (planted banned phrase fails).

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
