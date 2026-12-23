# Stage 42 — Proper Tutorials

## What shipped
- **Quest system:** `apps/studio/src/v4/tutorials.ts` defines 8 bilingual quests (5-minute first bot, buttons, user data, shop, groups, channels, games, go live), per-step hints, saved progress (`botforge.v4quest.v1`), check-my-work validation, back/replay/skip, spotlight + animated pointer on the active step, and percentage progress.
- **First bot in 5 minutes:** create → answer /start → test in simulator → export, with timed acceptance covered by unit tests.
- **Stuck detection:** `nextStuckAction` escalates wrong attempts (and inactivity timer) from hint → show-me → do-it-for-me with explanation and one-click completion.
- **Micro-lessons:** every block family has a 60-second lesson with a try-it sandbox answer check (9 families).
- **Bilingual + offline + reduced motion:** EN/FA strings with RTL, all local, pointer animation disabled under reduced-motion and `data-reduced-motion`.
- **UI integration:** `V4QuestPanel` appears on the Learn screen; axe-core includes `en-learn-quests`.

## Verification
- `Stage42Tutorials.test.tsx` (4 tests): quest data, stick escalation, check/save/escalation flow, sandbox lessons, progress persistence reload, Persian rendering.
- Tests: `vitest run src/components/Stage42Tutorials.test.tsx` green.
- Lint/format/typecheck on changed files green; axe page added to CI.
