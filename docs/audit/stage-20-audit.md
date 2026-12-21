# Stage 20 Deep Audit Report (v2)

Date: 2026-12-21 · Repo: `khiyarusa/botforge-studio` · Scope: v1 (stages 00–19) plus stage 20 bug-management controls.

## 1. Repository inventory
- Scanned files: **514** (source, docs, workflows, configs; excluding node_modules/target/dist).
- TODO/FIXME/HACK/XXX markers in maintained source: **0** (triage: none). Stage docs mention the audit scope intentionally and are excluded from marker checks.
- Dead code / risky patterns: no orphan modules found by import/usage review; TypeScript `noUnusedLocals` via ESLint, Rust `clippy -D warnings` and Cargo dead-code checks stay green. Internal `throw new Error` sites are limited to guarded model/CLI helpers and are wrapped by catalogued UI errors or the ErrorBoundary:
  - `apps/studio/src/components/BugReportDialog.tsx`
  - `apps/studio/src/database/model.ts`
  - `apps/studio/src/editor/blockly-setup.ts`
  - `apps/studio/src/i18n.tsx`
  - `apps/studio/src/main.tsx`
  - `apps/studio/src/test-fixtures.ts`
- Secret scan hits: **0** (the offline audit scanner + CI regex agree; fake test tokens are assembled at runtime so no token-shaped literal enters the repo).

## 2. Dependencies, licenses and supply chain
- `pnpm audit --json` after remediation: **0 vulnerabilities** (info 0, low 0, moderate 0, high 0, critical 0).
- Remediation: upgraded `vitest` 3.2.7 → 5.1.2 in root/studio/blocks/ui, removing the Vitest/Tinypool path-traversal and related dev advisories reported by the initial audit (2 critical + 3 moderate). `playwright-core` 1.66.1 added as dev-only dependency for screenshot tests (no runtime impact).
- Node license inventory: **289** unique packages; top licenses: MIT (235), Apache-2.0 (19), ISC (12), BSD-2-Clause (8), OFL-1.1 (5), Apache-2.0 OR MIT (3), BSD-3-Clause (3), MIT-0 (1).
- Missing license metadata: **0**; denied/copyleft licenses (GPL/AGPL/SSPL): **0**.
- Workspace licenses: root `MIT OR Apache-2.0`; added same license field to `apps/studio`, `packages/blocks`, `packages/ui`.
- Reproducible offline audit: `node scripts/audit/repo_audit.mjs --check` (runs in CI docs job).

## 3. Fuzzing and property tests
- Deep fuzz targets: IR JSON loader, `.botforge` project parser, Blockly JSON importer, template import/scanner and plugin manifests. Deterministic seeds; env `BOTFORGE_FUZZ_ITERATIONS` scales input count. Normal CI runs fast smoke counts; `.github/workflows/nightly-fuzz.yml` runs **100,000 mutated inputs** nightly for TS + Rust IR fuzz.
- Existing fuzz tests expanded to respect the same iteration env; Rust property test generates random valid programs and proves all three exports accept them, contain the expected behavior text, and reject mutated invalid programs with structured diagnostics (no panic). TS property test proves random valid programs validate, migrate, round-trip and simulate with identical replies, and random invalid programs never throw.
- Local verification: `pnpm --filter @botforge/studio exec vitest run src/quality/fuzz-deep.test.ts src/quality/property.test.ts` and `cargo test -p botforge-core -p botforge-ir` green.

## 4. Error taxonomy
- `apps/studio/src/errors/catalog.ts`: **41** manual entries + all **32** IR diagnostic codes = full code coverage for project files, export/deploy, community/plugin, copilot, live checks, updates, crash boundary and autosave recovery.
- Each entry has code, English + Persian title/message/cause/fix and an optional one-click action (`openFile`, `restoreBackup`, `openExport`, `openDeploy`, `retry`, `reload`, `downloadBundle`).
- `ErrorNotice` renders the catalog in EN/FA with action buttons; `ErrorBoundary` catches render crashes and shows a friendly reload + bug-bundle screen with no raw stack traces. Existing project-file error wording is preserved for regression compatibility.

## 5. Crash safety and anonymous reports
- Autosave journal key `botforge.project-journal.v1.<projectId>` is written before the main document; load prefers a valid journal, restores it to main, removes it, and reports `recoveredFromJournal` for an in-editor recovery notice. Random kill-point test proves every completed save recovers as either the old or new complete value, never a torn file.
- Rust export writing validates all paths before writes and writes via temp file + atomic rename, cleaning temp files on failure.
- Opt-in `crashReportsOptIn` (off by default) stores up to 20 anonymous crash summaries locally: error name, code, context, stack hash, platform, locale and secret-scrubbed short message. No blocks, project names, chat data, file contents or tokens. BugReportDialog + AdvancedPanel export a local `botforge.bug-bundle.v1` JSON bundle.

## 6. Screenshots and accessibility
- Playwright-core + Chromium capture script (`scripts/screenshots/capture.mjs`) builds screenshots for EN/FA home, advanced settings and editor, asserts `dir=rtl` and Persian text, and stores PNG baselines in `docs/screenshots/` plus `screenshots.json`. CI runs it after build and uploads the artifact.

## 7. Quality gates and budgets
- All stage 19 performance budgets remain enforced; no regression. Full gate results and CI links are recorded in `PROGRESS.md` stage 20.
- Known intentional dev-only caveats: Windows GUI cold-start timing is not measured in Linux CI (installer smoke + bundle budget continue); nightly fuzz runs on schedule, while push CI runs smoke fuzz counts.
