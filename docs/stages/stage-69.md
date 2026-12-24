# Stage 69 — Release 6.0.0 — real-artifact verification

Skills to use: release-manager, visual-qa-screenshots (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Ship only what was verified in the real artifact, not the agent's claim.
- Version bump everywhere aligned (app, crates, packages, installer); fa+en release notes in human plain copy (stage-65 rules), migration guide v5->v6, updated README fa/en screenshots of the real v6 shell.
- Build installer + artifacts in GitHub Actions; checksums published; signing status stated honestly (unsigned is acceptable only if stated plainly, as in v5).
- Real-artifact verification checklist executed and recorded: install/launch, home <=3 choices, canvas >=85% screenshot fa+en, add/connect/run a bot, DatabaseDesigner schema->export->migrations->bot runs, fa RTL + en LTR, reduced motion, keyboard-only path, creator corner in About, open a v5 project. Screenshots committed.
- Publish Release 6.0.0 in the PRIVATE repo (never change visibility). Tag v6.0.0. PROGRESS final summary: every stage 60-69 with SHAs + CI URLs, budget table, known limits stated honestly.
- Clean tree: no TODO placeholders in shipped UI, BUGLOG honest, DECISIONS updated.

## Contract
requires: stage 68 green; CI green on HEAD.
ensures: Release 6.0.0 exists with installer+checksums+notes; verification checklist evidence in PROGRESS; repo still private.
Property tests: full suite green on the release commit (link the run).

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
