# Stage 44 — Bug Fixing Sweep I — Core Flows

## Goal
Fix every P0/P1 from the audit in core flows: create, edit, save, simulate, export.

## Tasks
- [ ] Work the audit list top-down; each fix gets a regression test
- [ ] Save/load integrity: autosave, crash recovery, version migration from v1/v2/v3 projects, backup restore
- [ ] Block editor: snapping, drag, copy/paste, undo/redo, search, zoom — no lost blocks, no phantom connections
- [ ] Simulator fidelity: mock Telegram matches real behaviour for tested flows
- [ ] Database designer and game blocks core flows verified end-to-end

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
