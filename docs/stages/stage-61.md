# Stage 61 — Full-screen canvas shell (VSCode-like, canvas >=85%)

Skills to use: canvas-layout-guardian (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Rebuild the editing shell around the canvas. This is the owner's headline request.
- Slim top bar <=44px: project name inline-edit, quiet save state, Run/Preview, Export, undo/redo, one overflow menu. Everything else leaves the top bar.
- Slim right rail (~48px collapsed): icons+labels for palette, help/tips, problems, simulator, database, export, settings. Rail stays on the physical RIGHT in both fa and en (owner order); inner content direction follows locale. Verify in screenshots both locales.
- Canvas fills the rest; default editing state canvas share >=85% at 1024x768, 1280x800, 1440x900, 1920x1080, fa+en, light+dark — stage-60 harness now passes and is a hard CI gate (remove expected-fail).
- Home screen also spacious/tidy: max 3 primary choices, recent projects quiet below, no card wall.
- Window behaviour: resize, maximise, Tauri scale factors 100/125/150% keep layout sane; no vertical-letter text at any tested width (harness guards).
- Keyboard: Tab order top bar -> rail -> canvas -> panels; visible focus; shortcuts for rail panels; Esc returns focus to canvas.
- Keep every v5 feature reachable (nothing deleted, only rehoused); update tutorials/onboarding pointers that referenced old chrome.

## Contract
requires: stage 60 harnesses in CI.
ensures: canvas-share gate green in fa+en; all v5 flows reachable from new shell (checklist in PROGRESS); .botforge v1-v5 projects open unchanged.
Property tests: for random viewport >=1024x640 and default panel state, canvas share >=85%; layout state machine never traps focus.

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
