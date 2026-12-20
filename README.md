# BotForge Studio

[فارسی](README.fa.md) · English (primary)

**Snap blocks. Ship a serious bot.** BotForge Studio is an open-source Windows 10/11 studio where people with zero programming knowledge build advanced Telegram bots with cute, Scratch-like blocks — then export clean, engineered, runnable projects in **Python, TypeScript, or Rust**.

## Non-negotiable principles
1. **Real power.** No low ceiling: groups, channels, shops, payments, games, databases, AI, APIs, Mini Apps, automation, multi-bot and multi-tenant systems.
2. **Cute, simple menus.** The simple mode is never cluttered. Depth lives behind a clear **Advanced** toggle — hidden, never removed.
3. **Bug-free by construction, not by slogan.** Typed sockets, a versioned IR, a built-in simulator, shared behavioral tests across all three export languages, fuzzing and CI quality gates.
4. **English first, Persian fully at home.** Complete RTL Persian UI with proper fonts (Vazirmatn, IBM Plex Sans Arabic, Noto Naskh Arabic), Persian numerals option and Jalali calendar support.
5. **Your code is yours.** Single-file or multi-file export, your database, your hosting, readable generated code a human can continue.

## How work is organized
The project is built in numbered stages in [docs/stages](docs/stages). Continuous autonomous mode is the default: when every acceptance criterion, quality gate and CI check for a stage is green, the agent records the report in [PROGRESS.md](PROGRESS.md), commits, pushes, and starts the next stage automatically. Stages stay separate checkpoints and are never merged or skipped. The agent stops to ask the owner only on a real blocker, an irreversible choice, a needed secret/account, a direction change, or when all stages are complete. See [AGENTS.md](AGENTS.md).

## Quick start (development)

### Prerequisites
- **Node.js 22+** and **Corepack** (enables the pinned pnpm version automatically)
- **Rust stable** with `rustfmt` and `clippy` (`rustup toolchain install stable --component rustfmt --component clippy`)
- **Windows 10/11 desktop build:** WebView2 Runtime (preinstalled on Windows 11), Visual Studio Build Tools with the **Desktop development with C++** workload, and the Rust **MSVC** toolchain
- **Linux desktop build:** WebKitGTK 4.1, GTK 3, Ayatana AppIndicator, librsvg and patchelf development packages

The workspace layout is:
- `apps/studio` — React + TypeScript + Vite frontend and the Tauri 2 shell in `apps/studio/src-tauri`
- `crates/core`, `crates/ir`, `crates/codegen-python`, `crates/codegen-typescript`, `crates/codegen-rust` — Rust workspace crates
- `packages/ui`, `packages/blocks` — shared frontend packages
- `examples`, `docs` — examples and documentation

### Install and run
Run these commands from the repository root:

```bash
corepack enable
pnpm install
pnpm dev          # frontend only at http://127.0.0.1:1420
pnpm tauri dev    # opens the desktop window (requires the desktop toolchain)
```

### Build
```bash
pnpm build        # builds the frontend into apps/studio/dist
pnpm tauri build  # builds the desktop installer/bundle for the current OS
```

Windows builds are also produced in GitHub Actions by the `Windows build` workflow, which uploads `botforge-studio.exe` as an artifact. Heavy and Windows builds always run in GitHub Actions on the 2 GB dev server.
On Ubuntu/Debian, install the Linux Tauri prerequisites with:

```bash
sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev patchelf
```

### Using the block editor
- Create a project from **New project** on the home page.
- Drag blocks from the colored toolbox or search with plain words in English or Persian. Search results are added at the center of the canvas.
- Round value sockets are typed (text, number, true/false, user, message, list, table). Wrong pieces refuse to connect and show a plain-language explanation with the right fix.
- The toolbar has undo, redo, zoom in/out and fit. Open **Advanced → Show power tools** to reveal duplicate/copy, group & collapse, expand, tidy up and the workspace minimap.
- Work autosaves locally and flushes before the tab hides or closes. **Save file** downloads a versioned `.botforge` project; **Open file** imports one and explains broken files in plain language.

