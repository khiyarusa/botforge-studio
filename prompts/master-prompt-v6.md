# Master Prompt — BotForge Studio v6 (stages 60-69)

Build BotForge Studio v6 in this repo (khiyarusa/botforge-studio, PRIVATE —
never change visibility or delete it). Baseline: v5.0.0 complete, stages
00-59 done. Owner order 2026-12-24: huge professional update, same direction
as the Pythonia v6 feedback but with BotForge's own identity.

Read first, in order: AGENTS.md, docs/90-v6-mega-plan.md,
docs/91-auto-continue-v6.md, then docs/stages/stage-60.md. Follow the
auto-continue protocol exactly: earliest incomplete stage, small steps,
short reasoning, commit+push often, heavy builds on GitHub Actions,
red CI fixed first in the same run, stage done only with pushed commits +
green CI + PROGRESS.md evidence, then continue without waiting.

Headline requirements (details in docs/90):
- Block canvas nearly full screen, VSCode-like: slim top bar, slim RIGHT
  sidebar with contextual tips/help, floating/collapsible panels,
  canvas >=85% of the editing area, measured by automated test, fa+en.
- Lively dynamic animated UI at least Pythonia v6 level, NOT a copy:
  BotForge's own identity, motion = what changed, reduced-motion complete.
- Spacious, tidy, beginner-clear; max 3 choices on beginner screens.
- Kill the vertical-letter text bug class; regression screenshot tests
  fa/en, RTL/LTR, widths and text scales; DOM text-layout guard in CI.
- Remove AI-sounding marketing copy everywhere; human plain fa/en;
  ban-list CI gate. Creator corner `Amin · Telegram @mozrd` small at the
  very end of About, nowhere else.
- Rattle-style requires/ensures contracts + property-based tests
  (proptest/fast-check), Rust/fast paths where profiling pays,
  weak-system budgets CI-enforced, accessibility incl. reduced motion.
- Visual DatabaseDesigner stays verified: schema -> export -> migrations
  -> bot runs, CI evidence, no hand-written SQL.

Verify GitHub auth/push first. Thinking High. Start stage 60 now.
