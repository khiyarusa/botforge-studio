# Agent toolkit — skills and tools the building agent must use

The agent building BotForge is part of the product quality. These project skills live in `.opencode/skills/` and must be loaded when their trigger matches:

| Skill | Use it when |
|---|---|
| stage-runner | Starting any numbered stage |
| bug-hunter | Any feature, fix or release candidate |
| cute-ux-guardian | Any UI, menu, block or text change |
| codegen-parity | IR or any export generator change |
| telegram-api-tracker | Telegram blocks or a new Bot API release |
| performance-optimizer | Editor, export, runtime or CI changes |
| security-auditor | Secrets, plugins, payments, deployment, dependencies |
| docs-tutorial-writer | Any user-facing change |
| i18n-rtl-checker | Any string, layout or font change |
| release-manager | Packaging, versioning, publishing |

## Tooling rules
- GitHub Actions for heavy/Windows builds, full test matrices, benchmarks and releases; the 2 GB dev server stays light.
- Formatters, linters, type checkers and tests are gates, not suggestions, for studio code and generated code alike.
- Mock Bot API server for contract/behavioral tests; never test against real users or real tokens.
- Screenshot/visual tests, accessibility checks and RTL checks in CI.
- Dependency audit, secret scanning and SBOM on release; pinned, justified dependencies only.
- Every improvement cycle: hypothesis, smallest complete change, measurement, keep-or-revert, commit, note in PROGRESS.md.

| architecture-guardian | Structural or IR changes |
| test-engineer | Any stage, feature or fix |
| data-migration-guardian | Project/schema/app version changes |
| accessibility-checker | Any UI change |
| growth-community | Releases, templates, docs |
