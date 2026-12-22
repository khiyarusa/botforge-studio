# Stage 34 — Channels & Groups Pro (v3)

Stage 34 adds an operations workspace for channels and groups: anti-spam,
captcha welcome flows, scheduled posts, polls/quizzes and channel statistics.

## 1. Anti-spam and captcha welcome

- `channels/pro.ts` `checkAntiSpam` applies deterministic rules per user:
  blocked words, links (`http/https/t.me/www`), duplicate messages and a flood
  window (`floodWindowSeconds`, `maxMessages`) returning `allow/block/mute` with
  a plain reason; state keeps only per-user recent timestamps and last message.
- `createCaptcha`/`verifyCaptcha` generate a simple arithmetic challenge with
  2-minute expiry, one-time use and wrong/expired/used errors;
  `buildWelcomeFlow` composes captcha → rules → admin-approval steps.
- Persisted settings live in `botforge.channel-ops.v2` with safe defaults.

## 2. Scheduled posts, polls/quizzes and statistics

- `createScheduledPost` validates channel/text/date; `dueScheduledPosts` sorts
  due items; `publishDuePosts` marks due posts published atomically and returns
  published/remaining lists.
- `createQuizQuestion`/`gradeQuiz` validate 2–10 options, correct index and
  1–100 points; `summarizePoll` computes integer vote counts and 1-decimal
  percentages.
- `channelStats` computes member growth/percent, post count, average views,
  average reactions and engagement percent.

## 3. UI and exports

- `ChannelOpsDialog` (editor toolbar globe button, EN/FA): live anti-spam
  tester, captcha preview/verify, welcome flow builder, scheduled post composer
  + publish due, quiz builder/grader, poll summary and channel stats cards.
- Existing generated channel blocks (`send_channel_post`, `schedule_post`,
  `content_stats`, etc.) remain supported in Python/TypeScript/Rust; new
  fixture `fixtures/ir/stage34-channels.json` added to capability matrix.
- Tests: `channels/pro.test.ts` (4 tests) and `Stage34ChannelOps.test.tsx`
  (2 tests EN/FA). Total TS **345** (333 studio + 8 UI + 4 blocks); Rust 80.
- axe-core **21 screens** 0 serious/critical; **60 PNG** screenshots including
  `en-channel-ops` and `fa-channel-ops`. Budgets: 5 chunks, entry 162,508 B
  gzip, total JS 505,090 B gzip, CSS 22,870 B gzip, largest raw 829,304 B.
