# BotForge Studio v6 — Auto-Continue Protocol (stages 60-69)

You are the building agent on app-01. Muse supervises and writes docs only;
you do all programming. Thinking level High. Model
tokenrouter-free/deepseek-v4.1-flash-1214-free#high when selectable.

## Loop (repeat until stage 69 Release 6.0.0 is verified)
1. Read AGENTS.md, docs/90-v6-mega-plan.md, this file, prompts/master-prompt-v6.md,
   and the current stage file docs/stages/stage-NN.md. Use the skills named there.
2. Verify before building: `gh auth status`, `git remote -v`, `git status`,
   CI state on HEAD. Repo khiyarusa/botforge-studio is PRIVATE: never change
   visibility, never delete, never mirror publicly.
3. Work the earliest incomplete stage only. Small steps, short reasoning,
   act instead of long thinking. Commit + push frequently inside the stage.
4. Run targeted tests locally (weak 2 GB server); heavy/full matrix on
   GitHub Actions. Watch CI after every push (`gh run watch` / `gh run view`).
5. Red CI: read the failure log in the same run, fix first, push, re-check.
   Never start the next stage on red CI. Never force-push over evidence.
6. Stage done ONLY with pushed commit(s) + green CI on HEAD + PROGRESS.md
   evidence (SHAs + CI run URLs + screenshots/numbers the stage names).
   Then immediately continue to the next stage without waiting for approval.
7. Every 5 stages, write a short milestone summary in PROGRESS.md.

## Stop only for
- A real blocker you cannot solve (missing secret/account/owner decision),
- an irreversible choice not covered by the docs,
- completion of stage 69 with Release 6.0.0 verified.
Write the blocker plainly in PROGRESS.md and BUGLOG.md, then stop. Otherwise keep going.

## Stuck rule
One bug >20 minutes: log what you tried in BUGLOG.md, move to the next
independent task in the stage, return later. Never loop silently, never sit
thinking without tool calls. If context is compacted, re-read the stage file
and PROGRESS.md tail and continue from evidence, not memory.

## Quality gates that never bend
- Canvas >=85% of editing area (automated gate, fa+en) from stage 61 on.
- No vertical-letter text (DOM guard + screenshot matrix) from stage 64 on.
- Beginner screens max 3 choices; plain human fa/en copy; ban-list gate from stage 65 on.
- fa RTL + en LTR, light/dark, reduced motion, keyboard path in every UI change.
- DatabaseDesigner visual schema -> export -> migrations -> bot runs, CI-proven.
- requires/ensures contracts + property tests at touched core boundaries.
- Perf budgets CI-enforced; no silent loosening. No literal secrets. No telemetry.
- Creator corner exactly `Amin · Telegram @mozrd`, small, end of About only.
