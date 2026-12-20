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
