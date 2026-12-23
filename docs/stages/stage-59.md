# Stage 59 — Release 5.0.0
## انتشار ۵٫۰٫۰

Read first: `docs/80-v5-mega-plan.md`, `AGENTS.md`, `PROGRESS.md`, previous stage doc.
Pull latest main before starting. Verify `gh auth status` and push access first.

## Goal
Release 5.0.0: deliver the complete, beginner-safe, professional version of this slice —
not a stub, not inflated numbers, not a demo. If part is impossible, document the
exact blocker and finish everything else.

## Tasks
1. Version alignment everywhere (package/Tauri/Cargo/CLI/SBOM/docs), migration guide 4->5 fa/en, release notes plain-language fa/en with screenshots.
2. Release workflow: Windows installer + checksums, clean install/upgrade/uninstall smoke, unsigned-installer SmartScreen guidance until owner signing secrets exist (never block release on missing cert, never fake signing).
3. Final gates: full test suite, typecheck, lint, format, budgets, a11y, screenshots, scenario suite, export parity — all green on the release commit.
4. PROGRESS.md evidence section: pushed commit per stage + CI run links; a stage counts done only with pushed commit and green CI, never agent claim.
5. Post-release checklist: known limitations honest list, owner-only items (signing cert, updater secret) separated from done work.

## Edge cases & probable bugs (must handle + test)
- Persian/emoji names, RTL text, mixed fa/en strings in every new surface.
- Huge inputs (2000+ blocks), empty inputs, malformed imported files, offline mode.
- Rapid clicking / double submit / concurrent autosave; idempotent operations.
- Undo/redo across the new feature; crash mid-operation recovery.
- Token/secret accidentally pasted anywhere: detect, mask, warn in plain language.
- Weak system: throttled CPU, low RAM, no GPU acceleration, 125%/150% scaling.

## Acceptance criteria
- Tag v5.0.0 + public GitHub release with installer, checksums, notes, migration guide, screenshots.
- Download-and-verify: checksums match downloaded assets; clean install smoke recorded.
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
continue to stage — v5 complete; stop and report.
