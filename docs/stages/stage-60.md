# Stage 60 — Truth audit & measurement harness

Skills to use: canvas-layout-guardian, text-layout-regression, visual-qa-screenshots (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Do not redesign anything yet. Find the truth and build the rulers v6 will be judged by.
- Screenshot every main screen (home, editor empty, editor with the largest example project, palette open, inspector, simulator, DatabaseDesigner, export/deploy, settings, About, tutorials) in fa+en, light+dark, at 1280x800. Commit them under docs/screenshots/v6-baseline/ (or the existing screenshot location) with an index noting what looks crowded, broken, or AI-marketing-ish.
- Hunt the vertical-letter class: grep styles for break-all/anywhere/writing-mode/fixed narrow text widths; reproduce at least one instance or prove with the new harness where it can occur (long fa label in rail/chip/badge, long project name, 125% text scale, 1024 width). Record root causes in BUGLOG.md as a class, not one bug.
- Copy audit: list every AI-marketing string in locale files, README fa/en, About, onboarding (file:line). This list is stage 65's worklist; do not rewrite yet except strings that are plainly wrong.
- Perf baseline: cold start, open 500-block project, pan/zoom frame time at 1,000 blocks (generate a fixture project programmatically), export largest example, installer size, idle RAM. Record in BENCHMARKS.md as the v5 baseline v6 must not regress >10%.
- Build harnesses (they stay in CI for all of v6): (a) canvas-share measurement test reporting % per viewport/locale; (b) DOM text-layout guard (no short label >3 lines, no prose element <2ch wide with >4 chars); (c) screenshot matrix runner fa/en x light/dark x widths {1024,1280,1440}. They may FAIL on current UI — that is the point — but they must run in CI and report numbers; mark expected-fail explicitly with the stage that will fix each.
- Verify DatabaseDesigner current state end to end once (visual schema -> export -> migrations run -> bot starts) and record evidence; v6 must keep this green.

## Contract
requires: v5.0.0 tree, CI green on HEAD before starting (else fix/report first).
ensures: baseline screenshots + audit lists + perf numbers committed; three harnesses run in CI with honest pass/fail; no user-facing behaviour changed in this stage.
Property tests: harness self-tests (synthetic vertical-letter fixture is caught; synthetic 90% canvas passes, 70% fails).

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
