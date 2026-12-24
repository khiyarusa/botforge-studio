# v6 Stage 66 — Beginner flow and DatabaseDesigner verification

## Max-3 audit (primary choices at first encounter)

| Screen | Primary choices | Secondary depth | Evidence |
|---|---|---|---|
| Home | 3 (Make a bot, Continue, Learn) | More choices / First 10 minutes / Templates / Examples behind one disclosure | `scripts/v6/beginner_flow.mjs`: `homeChoices=3` EN+FA |
| New project intents | 3 goal cards (Shop, Group, Quiz) | Booking, Channel, Game under “More bot types / گونه‌های دیگر ربات” details | `visibleGoals=3`, `allGoals=6` EN+FA |
| Empty editor | 1 sentence + 1 button (“Add your first block”) | Toolbox/rail/panels | existing editor empty screenshot |
| Templates / Examples from home | ≤2 clicks | home “More choices” then Templates/Examples | `beginner_flow.mjs` asserts both entries visible after one disclosure and opens them (2 clicks) |

- Timed unaided first working bot (`/shop` in the first start goal → simulator reply “Choose an item:”): EN **7.9 s**, FA **4.0 s** (target ≤180 s), recorded in `docs/bench/v6-beginner-flow.json`.
- Tutorial/sidebar stays contextual: stage 62 sidebar shows current lesson step/tip/progress, skippable/resumable; property test `quality/v6-beginner.test.tsx` runs random navigation next/back/skip/exit over every lesson, quest and gallery tour and rejects empty tours with a contract error.

## DatabaseDesigner end-to-end

- `scripts/v6/database_e2e.mjs` builds a `notes` table visually (add table, default columns, apply), asserts stored IR includes tables + migration, and checks the visual score-game template database.
- Expanded to verify all three exported fixtures (`python`, `typescript`, `rust` score-game): identical three migration files, exact tables/columns `data_items`/`players (id, name, score)` plus `ALTER TABLE players ADD COLUMN note TEXT`, migration test present, and fake-Telegram tests present. CI runs the generated test suites in their language jobs (`Python unittest`, `TypeScript node:test`, `Rust cargo test` with `FakeTelegramTransport`) and now runs the e2e script itself in the Node job.
- Random schema property (`quality/v6-database-property.test.ts`): 80 random visual schemas → `applySchemaChange` creates exact table/column names and one `create_table` op per table.
- Screenshots fa/en: `docs/screenshots/v6-text-layout/{en,fa}-light-1024-t100-database.png`.
- Evidence report: `docs/bench/v6-database-e2e.json` (`ok: true`, four steps). No hand-written SQL in the visual flow.
