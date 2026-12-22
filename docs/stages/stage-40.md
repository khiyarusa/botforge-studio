# Stage 40 — Deep Audit & Bug Hunt

## Goal
Find every real problem before changing anything. The owner tested v3.0.0: powerful but too complex, tutorials insufficient, many bugs, exports incomprehensible. Reproduce, catalogue, prioritise.

## Tasks
- [ ] Full manual walkthrough of every screen/flow as a zero-knowledge user; log every confusion point with screenshot refs
- [ ] Automated bug hunt: fuzz project IR, malformed imports, huge projects, RTL/Persian text, offline, low-RAM, corrupted saves, undo/redo stress
- [ ] Export audit: generate every export target (Python aiogram, TypeScript grammY, Rust teloxide) from 10 sample bots; run each; record every failure and every unexplained file
- [ ] Complexity audit: count visible controls per screen, jargon terms, clicks-to-first-bot; set reduction targets
- [ ] Produce docs/72-v4-audit-report.md with severity-ranked bug list (P0 crash/data-loss, P1 broken flow, P2 confusion, P3 polish), each with repro steps
- [ ] Fix only P0 crash/data-loss bugs found; everything else scheduled into stages 41-48

## Acceptance criteria
- Every task above demonstrably done (tests/screenshots/CI evidence in PROGRESS.md).
- A zero-knowledge user can complete the flows touched by this stage without outside help.
- No regression in existing features; beginner mode remains the default.

## Edge cases & probable bugs to guard
- Persian/RTL text in every new/changed UI string; mixed EN/FA, numbers, emoji in bot names/messages.
- Old projects (v1/v2/v3) must open and behave identically; never silently drop blocks/data.
- Low-end Windows 10/11, 2 GB free RAM, offline, no admin rights, antivirus locking files.
- Huge projects (1000+ blocks), deep nesting, circular references, duplicate names.
- Token/secret handling: never log, never export into shared templates, mask in UI.
- Undo/redo, autosave and crash recovery must never lose user work.
- Beginner mode hides, never deletes: switching modes is lossless and instant.

## Quality gates (all must pass before next stage)
- TypeScript + Rust test suites green; new behaviour has tests.
- CI green on GitHub Actions (heavy builds there, not on the small server).
- Lint/format clean; no new warnings without documented reason.
- Manual smoke: create bot -> simulate -> export -> run exported bot.
- PROGRESS.md updated with evidence (commit, CI run, what was verified).
- Commit and push after this stage. Continuous autonomous mode: proceed to the next stage without waiting for approval. Stop only on a real blocker, needed secret/account, irreversible choice, or completion.
