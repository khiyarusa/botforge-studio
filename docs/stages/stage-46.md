# Stage 46 — UX Polish & Tidy Design System

## Goal
Clean, tidy, precise, clay/play-dough feel. Consistent everywhere.

## Tasks
- [ ] Design tokens audit: spacing scale, radii, shadows, pastel families — one source of truth, no one-off styles
- [ ] Every screen passes tidy checklist: alignment grid, consistent headers/footers, empty states with guidance, loading states
- [ ] Block snapping feel: magnetic snap, spring settle, sound optional/off by default, haptic-like visual feedback
- [ ] Icons + labels together (never icon-only for beginners); minimum touch/click targets; focus states visible
- [ ] Dark/light themes both polished; Persian RTL mirror correctness on every screen
- [ ] Screenshot review pack committed for owner visual check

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
