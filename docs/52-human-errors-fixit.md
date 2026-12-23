# Stage 47 — Human Error Messages + Fix-It

## What shipped
- **Fix-it engine (`v4/errors.ts`):** plain repair for missing event (adds `/start` + localized welcome message), disconnected stacks (attaches to existing event chain or creates a new event), empty/missing fields (valid defaults/dropdown first choice), missing inputs (adds text/number literal), and secret-in-block (masks token-shaped strings). Every repair returns a fresh IR and is covered by `repairProjectIr`.
- **Validation panel:** adds `Fix it` button per repairable diagnostic (wired in EditorView to apply to Blockly workspace, undo snapshot, autosave, toast "Fixed for you!") and gentle non-blocking inline hints (no blocks, no start event, token leak) outside the error list.
- **Support logs & Pro-only log viewer:** `v4/support.ts` redacts Telegram/API tokens and keys, caps logs at 100, builds a shareable summary. Advanced panel shows "Copy details for support" for everyone; recent log list + clear appear only in Pro mode.
- **Crash dialog:** friendly ErrorBoundary screen now includes autosave reassurance, "Copy details for support" (copied confirmation, secrets redacted) alongside download bug bundle and reload.
- **Bilingual:** new EN/FA strings for fix/repaired and support/log labels.

## Verification
- `Stage47HumanErrors.test.tsx` (4 tests): all repairs, Fix-it button EN/FA, hints, redaction/pro-only logs/summary, crash dialog copy button.
- Existing `Stage21Settings.test.tsx` and `errors.test.tsx` green; `tsc --noEmit`, eslint, prettier clean on changed files.
