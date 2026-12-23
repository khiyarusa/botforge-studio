# Stage 50 — Deep audit, IR v5 & architecture hardening
## ممیزی عمیق، IR نسخه ۵ و سخت‌سازی معماری

Read first: `docs/80-v5-mega-plan.md`, `AGENTS.md`, `PROGRESS.md`, previous stage doc.
Pull latest main before starting. Verify `gh auth status` and push access first.

## Goal
Deep audit, IR v5 & architecture hardening: deliver the complete, beginner-safe, professional version of this slice —
not a stub, not inflated numbers, not a demo. If part is impossible, document the
exact blocker and finish everything else.

## Tasks
1. Full-codebase audit with reproducible findings register (P0-P3), each with file:line, reproduction, user impact, fix stage owner; no finding closed by claim, only by test.
2. Project IR v5 schema: versioned, backward-compatible migration v1-v4 -> v5 with raw backup, dry-run diff preview, rollback; unknown fields preserved, never silently dropped.
3. Deterministic codegen contract: same IR + same options = byte-identical export (sorted keys, stable ids, no timestamps inside generated code); golden-file tests for Python/TypeScript/Rust.
4. Dependency & supply-chain audit: lockfile review, unused deps removal, license inventory, SBOM regeneration, vulnerability scan gate in CI.
5. Crash/edge corpus: fuzz IR loader, workspace serializer, importers with malformed/truncated/huge inputs; every crash becomes a friendly recoverable error.

## Edge cases & probable bugs (must handle + test)
- Persian/emoji names, RTL text, mixed fa/en strings in every new surface.
- Huge inputs (2000+ blocks), empty inputs, malformed imported files, offline mode.
- Rapid clicking / double submit / concurrent autosave; idempotent operations.
- Undo/redo across the new feature; crash mid-operation recovery.
- Token/secret accidentally pasted anywhere: detect, mask, warn in plain language.
- Weak system: throttled CPU, low RAM, no GPU acceleration, 125%/150% scaling.

## Acceptance criteria
- Migration fixtures for every historical version open, simulate and export identically to pre-migration behavior.
- Fuzz corpus runs in CI with zero unhandled exceptions; findings register has zero open P0/P1.
- Tests added for new behavior (unit + scenario/UI where relevant), full suite green.
- Docs updated (fa/en where user-visible), screenshots refreshed if UI changed.
- PROGRESS.md updated with evidence: pushed commit SHA(s) + CI run result.

## Non-negotiable rules (every stage)
- Muse writes docs/supervises only; the building agent codes. Thinking level High.
- Short reasoning, small steps. Never merge/skip/rush stages. One stage = one focused commit series, pushed.
- A stage is DONE only with pushed commit(s) on GitHub + green CI evidence recorded in PROGRESS.md. Agent claims and doc claims alone never count.
- Verify GitHub auth first (`gh auth status`, `git remote -v`, test push). If push fails, fix auth before building.
- Beginner-first: home max 3 choices, advanced hidden until needed, plain fa/en, no jargon on beginner path, human errors with fix-it.
- Never break existing projects: migrations keep backups, exports stay deterministic, undo always available.
- No literal secrets in code/blocks/docs/logs. No telemetry. Offline core flows.
- Heavy builds on GitHub Actions; keep local builds light for weak servers.
- If stuck on a bug >20 minutes: write down what was tried, move to the next independent task, return later. Never loop silently.

## Done means
Pushed to GitHub main + CI green + evidence in PROGRESS.md. Then, and only then,
continue to stage 51.
