# Stage 43 — Export Clarity

## Goal
Exports a beginner understands. Every file explained, one click to run.

## Tasks
- [ ] Plain-language export wizard: 'What do you want?' (run on my PC / put online / give to a developer) instead of framework names first
- [ ] Generated README in export folder (EN+FA): what each file is, how to run in 3 steps, how to stop, where the token goes, common errors
- [ ] One-click Run from inside BotForge for exported bot (bundled/runtime auto-install, no terminal shown to beginner)
- [ ] Export preview tree with per-file plain explanation on hover/click; hide generated internals in an 'advanced files' fold
- [ ] Pre-export checklist validator: token present, handlers reachable, no orphan blocks — fix-it buttons, not error codes
- [ ] Verify all three export targets actually run from a clean machine profile in CI; fix every weird/incomprehensible output found in stage 40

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
