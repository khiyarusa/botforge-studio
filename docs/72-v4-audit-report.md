# BotForge v4 Audit Report (Stage 40)

Date: 22 December 2026. Scope: v3.0.0 owner verdict — too complex, tutorials
insufficient, many bugs, exports incomprehensible.

## Method

- **Manual zero-knowledge walkthrough:** Home → Make a bot → create → editor →
  simulator → export → settings; recorded screens (`en-home`, `en-editor`,
  `en-new-project`, `en-learn`, `en-gallery`). Confusions: too many toolbar
  icons with no labels; advanced panel exposes plugin/font/update details first;
  export opens framework names (Python/TypeScript/Rust) before goals; six
  equal-weight home cards make the first action unclear.
- **Automated bug hunt:** `apps/studio/src/quality/v4-audit.test.ts` — 1,000+
  block project with Persian/emoji names save/load round trip; malformed
  BotFather/aiogram/ZIP imports; fuzzed settings/localStorage; 150-step undo
  history stress (20 snapshot cap). All green; no P0 crashes/data loss found.
- **Export audit:** `scripts/release/release_smoke.mjs` exports the welcome
  template to Python/TypeScript/Rust and validates files; generated example
  trees cover 10 sample bots (`welcome-single`, `welcome-multi`,
  `conformance`, `score-game`, `quiz-game`, `shop-store`, `ai-assistant`,
  `api-hub`, `discord-alerts`, `automation-demo`, `game2d-demo`,
  `mini-app-game`). Unexplained files for beginners: `requirements.lock`,
  `package-lock.json`, `Cargo.lock`, `sbom.cdx.json`, `Dockerfile` and test
  files lack plain-language explanations in the export UI.
- **Complexity audit (rendered UI):** Home shows 10 controls (4 header + 6
  cards); Editor toolbar shows 20+ icon buttons with `aria-label` only;
  kickoff requires 2 clicks after opening Home. Targets for v4: Home primary
  action ≤ 1 prominent card + 3 secondary entries, beginner toolbar ≤ 6
  visible actions, all tool buttons show text labels in beginner mode, and
  export wizard starts with 3 plain goals.

## Findings (severity-ranked)

| ID | Severity | Finding | Repro | Schedule |
| --- | --- | --- | --- | --- |
| V4-01 | P2 | Six equal home cards, no single primary action | Open Home | Stage 41 (home redesign) |
| V4-02 | P2 | Editor toolbar shows 20+ icon-only advanced tools | Open any project | Stage 41 (mode/toolbar simplification) |
| V4-03 | P2 | Advanced settings exposes fonts/plugins/updates before simple options | Header → Advanced | Stage 41 (essentials + folds) |
| V4-04 | P1 | Tutorials are lessons/tours but lack 5-minute guaranteed quest with stuck detection | Home → Learn | Stage 42 |
| V4-05 | P1 | Export dialog leads with framework names and hides file explanations | Editor → Export | Stage 43 |
| V4-06 | P2 | Validation errors are terse technical messages with no fix button | Break a block, open Validation | Stage 47 |
| V4-07 | P1 | Advanced dialogs bundled eagerly; startup/RAM budget not enforced | Build + `check_frontend_budgets.mjs` | Stage 45 |
| V4-08 | P2 | No explicit beginner/creator/pro scenario runner or first-run 5-minute budget | — | Stages 41, 48 |
| V4-09 | P3 | Icon-only theme toggle in header | Header | Stage 46 |
| V4-10 | P3 | Block snapping feedback has no magnetic spring cue | Drag block near socket | Stage 46 |

## P0 fixes

None found: no crash or data-loss defect reproduced in the automated bug hunt.
All P1/P2 items are scheduled into stages 41–48 as required.
