# Stage 64 — Vertical-letter bug class eradication + screenshot regression

Skills to use: text-layout-regression, visual-qa-screenshots, i18n-rtl-checker (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Kill the whole class, then prove it stays dead.
- Fix every root cause found in stage 60 plus a fresh sweep: flex min-width:0, remove break-all/anywhere from prose, min-inline-size floors for labels/chips/rail/sidebar, no fixed px width on locale-text elements, logical properties for RTL, font-load measurement in Blockly fields/canvas labels, zoom/scale-factor relayout.
- Shared text-layout utilities in packages/ui; migrate components to them; delete per-component improvisations.
- CI guards: stylelint rule or grep gate forbidding word-break:break-all and writing-mode:vertical-* outside allowlist with comment; DOM text-layout guard from stage 60 becomes hard-fail.
- Screenshot regression suite: every main screen + panel-open states x fa/en x light/dark x widths {1024,1280,1440} x text scale {100%,125%} with long-string fixtures (longest fa/en labels, long project name, long block label, long error). Diffs fail CI; update snapshots only with a PROGRESS note explaining why.
- Fuzz the guard: property test generating random strings (fa/en/mixed/emoji/numbers) into label/chip/sidebar components at random widths; assert no vertical-letter rendering.

## Contract
requires: stage 60 root-cause list; stages 61-63 UI in place (fix the real new UI, not the old one).
ensures: full screenshot matrix green; guards hard-fail in CI; BUGLOG class entry closed with evidence links.
Property tests: random-string/width text-layout property above; locale corpus sweep (every fa/en string rendered in its tightest container passes the guard).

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