### Check and test safely
- The **Project check** card validates the versioned IR and explains every issue in English and Persian: what happened, where it is and how to fix it. Click an issue to jump to and highlight its block.
- The **Try your bot** simulator is a pretend chat with a fake user, optional test group/admin switch, buttons, live variables/tables and step-by-step execution that lights up the active block. No real token or network is used.
- The **Scenario tests** card lets you write "send this, the bot should reply with that" steps, run them in the app and keeps them in the project.
- `.botforge` version 2 stores the versioned IR, scenarios and editor workspace. Older v1 files open through a migration with an automatic backup and a restore button.

### Exporting your bot (Python & TypeScript)
- Open **Export** in the editor and choose **Python (aiogram 3)** or **TypeScript (grammY)**. Both share the same options: single-file or multi-file (package or flat folder), polling or webhook, optional Docker files, README language (English, Persian or both) and code comment language.
- **Preview files** validates the project with the Rust core first — broken projects never reach export — then shows the generated file tree and lets you inspect each file. **Save to folder** writes into a new or empty folder only and never overwrites existing files.
- The **Block compatibility** table inside the export panel lists every block and which language supports it. Gaps are shown openly (Rust arrives in stage 06), never silently dropped.
- Generated Python projects use **aiogram 3.34.0**; generated TypeScript projects use **grammY 1.48.0** with **strict** TypeScript, ESM/NodeNext and `node:test`. Both load secrets only from `.env`, include `.env.example` with placeholders, run scripts (`.sh`/`.bat`), a bilingual README and behavior tests with a fake Telegram transport that need no token or network.
- Golden examples live in [examples/python/welcome-single](examples/python/welcome-single), [examples/python/welcome-multi](examples/python/welcome-multi), [examples/typescript/welcome-single](examples/typescript/welcome-single) and [examples/typescript/welcome-multi](examples/typescript/welcome-multi). The shared scenario check compares Python and TypeScript behavior with `node scripts/behavior/check_python_ts_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json`.

### Quality gates
Every stage must pass all of these locally and in CI before the next stage starts:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
python -m unittest discover -s examples/python/welcome-single/tests -v
python -m unittest discover -s examples/python/welcome-multi/tests -v
(cd examples/typescript/welcome-single && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
(cd examples/typescript/welcome-multi && npm install --no-audit --no-fund --no-package-lock && npm run typecheck && npm test)
node scripts/behavior/check_python_ts_parity.mjs examples/python/welcome-single examples/typescript/welcome-single/dist/bot.js fixtures/behavior/greeting-scenario.json
```

CI runs on every push and pull request: `.github/workflows/ci.yml` checks docs and secrets, frontend format/lint/typecheck/tests/build, Rust format/clippy/tests, generated Python export tests/adapter wiring, and generated TypeScript typecheck/tests plus shared Python/TypeScript scenario parity; `.github/workflows/windows-build.yml` builds the Windows executable.

## Documentation map
- [Vision & principles](docs/00-vision-and-principles.md) · [Architecture](docs/01-architecture.md) · [Cute UX](docs/02-ux-cute-menus.md)
- [Block catalog](docs/03-block-catalog.md) · [Export engine](docs/04-export-engine.md) · [Database designer](docs/05-database-designer.md)
- [Games & everything](docs/06-games-and-everything.md) · [Tutorials](docs/07-tutorials.md) · [Quality](docs/08-quality-no-bugs.md)
- [Security](docs/09-security-privacy.md) · [Roadmap](docs/10-roadmap.md) · [Advanced Telegram](docs/11-advanced-telegram.md)
- [Performance](docs/12-performance-and-ci.md) · [AI copilot](docs/13-ai-copilot.md) · [Deployment & observability](docs/14-deployment-observability.md)
- [Plugins](docs/15-plugin-system.md) · [i18n & fonts](docs/16-i18n-fonts-rtl.md) · [Data & scale](docs/17-data-and-scale.md) · [Risk register](docs/18-risk-register.md)

## Status
Stage 05 is in place: Python/aiogram 3 and TypeScript/grammY exports from the same versioned IR with shared options, strict-mode TypeScript, a transparent in-app block compatibility table, shared Python/TypeScript behavioral scenario parity, committed golden examples and CI checks for both languages. Rust/teloxide export and three-language benchmarks arrive in stage 06. See [PROGRESS.md](PROGRESS.md).

## License
MIT OR Apache-2.0

- [User journeys & edge cases](docs/19-user-journeys-edge-cases.md) · [UI beauty system](docs/20-ui-beauty-system.md) · [Guide & learning](docs/21-guide-and-learning.md) · [Agent toolkit](docs/22-agent-toolkit.md)
