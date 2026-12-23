# Stage 43 — Export Clarity

## What shipped
- **Plain-language export wizard:** `export/clarity.ts` offers three goals — Run on my computer / Put it online / Give to a developer — which choose language, transport, Docker and layout automatically instead of showing framework names first. Detailed options live in an "Advanced options" fold.
- **Beginner README + `.env.example`:** Every generated preview/save adds `README-BEGINNER.md` (English + Persian: what each file is, run in 3 steps, how to stop, where the token goes, common errors) and a safe `.env.example`.
- **Explained preview tree:** Each file shows a plain EN/FA explanation when clicked; helper/config/internal files are folded under "Advanced options".
- **Pre-export checklist:** Checks an event starter, reply block, connected blocks (no orphans), secret token accidentally inside project text, and project validity, with fix-it guidance buttons. Token detection rejects Telegram token-shaped strings so secrets never leak into exports.
- **One-click Run:** `run_export_runtime_check` Tauri command and "Run my bot" button check the needed runtime (python/node/cargo) and show a friendly message without a terminal; desktop-only fallback is explained.

## Verification
- `Stage43ExportClarity.test.tsx` (4 tests): goals/readme/partition, checklist incl. token leak, EN wizard/checklist/explained preview/run invoke, FA labels.
- `Stage21Export.test.tsx` still green.
- Rust `botforge-core` runtime-check test green; `cargo fmt --check` green.
- axe-core includes `en-export-wizard`.
