# Stage 68 — Contracts, property tests, accessibility & security hardening

Skills to use: contract-property-tester, accessibility-checker, security-auditor, bug-hunter (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Make v6 hard to break and usable by everyone.
- Contracts sweep: requires/ensures doc comments + cheap debug assertions at core boundaries (IR, codegen, migration, layout, panel state, text measure, export, database designer). TS contract helper at module boundaries; Rust debug_assert + docs.
- Property suite consolidation: round-trip parse/print, migration v1-v5->v6 preserves blocks/connections, undo/redo full-cycle identity, layout canvas-share, text-layout random strings, schema->migration exactness, determinism. CI runs them with fixed seeds + nightly-style larger run if CI time allows; failing seeds saved to regression corpus.
- Accessibility deep pass: keyboard-only full walkthrough (open, add, connect, edit, run, export, panels, problems), focus order fa+en, contrast AA audit, colour-not-only-signal, screen-reader labels + canvas list alternative, reduced-motion re-check. Record walkthrough evidence.
- Security/privacy sweep: token handling, CSP, no secrets in logs/screenshots/exports, dependency audit, offline core flows verified with network disabled in test.
- Full bug sweep: BUGLOG open items triaged; cheat sweep for TODO/FIXME/placeholder UI/dead buttons (every clickable does something real or is removed).

## Contract
requires: stages 60-67 feature-complete.
ensures: property suite green in CI; a11y walkthrough evidence; security sweep notes; zero dead buttons (automated click-through of main screens where feasible).
Property tests: the consolidated suite itself is the deliverable; mutation spot-check: deliberately break one invariant locally, confirm a property test catches it, revert, note in PROGRESS.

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
