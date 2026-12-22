# Performance, optimization and CI

## Budgets (measured, published in BENCHMARKS.md)
- Cold start under 1.5 s on a modest Windows laptop; installer as small as Tauri + WebView2 allows.
- Editor stays at 60 fps with 5,000 blocks: virtualized canvas, lazy block packs, incremental validation, debounced autosave.
- Export of a large project in seconds: incremental IR compilation, content-hash caching, parallel generators in the Rust core.
- Generated bots: low idle memory, connection pooling, batched sends respecting Telegram flood limits.

## Low-RAM development strategy
- Dev server: 2 GB RAM / 2 cores. It edits, runs light tests and orchestrates; it does not do heavy builds.
- GitHub Actions does Windows/macOS/Linux builds, full test matrices, benchmarks and releases, with cargo + pnpm caching and sccache.
- Workflows: ci (format/lint/typecheck/test), windows-build, release (NSIS installer + auto-update metadata), benchmark (trend tracking), security (dependency audit, secret scanning, SBOM).
- A self-hosted runner is optional later; the project must never depend on the small server being awake.

> Note: the CI workflow template lives in docs/templates/ci.yml and is kept in sync with `.github/workflows/ci.yml`. In stage 00 the real workflows were added: `.github/workflows/ci.yml` and `.github/workflows/windows-build.yml`.

## Stage 12 measured budgets and trend
- Numbers and trend (stage 02/05/06 → stage 12) live in `BENCHMARKS.md`. Current measured budgets on the 2-core/2 GB dev server: 5,000-block load 409.9 ms (< 5 s budget), save 56.1 ms (< 3 s), `.botforge` round-trip 34.0 ms (< 4 s), 20,000 typed socket checks 117.0 ms (< 1.5 s), welcome export CLI mean 7.5–11.3 ms for 15 files, generated bot startup median Python 118.6 ms / TypeScript 160.6 ms / Rust 3.2 ms.
- Reproduce export timings with `python3 scripts/bench/export_bench.py` after building generator binaries. Windows build artifact size is read from the latest Actions artifact metadata (2,371,047 bytes in stage 12).
- Fuzz tests run in normal `pnpm test` and `cargo test` (deterministic seeds; no extra dependency); they assert corrupted inputs always return structured errors and never crash.


## Stage 19 measured budgets and CI trend

- All stage 19 numbers are published in `BENCHMARKS.md` (frontend bundle split, 1,201-block incremental export CLI, 5,000/10,000-block editor headless timings, generated bot startup/memory, Redis queue/ops smoke, admin/health endpoint latency).
- Frontend bundle split (`manualChunks`: Blockly, React, locales) reduced the main entry from one ~1.45 MB JS file to a 320.7 KB entry (79.9 KB gzip) plus cached `blockly` 829.3 KB (215.6 KB gzip), `locales` 157.4 KB (46.3 KB gzip) and `react` 143.0 KB (45.7 KB gzip); total JS gzip is 389.4 KB under the 500 KB budget. CSS gzip 18.0 KB under the 35 KB budget.
- `node scripts/bench/check_frontend_budgets.mjs` runs in the CI frontend job after `pnpm build` and fails on budget regressions. The Rust CI job builds the generator CLIs and runs `python3 scripts/bench/export_bench.py --runs 5 --large --assert-budget`, publishing `benchmark-export.json` as a `benchmark-results` artifact.
- Rust core now caches export JSON by language + options + IR content hash (`clear_export_cache`, `export_cache_counters`); repeated exports of unchanged projects are instant hits and any project/options change misses and regenerates. Editors with 5,000 blocks stay around 410 ms load / 24 ms save (63 ms for 20,000 socket checks), and 10,000 blocks load in ~445 ms on the 2-core dev container.
- Generated bots can use Redis as a deduplicated update queue: `BOTFORGE_REDIS_URL` enables `SET NX EX` dedup + `RPUSH`/`LPOP` with 1–32 workers (`BOTFORGE_WORKERS`), pure RESP clients in Python/TypeScript/Rust (no driver dependency), and graceful fallback to direct handling when Redis is absent/unreachable. Docker compose templates include `redis:7-alpine` with healthcheck and `BOTFORGE_WORKERS=2`.

## Stage 21 — large-canvas budget and browser benchmark
- `scripts/bench/drag_benchmark.mjs` runs in Linux and Windows CI after build: seeds a 1,000-block project, verifies viewport culling (`hidden >= 800`), warms up two drags, then measures 3 × 180-frame real pointer drags and reports median/p90/p95 frame intervals plus pointermove handler time; it also loads a 5,000-block workspace and measures its drag/culling. Result targets the 60fps median (16.7ms at 60Hz) and fails if the median trial exceeds 17.5ms. Numbers are committed in `docs/bench/drag-benchmark.json` and summarized in `BENCHMARKS.md`.
- Viewport culling lives in `apps/studio/src/editor/canvas-feel.ts`: top-level stacks outside the current view + 520px margin (and beyond 80 top-level blocks) are set to `display:none`; sizes are cached in a WeakMap, culling runs synchronously before first paint after load and is debounced on drag end/wheel/pointerup/zoom/viewport events. This keeps DOM painting proportional to the visible area instead of total project size.
- Frontend budget after stage 21: total JS gzip 404,962 bytes (< 500KB), entry 93,239 bytes (< 200KB), CSS gzip 19,721 bytes (< 35KB), largest raw chunk 829,304 bytes (< 1.2MB).

