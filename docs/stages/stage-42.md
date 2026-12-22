# Stage 42 — Proper Tutorials

## Goal
Interactive step-by-step quests. First working bot in under 5 minutes, guaranteed.

## Tasks
- [ ] Quest system: spotlight highlighting, animated pointer, check-my-work validation after each step, skip/back/replay, progress saved
- [ ] Quest 1 'Your first bot in 5 minutes': create, add /start reply, test in simulator, export — timed acceptance test
- [ ] Quest series: buttons & menus, saving user data, shop/payments basics, groups, channels, games, going live/deploy
- [ ] Every block family gets a 60-second micro-lesson with a try-it sandbox
- [ ] Tutorials fully bilingual EN/FA with RTL correctness; works offline; reduced-motion respected
- [ ] Stuck detection: if user idle/wrong 3 times, offer hint, then show-me animation, then do-it-for-me with explanation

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
