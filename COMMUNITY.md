# BotForge Studio Community / جامعه BotForge

BotForge Studio is an MIT OR Apache-2.0 open-source project. Anyone can use it, translate it, share templates or plugins, report bugs and help decide what comes next — without needing access to the owner's accounts, deploy keys or secrets.

## How to help (no secrets needed)

| Path | Good for | Where |
|---|---|---|
| **Good first issue** | first contribution, docs fix, small UI polish | GitHub issues labelled `good first issue` and `help wanted` |
| **Bug report** | anyone using the app | **Advanced → Report a bug** inside the app (secrets are scrubbed automatically) or the issue form |
| **Templates** | makers who build with blocks | Share from **Community gallery → Share your template**; the security scanner must pass before publishing |
| **Plugins / custom blocks** | builders who compose macros | Follow [docs/15-plugin-system.md](docs/15-plugin-system.md); install/validate through **Advanced → Packs & plugins** |
| **Translations** | Persian/English speakers | Edit locale JSON files or send wording fixes; keep key parity and placeholder order; see [docs/16-i18n-fonts-rtl.md](docs/16-i18n-fonts-rtl.md) |
| **Docs & tutorials** | writers and teachers | Improve `docs/`, `README.md`, `README.fa.md`, lessons in `apps/studio/src/learning/` |
| **Showcase & challenges** | players and tinkerers | Share a template for the monthly challenge from the Community gallery |

Never paste a real bot token, API key or `.env` file into an issue, template, plugin or pull request. Only `.env.example` placeholders belong in the repository.

## Security review before publishing

1. Shared templates run through `apps/studio/src/community/model.ts`: format and field limits, IR validation, block safety, story text scanning for secrets, scripts and private URLs, dangerous-block rejection and size limits. The share file contains only metadata and validated core IR — never the workspace, local storage or files.
2. Community plugins are declarative macros only. `validatePluginManifest` rejects unknown formats, `plugin_` rule violations, duplicate/unsafe blocks, dangerous or branching blocks in bodies, broken references, oversized manifests and secret-like text. Broken plugins are ignored on load and never run code.
3. Ratings (1–5 stars) are stored on the device; low-rated or reported items can be removed locally with **Remove**. Maintainers review gallery/issue reports with the same scanner plus a manual plain-language check; malicious items are closed with a regression test and a note in `CHANGELOG.md`/`DECISIONS.md`.
4. Code contributions run the full quality gates (`pnpm format:check`, `lint`, `typecheck`, `test`, `build`, Rust `fmt`/`clippy`/`test`, generated export checks). CI has no secrets except its own read-only token; release publishing uses the protected GitHub `GITHUB_TOKEN`.

## Governance that continues without one owner

- **Public roadmap:** [docs/10-roadmap.md](docs/10-roadmap.md) lists stages; decisions and alternatives are recorded in [DECISIONS.md](DECISIONS.md).
- **Maintainer rotation:** at least two regular contributors with merge access are encouraged; maintainers document release steps in [docs/24-release-checklist.md](docs/24-release-checklist.md) and rotate triage duties. No single personal account is required to build, test or release the project — CI and the release workflow use repository-scoped tokens.
- **Decisions:** discuss in an issue or discussion; significant choices get a DECISIONS.md entry. If consensus is unclear, a maintainer writes the options, trade-offs and a reversible default, then waits for community feedback.
- **Moderation:** abusive issues/PRs are limited without deleting technical history; security reports are handled privately through GitHub security advisories when possible.
- **Continuity:** everything needed to build and release is in the repository (code, CI, docs, fixtures, scripts). A fork can carry the project forward with no private infrastructure.

## Translations / ترجمه‌ها

- UI strings live in `apps/studio/src/locales/en.json` and `fa.json`. The test suite checks key parity and placeholder parity.
- Community templates include an optional `fa` field for block text; missing Persian falls back to English with a note in the authoring docs.
- Translation credits stay in pull requests and release notes; no personal data is required.

## Showcase and challenges / نمایشگاه و چالش‌ها

See [docs/28-community-showcase.md](docs/28-community-showcase.md). Each month the Community gallery highlights a challenge (for example: build a 2D coin collector with the game2d pack); share your template from the gallery so others can play it. Showcase entries are templates, not screenshots with private chats.

## Code of conduct / رفتار

Be kind, be patient with beginners, explain errors with a fix, never weaken tests to pass, and never share secrets or private chats. English is primary and Persian RTL is first-class.