## Stage 22 — tutorial growth without budget regression
- Adding three templates, the tutorial/quest registry, the gallery and the quest coach changed the built entry to **104,378 bytes gzip** (budget 200KB), total JS to **418,497 bytes gzip** (budget 500KB), CSS to **20,319 bytes gzip** (budget 35KB), still 5 chunks; `largestChunkRaw` remains 829,304 bytes. No stage19 performance budget regressed.
- Tutorial UI tests run in parallel EN/FA workers; each completes 6 lessons + 3 quests + 22 gallery tours. The timed browser quest walkthrough takes ~4–5 s total per locale on the 2-core dev server (see `BENCHMARKS.md`).

## Stage 23 — plugin SDK v2, CLI and importers within budgets
- Frontend bundle after stage 23: **5 chunks**, entry **117,407 bytes gzip** (< 200KB), total JS **435,083 bytes gzip** (< 500KB), CSS **20,735 bytes gzip** (< 35KB), largest raw chunk still 829,304 bytes (< 1.2MB). Added fflate 0.8.2 (MIT, 0 vulnerabilities) for bounded ZIP parsing.
- Screenshot matrix grew to **24** EN/FA light/dark screens including new-project/import/library and plugin/workspace UI. Headless CLI uses Vite SSR for validator/simulator/scenario tests and the compiled Rust core binary for byte-identical exports; tests are included in `pnpm test` and `cargo test --workspace`.

## Stage 24 — logic engine within budgets
- Frontend bundle after stage 24: **5 chunks**, entry **124,287 bytes gzip** (< 200KB), total JS **445,991 bytes gzip** (< 500KB), CSS **21,413 bytes gzip** (< 35KB), largest raw chunk 829,304 bytes (< 1.2MB); `check_frontend_budgets.mjs` passes.
- Tests: 261 TS (250 studio, 7 UI, 4 blocks; studio suite 62 files in 376.6s on the 2-core dev server) and 69 Rust; generated stage-24 TS/Rust exports typecheck and pass clippy locally; Python generated behavior script and unittest suite pass.
- Screenshots: 30 EN/FA light/dark images (9,296,440 bytes) including state-machine designer, validation toolbox and simulator time-travel screens; RTL/Persian assertions pass.
- Dependency: `fflate` upgraded to 0.8.3 to keep `pnpm audit` at 0 vulnerabilities.

## Stage 25 — conformance, load and supply-chain CI
- Conformance suite: 240 programs (2,460 blocks) identical across simulator + Python + TypeScript + Rust (`check_conformance_suite.mjs`); Python 243 / TypeScript 243 / Rust 242 generated tests pass locally.
- Load report (`docs/bench/load-report.json`): 10k updates in ~30ms Python / ~38ms TypeScript / ~14ms Rust with ~20.7MB / ~75.6MB / ~3.5MB peak RSS on the 2-core dev server; CI uploads `load-report.json` and enforces 10s/60s budgets for 1k/10k.
- Queue backpressure check with in-process RESP server passes in CI Python job; supply-chain checks + OSV scan (292 unique components across 36 SBOMs, 0 actionable) run in CI docs job.
- Frontend bundle unchanged (no UI code changed): entry 124,287 gzip, total JS 445,991 gzip, CSS 21,413 gzip, largest raw chunk 829,304; `check_frontend_budgets.mjs` stays green.

## Stage 26 — data, backup and analytics budgets
- Frontend bundle stays within all stage 19 budgets (entry ~130KB gzip class, total JS <500KB, CSS <35KB); new dialogs are code-split into the main app chunk. CI includes the automated encrypted restore drill step.

## Stage 27 — accessibility/i18n CI and budgets
- CI (Linux) now runs locale audit, plain-language audit, keyboard-only build, axe-core a11y scan and 46-screenshot suite (EN/FA/AR/ES/DE); artifacts include `a11y-report.json` and `keyboard-build-report.json`.
- Frontend budgets stay green after adding the keyboard panel and six-locale bundle: 5 chunks, entry 138,700 B gzip, total JS 472,023 B gzip, CSS 22,505 B gzip, largest raw 829,304 B.

## Stage 28 — community trust budgets and CI
- Frontend stays within budgets after trust dialogs/reviews/moderation: 5 chunks, entry 150,980 B gzip, total JS 487,690 B gzip, CSS 22,661 B gzip, largest raw 829,304 B.
- CI Linux runs the expanded 315-test TS suite, 17-screen axe scan (community included), 50-screenshot suite and keyboard-only build; Windows build/install stays green.

## Stage 31 — AI/memory budgets
- Frontend stays within budgets with 127 blocks and the AI memory dialog: 5 chunks, entry 152,801 B gzip, total JS 490,953 B gzip, CSS 22,689 B gzip, largest raw 829,304 B. CI includes the new simulator/Python behavior/TS/Rust codegen tests and axe scan of the memory dialog (18 screens).

