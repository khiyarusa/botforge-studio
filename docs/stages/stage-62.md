# Stage 62 — Floating/collapsible panels + contextual right sidebar

Skills to use: canvas-layout-guardian, cute-ux-guardian (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Everything that is not canvas becomes a panel; help moves into the right sidebar.
- Panel system: palette, inspector, simulator/debugger, DatabaseDesigner, export/deploy, search. Float above canvas, pin/collapse-to-rail, resize within limits, per-project remembered state, Esc closes topmost and refocuses canvas, only one unpinned panel open at a time by default. Default state keeps canvas >=85% (gate stays green).
- Right sidebar expanded (<=300px): contextual help for selected/hovered block (what it does, one tiny example, most common mistake, 'show me' highlight), current-step tip, tutorial progress, problems in plain words with click-to-jump-to-block. Help content fa+en for every block family at minimum; top 30 blocks individually.
- Palette redesign: search-first, categories collapsed by default, recent/favourite row, drag + click-to-add + keyboard add; max 3 suggested blocks for the current context at the top.
- Inspector: only fields that matter for the selected block, grouped, plain labels, inline validation in human words; advanced fields behind one disclosure.
- Panels never produce vertical-letter text (long labels, fa, 125% scale) — harness covers panel-open states.

## Contract
requires: stage 61 shell + gate green.
ensures: panel state persisted per project and restored; sidebar help correct for selection changes (tests); canvas gate still green in default state.
Property tests: any sequence of open/close/pin/resize ends in a valid layout (no overlap trap, focus always somewhere visible); help lookup total over all block types (no missing fa/en).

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
