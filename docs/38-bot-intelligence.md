# Stage 31 — Bot Intelligence (v3)

Stage 31 adds visual AI and conversation-memory building blocks on top of the
existing AI chat/summarize/translate/classify blocks, with local fallbacks,
`.env`-only credentials, per-process cost caps and mocked tests. The toolbox
now has **127 blocks**.

## 1. New blocks

| Block | Purpose |
| --- | --- |
| `ai_rag_answer` | Retrieves matching rows from bot tables prefixed `rag:` or `doc:` using simple token overlap (top `max_chunks`, 1–10), asks the AI to answer using only those rows, and falls back to the best stored snippet (or "I could not find that yet.") when AI is offline or no key is set. |
| `ai_moderate` | Local moderation check against comma-separated `blocked_words` (default `spam, scam, insult`). Sets `api_ok` true/false and `api_response` `allow`/`block`; blocked messages set `api_error`. |
| `ai_intent` | Lightweight intent match against `intents` (default `greeting, help, buy`) with built-in English/Persian keywords and custom-label fallback; sets `api_response` to the intent or `other`. |
| `memory_save` | Stores text in bot tables under `memory:<user_id>:<key>` for the current user. |
| `memory_recall` | Text value block reading `memory:<user_id>:<key>` or returning the fallback text. |

All blocks have EN/FA names, descriptions, sentences and defaults, docs entries
in `docs/03-block-catalog.md`, tutorial snippets in
`fixtures/tutorials/stage31-snippets.json` and learning coverage tests.

## 2. Memory designer & visual flow

- **AI memory designer** (`AiMemoryDialog`, editor toolbar sparkles button):
  pick a short key (`A-Z`, `a-z`, `0-9`, `_`, 2–40 chars) and fallback text,
  then **Add remember block** inserts a `memory_save` connected to a default
  `text_literal`, and **Add recall block** inserts `memory_recall` with the
  key/fallback fields filled. The dialog lists memory keys already used in the
  project and explains the `memory:<user>:<key>` storage rule.
- Keys are per user and stored in bot tables; the dialog reminds users never to
  store passwords or tokens. No chat content is sent anywhere for moderation or
  intent (both are local).

## 3. Credentials, cost caps and offline behavior

- Only `.env` variables are read: `BOTFORGE_AI_API_KEY`, optionally
  `BOTFORGE_AI_BASE_URL`, plus **`BOTFORGE_AI_MAX_CALLS`** (default **40** per
  process). No key is stored in blocks, project files, exports, logs or
  localStorage.
- Every generated runtime (Python/TypeScript/Rust) increments an AI call
  counter before HTTP; once the cap is reached it returns the block's fallback
  and sets `api_error = "AI call cap reached. Try again later."` without making a
  network request. Offline/no-key behavior keeps the local fallbacks
  (`ai_rag_answer` snippet, `ai_intent`, `ai_moderate`) working.
- `.env.example` in generated projects lists the existing AI variables; the
  simulator mocks AI answers deterministically and never calls the network.

## 4. Export parity & tests

- **Simulator:** tests cover memory save/recall per user, fallback before save,
  intent detection, local moderation and RAG table retrieval with simulated AI.
- **Python generator behavior test:** exports `fixtures/ir/stage31-ai.json`,
  runs generated `Logic` for `/remember`, `/hello`, `/intent`, `/moderate`,
  `/rag` (no key fallback) and verifies `BOTFORGE_AI_MAX_CALLS=1` allows one
  mocked call then returns the cap error; cost cap regression added.
- **TypeScript/Rust generator tests:** verify all helpers/markers compile;
  local fixture exports were typechecked with `tsc --noEmit` (9 tests passed),
  compiled and tested with `cargo test --locked` (8 tests passed), and checked
  with the capability matrix including `fixtures/ir/stage31-ai.json`.
- **Bug fixed:** BL-023 (Rust codegen generated invalid quoting/temporary for
  `memory_recall`/`memory_save`; fixed and covered by the new generator test and
  local `cargo test --locked` check).
- **UI tests:** `Stage31AiMemory.test.tsx` (validation, add remember/recall,
  EN/FA, toolbar integration adds 3 blocks); axe scans the memory dialog
  (18 screens total, 0 serious/critical); screenshots 54 PNG including
  `en-ai-memory` and `fa-ai-memory`.
- **Budgets:** 5 chunks, entry 152,801 B gzip, total JS 490,953 B gzip, CSS
  22,689 B gzip, largest raw 829,304 B — all under stage 19 budgets.
