# Stage 55 — One-click export, deploy & operate
## خروجی، استقرار و بهره‌برداری یک‌کلیکی

Read first: `docs/80-v5-mega-plan.md`, `AGENTS.md`, `PROGRESS.md`, previous stage doc.
Pull latest main before starting. Verify `gh auth status` and push access first.

## Goal
One-click export, deploy & operate: deliver the complete, beginner-safe, professional version of this slice —
not a stub, not inflated numbers, not a demo. If part is impossible, document the
exact blocker and finish everything else.

## Tasks
1. Export wizard stays plain-language; advanced options (language, polling/webhook, Docker, database) collapsed with sane defaults and explanations.
2. Deploy targets: run on this computer, Docker bundle, VPS guide with copy-paste steps, webhook setup with HTTPS guidance; health check and 'is my bot alive?' panel.
3. Secrets handling: token entered once into OS keychain/secure store, exported only via .env, secret scanner blocks accidental token commit/export in plain text.
4. Update & rollback: redeploy keeps data, migration dry-run, one-click rollback to previous export, backup before every deploy.
5. Generated README-BEGINNER fa/en: what each file is, 3-step run, stop, where token goes, common errors with fixes.

## Edge cases & probable bugs (must handle + test)
- Persian/emoji names, RTL text, mixed fa/en strings in every new surface.
- Huge inputs (2000+ blocks), empty inputs, malformed imported files, offline mode.
- Rapid clicking / double submit / concurrent autosave; idempotent operations.
- Undo/redo across the new feature; crash mid-operation recovery.
- Token/secret accidentally pasted anywhere: detect, mask, warn in plain language.
- Weak system: throttled CPU, low RAM, no GPU acceleration, 125%/150% scaling.

## Acceptance criteria
- Clean-machine smoke: exported bot runs from instructions alone for all 3 languages in CI.
- Secret scanner test: planted token in project is caught before export completes.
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
continue to stage 56.
