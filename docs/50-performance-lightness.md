# Stage 45 — Performance & Lightness

## What shipped
- **Lazy secondary views:** Learn, Community and Examples are split with `React.lazy` + `Suspense` out of the entry chunk and fetched on idle after first paint; a localized "Getting ready…" fallback prevents blank frames.
- **Deferred startup work:** scheduled backups run through `scheduleIdleTask` (`requestIdleCallback` with timeout fallback) instead of blocking first render.
- **V4 performance budgets:** `v4/performance.ts` defines cold start <2s, project open <1s, idle RAM <180MB, installer <15MB, 60fps frame, bundle caps. `quality/performance-v4.test.ts` measures 500-block project open, 1000-block validation and 500-block snapshot diff and writes `docs/bench/v4-performance-report.json` (measured: 6.24ms / 22.07ms / 5.47ms).
- **CI gate:** `scripts/bench/check_v4_performance.mjs` verifies the measured report plus dist entry/total JS gzip budgets and requires at least 6 JS chunks (proving lazy splits); added to `.github/workflows/ci.yml` and `docs/templates/ci.yml`.
- Existing frontend budget script remains enforced; installer target remains well below 15 MB.

## Verification
- `vitest run src/quality/performance-v4.test.ts` 2/2 green; report within budget.
- Lazy views regression tests updated to await suspended views: `App.test.tsx`, `LearningFlow.test.tsx` green.
- `tsc --noEmit`, prettier, eslint clean on changed files.
