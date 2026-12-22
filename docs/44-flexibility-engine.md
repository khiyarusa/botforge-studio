# Stage 37 — Flexibility Engine (v3)

Stage 37 extends flexibility beyond fixed blocks: custom block designer
validation, typed code escape hatches with strict language/import/body rules,
safe workflow imports from other builders, an export-framework registry and a
validated studio automation command parser.

## Modules

- **Custom blocks v3 (`validateCustomBlock`/`renderCustomBlockTemplate`):**
  ids `custom_*`, 2–10 typed inputs, optional typed output, up to 1200-char
  templates with `{{placeholder}}` checked against declared inputs; unsafe HTML,
  scripts, secrets and token patterns rejected; rendering truncates bindings to
  500 chars.
- **Typed escape hatches (`validateEscapeHatch`/`instantiateEscapeHatch`):**
  Python/TypeScript/Rust allowlisted imports only, body length 5–2000, rejects
  eval/exec, shell/subprocess, network calls, scripts, secret patterns and
  environment reads; output includes imports + sanitized newline-stripped
  bindings. Escape hatch code is explicit generated code, not block runtime.
- **Export-framework registry:** Python aiogram 3, TypeScript grammY, Rust
  teloxide plus preview targets (`fastapi-webhook`, `hono-worker`) with
  runtime/webhook/Docker metadata; `validateFrameworkTarget` returns null for
  unknown ids (no silent fallback).
- **Other-builder import:** `importOtherBuilderWorkflow` maps generic workflow
  JSON steps to trigger/message/condition/delay/unknown with warnings and
  requires at least one trigger; invalid JSON/missing steps return explicit
  errors.
- **Studio automation API parser:** `parseAutomationCommand` supports
  validate/simulate/test/export/backup commands with `--input`, `--language`,
  `--out`, `--options`; rejects path traversal (`..`, absolute, shell chars) and
  unknown flags so headless automation cannot inject shell commands.

## Evidence

- Tests: `flexibility/engine.test.ts` (4 tests) covering custom block
  validation/rendering, escape hatch allowlists/forbidden code, framework
  registry/other-builder import and automation command safety.
- Total TS **359** (347 studio + 8 UI + 4 blocks); Rust 80. No new UI, locale
  or bundle surface; 62 screenshots, 22 axe screens and budgets unchanged.
