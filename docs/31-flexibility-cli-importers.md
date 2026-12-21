# Stage 23 — Architecture Flexibility, Headless CLI, Importers & Multi-Project Workspace

## Plugin SDK v2

See the complete SDK guide, sample manifest, security/signature/deprecation policy and verification map in [docs/plugin-sdk-v2.md](plugin-sdk-v2.md). Summary:

- v1 macros remain accepted with a deprecation notice; v2 adds value macros (`output` sockets), declarative **themes** (WCAG AA palette checks), **tutorial packs** shown in Learn, enforced `network` permission, and ECDSA P-256 signed packages with trusted public keys. The sample `fixtures/packs/example-plugin-v2.json` is a third-party-style package built only from the SDK docs; it installs through a permission prompt, applies its theme and opens its tutorial pack, and its expanded IR exports cleanly in Python, TypeScript and Rust.
- Exporters stay language-agnostic by design: macros expand into core IR before validation/simulation/export, so there is no arbitrary plugin code and no silent language gap. Tests validate/export the expanded sample in all three languages.

## IR & project-file compatibility

- IR migrations are explicit and golden-tested: `fixtures/ir/v0-legacy.json` → `v0-legacy.expected.json` is checked in both TypeScript (`ir.test.ts`) and Rust (`crates/ir/tests/migrations.rs`). `migrate_value_to_latest` covers every past IR version (0 and current 1) and rejects future/invalid versions with structured codes.
- Project files from **v1, v2 and v3** open forward: `fixtures/project/v1-editor-only.botforge` and new golden `fixtures/project/v2-database.botforge` migrate to v3 with the existing backup/restore path; `welcome-tests.botforge` provides a scenario-bearing fixture used by CLI tests. Old files never need a manual rewrite.

## Headless CLI

Run without the GUI from a terminal or CI:

```bash
pnpm cli -- validate fixtures/ir/valid-welcome.json
pnpm cli -- simulate fixtures/templates/welcome.json --input /start --expect Welcome
pnpm cli -- test fixtures/project/welcome-tests.botforge
pnpm cli -- export fixtures/ir/valid-welcome.json --language python --out out-bot
```

- `scripts/cli/botforge.mjs` loads the real studio TypeScript modules through Vite SSR (same validator, simulator and scenario runner as the app). Every command prints structured JSON and uses exit codes 0/1/2; errors are plain `botforge: ...` messages without raw stacks.
- `export` accepts `.botforge` project files (including v1 conversion) or raw IR JSON, optional `--options options.json` (same option schema as the Export dialog), and delegates to the Rust core binary `botforge-core-cli` (`crates/core/src/bin/botforge-core-cli.rs`), which calls the exact same `generate_*_export` + `write_export_files` functions as the Tauri GUI commands. `crates/core/tests/cli_conformance.rs` asserts **byte-identical** output to direct GUI-core generation for all three languages. The Node wrapper auto-locates `target/{debug,release}/botforge-core-cli` or builds it with Cargo when needed (`BOTFORGE_CORE_CLI` override supported).
- CI runs a headless CLI smoke on Linux and Windows; `cargo test --workspace` runs the Rust CLI conformance suite.

## Importers

All importers are pure/offline, clearly labeled, limited in size, and never execute imported code:

| Importer | Module | Behaviour |
|---|---|---|
| BotFather command list | `importers/botfather.ts` | Lines like `start - Start the bot` or `/help - Show help` become real `event_command` + `send_message` stacks (max 50, duplicates/invalid lines reported as warnings, descriptions truncated at 120 chars). |
| aiogram Python skeleton | `importers/aiogram.ts` | **Best-effort regex-only** extraction of `@dp.message(CommandStart())`, `Command("x")`, `commands=[...]` and first `answer`/`reply`/`send_message` text literal. No Python is executed; unsupported f-strings/inline keyboards produce review warnings; max 120KB. |
| Template ZIP | `importers/template-zip.ts` | Manual central-directory parser + fflate inflate. Limits: 20 entries, 300KB/file, 600KB total, 4MB archive; rejects `..`/absolute/drive paths, encrypted entries, unsupported compression, oversized entries; then runs the existing `scanSharedText` template safety scanner for format, IR, secrets, scripts, unsafe URLs and dangerous blocks before returning safe `botforge.template.v1` packages. |

Import UI lives in **New project → Import an existing bot** (`ImportersDialog.tsx`) with three tabs, project name field, preview counts/warnings and plain EN/FA errors; imported projects open as editable projects.

## Multi-project workspace

- **Tabs:** `workspace/tabs.ts` persists up to 6 open project tabs in `botforge.workspace-tabs.v1`; `WorkspaceTabs.tsx` renders accessible `tablist`/`tab`/close controls above the editor. Creating/opening/importing a project adds a tab; switching tabs reopens that project; closing the active tab opens the next tab or returns home. Stored tabs are filtered against existing projects and survive reload.
- **Shared block libraries:** `workspace/libraries.ts` saves selected block stacks as ID-less Blockly states in `botforge.block-libraries.v1` (max 20, normalized safely, block counts computed recursively). `LibraryDialog.tsx` is opened from the editor toolbar; **Save selected block** stores the current selected stack (or the only/last top block), **Insert** appends a fresh copy with new ids at the viewport centre via `Blockly.serialization.blocks.append`, and **Delete** removes it. This is the cross-project copy-blocks workflow.

## Tests

- `packs/sdk-v2.test.ts`, `packs/sdk-v2-ui.test.tsx`: SDK v2 validation, signatures/tamper, values, themes, tutorial packs, permission prompts, EN/FA UI, exportable expanded fixture in Rust core.
- `importers/importers.test.ts`, `importers/importers-ui.test.tsx`: BotFather/aiogram parsing, ZIP safety/scanner cases and real dialog flows including file upload.
- `cli/cli.test.ts` + `crates/core/tests/cli_conformance.rs`: validate/simulate/test/error safety, wrapper execution, byte-identical export conformance for Python/TypeScript/Rust.
- `crates/ir/tests/migrations.rs`, `project-file.test.ts`: golden v0 IR migration and v1/v2 project fixtures forward into v3.
- `workspace/workspace.test.ts`, `workspace/workspace-ui.test.tsx`: tabs, cross-workspace block copies, library save/insert/delete.
