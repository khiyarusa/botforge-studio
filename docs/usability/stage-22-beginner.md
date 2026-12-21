# Stage 22 — Timed Beginner Quest Walkthrough

Acceptance for v2 stage 22 asks that a beginner reaches a working simulated bot in under 10 minutes. This script measures the complete “Make your bot say hello” quest in English and Persian, using the real built studio and the real simulator (no token, no network, no mocks).

## Run it

```bash
pnpm build
node scripts/usability/quest_walkthrough.mjs --out docs/usability/stage-22-beginner-report.json
```

The script fails if any step is missing, if the bot does not reply `/start`, if XP/badge progress is not persisted, if Persian is not RTL, or if either locale takes 10 minutes or more. CI runs `pnpm test:walkthrough:quest` (see `.github/workflows/ci.yml`) and the Windows workflow runs the same script and uploads artifacts.

## Steps measured

1. Home opens in the selected locale (EN or FA RTL).
2. **Learn** opens with the friendly quest map, XP bar and badge shelf visible.
3. Start the **Make your bot say hello** quest → a real Welcome template project opens with the quest coach.
4. The first info step points at the canvas, then Next moves to the action step and highlights the real simulator panel (`[data-tour="simulator"].tour-highlight`).
5. Type `/start`, press Send, then Run all in the real simulator; the bot replies with “Welcome! Pick an option.” and the coach automatically advances to the finish step.
6. Press **Finish and collect reward**; Learn opens with **30 XP**, the **Hello Star** badge earned and quest progress persisted in `botforge.quest-progress.v1`.

## Local result (2-core Linux dev server, Chromium 159 headless)

`docs/usability/stage-22-beginner-report.json`:

| Locale | Total (page open → reward) | Quest task (start click → reward) | Under 10 min? |
|---|---:|---:|---|
| English | 3.40 s | 1.22 s | ✅ |
| Persian (RTL) | 3.70 s | 1.51 s | ✅ |

This is an automated, repeatable timing of the critical path; it is not a substitute for a human usability trial, but it guards the beginner journey on every push and proves the sub-10-minute target with a wide margin.

## Every tutorial, not only this one

`TutorialsEN.test.tsx` and `TutorialsFA.test.tsx` drive **all** tutorial content end-to-end in the real UI in both languages: six guided lessons, three quests (including real simulator/canvas action steps) and all 22 example-gallery guided tours. Data tests also simulate every gallery/quest command against its template to ensure the expected reply exists before a learner ever sees it.

## Windows CI result

`docs/usability/stage-22-beginner-report-windows.json` — passed on GitHub Actions `windows-latest` (Chromium 161 headless, `win32`): EN 2.04 s total / 0.51 s quest task; FA RTL 1.98 s total / 0.50 s quest task. Both are well inside the 10-minute target; the Windows artifact also includes the stage21 drag benchmark evidence.
