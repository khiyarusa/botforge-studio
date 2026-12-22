# Stage 30 — Deep Audit & Hardening II (v3)

Stage 30 opens the v3 expansion with a repeatable deep audit, expanded fuzz and
property coverage, crash-safety proofs for every persisted subsystem, and CI
wiring for the nightly fuzz corpus and quality reports.

## 1. Deep audit script

`scripts/audit/deep_audit.mjs` runs offline and writes
`docs/bench/deep-audit-report.json` (CI `docs` job). It checks:

- **BUGLOG P0/P1 zero:** parses every `BL-*` row and fails if any item is not
  `fixed` or any critical/high item is open. Current: **22/22 fixed, 0 open**
  (critical 1, high 9, medium 10, low 2).
- **SBOM & lockfile inventory:** 36 CycloneDX 1.5 SBOMs, Python
  `requirements.lock`, 12 TypeScript `package-lock.json` (v3), 12 Rust
  `Cargo.lock` and 8 feature-matched lock templates.
- **Nightly fuzz wiring:** `.github/workflows/nightly-fuzz.yml` runs
  `BOTFORGE_FUZZ_ITERATIONS=100000` and includes the new stage-30 fuzz test.
- **Perf budget gates in CI:** frontend budgets (`check_frontend_budgets.mjs`)
  and export budgets remain required CI steps; current bundle numbers are
  published in `BENCHMARKS.md`.
- **Reports freshness:** a11y report (0 blocking across 17 screens),
  plain-language report (`ok: true`), keyboard build report, OSV scan report
  and release smoke report must exist.
- **Quality test inventory:** fuzz, fuzz-deep, fuzz-stage30, property and
  crash-safety tests must be present.

## 2. Expanded fuzz, property and crash-safety tests

`apps/studio/src/quality/fuzz-stage30.test.ts` (5 tests, deterministic seeds,
`BOTFORGE_STAGE30_FUZZ_ITERATIONS` default 400) covers:

- Mutated project files, templates, plugins and database payloads never throw
  unexpected errors (`ProjectFileError` / validation `Error` only); parsers and
  scanners always return a result.
- Hostile settings, profiles and onboarding values normalize into safe bounds
  (valid locale/theme/text/calendar/palette/channel values, bounded profile
  names/env values, onboarding step range).
- Corrupt JSON in every persisted localStorage key (settings, onboarding,
  projects, plugins, community items/ratings/reviews/moderation/blocked/
  rate-limit/trusted, bot profiles, backup schedule/snapshots) survives with
  safe defaults.
- Random review/rating operation sequences keep stars 1–5, text ≤280 chars,
  non-negative totals and average rating 0–5.
- Secret scrubbing always removes injected GitHub/OpenAI/token patterns and
  version comparison stays anti-symmetric/total.

Nightly workflow updated to include this suite; Rust IR fuzz and property tests
remain in the nightly and regular CI runs.

## 3. Crash safety & performance

- ErrorBoundary + central error catalog remain covered by `errors.test.tsx`;
  autosave journal/atomic writes unchanged (stage 20 guarantees preserved).
- Frontend budget gate remains 5 chunks, entry 150,980 B gzip, total JS 487,690
  B gzip, CSS 22,661 B gzip, largest raw 829,304 B — all under budgets.
- No new UI surfaces; EN/FA screenshots remain the 52-image suite. No quest or
  tutorial copy changes are needed for audit-only internals; docs updated in
  README/fa, CHANGELOG, DECISIONS, BENCHMARKS and PROGRESS.

## 4. Evidence

- `node scripts/audit/deep_audit.mjs --out docs/bench/deep-audit-report.json`
  → `ok: true` (all 9 checks).
- `pnpm --filter @botforge/studio exec vitest run src/quality/fuzz-stage30.test.ts`
  → 5 passed (local and CI).
- Existing Linux CI (format, lint, typecheck, full TS suite, build budgets,
  screenshots, axe, keyboard build, release smoke, Rust 77 tests, exports,
  supply chain/OSV) and Windows build/install remain green.
