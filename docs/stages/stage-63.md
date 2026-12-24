# Stage 63 — BotForge motion & identity system

Skills to use: motion-identity, cute-ux-guardian (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Make it lively and animated — BotForge's own identity, explicitly not a Pythonia copy.
- Motion language doc (docs/92-motion-identity.md): principles (motion = what changed), durations (chrome <=240ms), easings/springs, where motion is forbidden (text reading areas, error text). Own shapes/radius/shadow/icon refinements; extend existing block-family palette.
- Implement: block land spring-settle, wire draw-on-connect, valid-target glow/dim-invalid, Run-ready single pulse, success spark at the block that worked in simulator, panel slide/fade, sidebar help crossfade, home entrance stagger (once, subtle), tutorial highlight glide. All interruptible; none blocks input.
- Reduced motion: OS prefers-reduced-motion + in-app toggle disable travel/spring everywhere including canvas; state changes remain instantly visible. Test both.
- Performance: animations on compositor-friendly properties only; no layout thrash; frame budget from stage 60 not regressed (bench evidence).
- Identity check: write in PROGRESS what is deliberately different from Pythonia v6 (palette, shapes, motion, layout) with screenshots; if it could be mistaken for Pythonia, redo.

## Contract
requires: stages 61-62 layout stable.
ensures: reduced-motion walkthrough passes; animation never delays a click result; identity note + screenshots committed.
Property tests: motion settings state machine (on/reduced/off) total and persisted; no animation leaves an element in a non-final state after interruption (fast-check over interrupt timings).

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
