# Logic Engine Upgrade (Stage 24)

Stage 24 makes complex bot logic visual, safe and portable without adding code
bars. Every new block works in the simulator, Python (aiogram), TypeScript
(grammY) and Rust (teloxide) exports.

## Visual state machine designer

Open the toolbar state-machine button (group icon) in any project. Each state
has a name, a reply message (up to 120 characters), an optional variable/value
to set on entry, and transitions. Transitions can be triggered by:

- **Command** — e.g. `/help` (the leading `/` is added automatically).
- **Button** — e.g. `About`. States with two button transitions send
  `send_buttons`; states with three send `send_reply_keyboard`.
- **Text** — exact message match via `text_equals`.

Entering a state stores its 1-based index in the IR variable `__sm_state` and
runs the reply/variable blocks. Each transition is guarded by
`__sm_state == source state`, so transitions cannot fire from the wrong state.

Pressing **Compile to blocks** replaces the workspace with normal BotForge IR
blocks (and saves an undo snapshot). The project file stores the design as
`stateMachine` for later editing. The shared fixture
`fixtures/statemachine/welcome-flow.json` compiles to IR that behaves
identically to the hand-built block version in simulator conformance tests
(`apps/studio/src/statemachine/model.test.ts`).

## Error-handling blocks

- **`try_catch`** — runs `try` stack; on any runtime error saves the message and
  runs `catch` instead of crashing the update.
- **`retry_backoff`** — tries the stack 1–5 times with exponential virtual
  backoff (`base_ms × 2^attempt`). Re-raises the last error if all attempts
  fail.
- **`fallback_reply`** — only after a caught error, sends a kind fallback
  message and clears the error.
- **`dead_letter`** — appends `${payload}|${reason}` to
  `dead_letter:<n>` in tables/database for later inspection.

## Async and time travel

- **`delay_ms`** — waits in the runtime; in the simulator advances virtual time.
- **`schedule_job`** — queues `job:<n> = "<due_ms>|<payload>"` without blocking
  the reply.
- **`rate_limit`** — allows at most `limit` runs per `window_ms`, stored at
  `rate:<key> = "<count>:<since>"`.
- **`debounce`** — ignores repeated triggers for `key` until `window_ms` passes.
- **`per_user_lock`** — runs the stack only if this user is not already inside
  the lock; the lock is always released in `finally`.

The simulator panel adds a **Time travel** section: virtual clock readout in
milliseconds, `+1 second` and `+1 minute` controls, and the last caught error.
`runSimulation(..., { virtualTime })` also sets the clock directly for tests.
`retry_backoff`, `delay_ms` and `schedule_job` record virtual timestamps in
simulation steps.

## Testing blocks and scenario runner

- **`assert_condition`** — requires the condition to be true; otherwise raises
  `"<label> failed"` (caught by try/catch/retry, or reported in simulator
  errors).
- The studio scenario panel now supports expected errors
  (`expectError`), optional button payloads (`button`) for click flows, and
  **Run all scenarios** with a pass/fail summary. Scenario files round-trip
  both optional fields.
- Every export ships behavior tests next to the bot code
  (`tests/test_bot.py`, `tests/bot.test.ts`, `tests/bot.rs`) using a fake
  Telegram transport; generated tests include stage-24 block events too.

## Data-validation blocks and toolbox

- **`regex_matches`** — regex match, invalid patterns safely return false.
- **`text_sanitize`** — modes: `trim`, `lower`, `upper`, `digits`, `alnum`,
  `strip_html`.
- **`text_mask`** — masks `email` (`m***@example.com`), `phone` (last 2 digits
  visible) or `card` (last 4 digits visible) before replying.
- The toolbar **Validation toolbox** (check icon) is live: choose a regex preset
  (digits, email, username, phone, HTTPS URL or custom), edit a sample to see
  match/no-match immediately; preview sanitizer output and masked email/phone/
  card data side by side.

## Tutorial snippets (EN / FA)

The shared snippet fixture `fixtures/tutorials/stage24-snippets.json` carries
EN and FA tutorial snippets for all 13 blocks. Every block also has EN/FA
name, description, sentence, block explanation and a block-catalog example.
Examples:

| Block | EN snippet | FA snippet |
| --- | --- | --- |
| `try_catch` | try { send } catch { fallback_reply } | تلاش { ارسال } جبران { جواب جایگزین } |
| `retry_backoff` | retry up to 3 times, waiting 10 ms first | تا ۳ بار تلاش کن، شروع با ۱۰ میلی‌ثانیه |
| `schedule_job` | after 1000 ms schedule job 'digest' | بعد از ۱۰۰۰ میلی‌ثانیه کار «خلاصه» را زمان‌بندی کن |
| `assert_condition` | assert condition — digits only | بررسی شرط — فقط رقم |
| `text_mask` | mask 'mina@example.com' as email | متن ایمیل را مخفی کن |

## Export parity

- Rust IR schema `block_spec` and `ALL_BLOCK_TYPES` cover all 117 block types.
- All three generators support every new block; Python behavior test
  (`crates/codegen-python/tests/generator.rs`), TypeScript and Rust generator
  tests use `fixtures/ir/stage24-logic.json`. Generated TypeScript typechecks
  under strict mode and generated Rust passes `cargo clippy -- -D warnings`.
- Python generated behavior script asserts fallback/dead-letter, retry recovery,
  async blocks and validation outputs; generated unit tests pass in all three
  languages.
