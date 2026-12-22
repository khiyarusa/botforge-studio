# Stage 41 — Radical Simplification

## Goal
Beginner mode is the default. A person who has never programmed must understand the first screen in 10 seconds.

## Tasks
- [ ] Progressive disclosure: hide advanced panels/blocks behind a clear 'Advanced' toggle; beginner palette shows only essential block families
- [ ] Three modes: Beginner (default), Creator, Pro — remembered per user, switchable anytime, no feature ever deleted, only hidden
- [ ] Plain-language rename pass: every label, tooltip, menu item rewritten without jargon (EN + FA); glossary tooltips for unavoidable terms
- [ ] One primary action per screen; declutter toolbars; sensible defaults everywhere so a bot works with zero configuration
- [ ] Home screen redesign: 'Make a bot' big button, recent projects, templates, continue tutorial — nothing else competing
- [ ] Settings reduced to essentials in beginner mode; dangerous options require confirmation with plain explanation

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
