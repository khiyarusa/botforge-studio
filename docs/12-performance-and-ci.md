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

> Note: the CI workflow template lives in docs/templates/ci.yml because the GitHub App used for the initial push lacks workflow permission. The owner or agent with workflow permission should move it to .github/workflows/ci.yml in stage 00.
