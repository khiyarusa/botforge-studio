# Stage 67 — Rust/fast paths + weak-system performance

Skills to use: performance-optimizer, architecture-guardian (in `.opencode/skills/`).
Read `docs/90-v6-mega-plan.md` and `docs/91-auto-continue-v6.md` first.

## Work
Profile first, then make the hot paths fast; weak systems are the target.
- Re-run stage-60 benches on v6 UI; publish deltas in BENCHMARKS.md. Budgets: no >10% regression vs v5 baseline anywhere; improve canvas frame time (1,000 blocks pan/zoom) and cold start; tighten CI budget gates to the new numbers.
- Canvas: viewport culling/virtualisation, block render memoisation, wire layer optimisation; measure frame time in CI bench (headless) + record manual weak-laptop notes if available.
- Rust where profiling says it pays: IR validation, codegen, layout/text-measure hot spots, journal/file IO. Identical contracts, deterministic output preserved (golden hashes unchanged or explained). Do not rewrite working TS for fashion.
- Bundle/installer size audit: remove dead code/deps, lazy-load panels (database, deploy, tutorials) so first paint is light; justify any remaining heavy dep in DECISIONS.md.
- Memory: idle RAM and 1,000-block project RAM recorded; fix leaks found by open/close-project loop test.

## Contract
requires: stage 60 baseline numbers.
ensures: budget gates green at tightened values; BENCHMARKS.md updated with before/after; deterministic export goldens intact.
Property tests: codegen determinism (same IR -> byte-identical export) over generated IRs; culling correctness (visible set = brute-force visible set) over random viewports/block layouts.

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
