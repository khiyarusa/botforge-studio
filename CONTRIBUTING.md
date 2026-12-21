# مشارکت / Contributing

قبل از شروع [AGENTS.md](AGENTS.md) و مرحله مرتبط را بخوانید. تغییر کوچک، تست‌دار و مستند باشد. هر متن کاربرپسند انگلیسی و فارسی دارد. هیچ سکرت، توکن یا داده شخصی هرگز کامیت نمی‌شود؛ فقط `.env.example` مجاز است.

Read [AGENTS.md](AGENTS.md) and the relevant stage file before you start. Keep changes small, tested and documented. Every user-facing string ships in English and Persian. Never commit secrets, tokens or personal data; only `.env.example` is allowed.

## Commit rules / قوانین کامیت

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <short summary>
```

- `type`: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`, `revert`
- `scope`: `stage-00`, `stage-01`, `studio`, `core`, `ir`, `codegen`, `ci`, `docs`, ...
- One stage stays one checkpoint. Never merge several stages into one giant commit.
- Never weaken tests or skip a red quality gate to make a commit pass.

## Versioning / نسخه‌بندی

BotForge Studio follows [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`). Version `1.0.0` is the first Windows release; breaking changes before `1.0.0` bumped `MINOR` and are recorded in [DECISIONS.md](DECISIONS.md) and [CHANGELOG.md](CHANGELOG.md). Every user-visible change gets a `CHANGELOG.md` entry.

## Quality gates / گیت‌های کیفیت

Before pushing, run:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

CI must be green before the next stage starts.

## Community contributions (stage 15)

- Start with a `good first issue` or `help wanted` issue; issue forms for bugs, templates/plugins, translations and good first tasks live in `.github/ISSUE_TEMPLATE/`.
- Never include secrets, `.env` values, tokens or private chats in issues, templates, plugins or commits. Use the in-app **Advanced → Report a bug** report (secrets are scrubbed) or the forms.
- Templates are shared through **Community gallery → Share your template**; the security scanner in `apps/studio/src/community/model.ts` blocks secrets, scripts, private URLs, dangerous blocks, oversized/invalid IR and unknown fields before publishing.
- Plugins/blocks follow `docs/15-plugin-system.md` (`botforge.plugin.v1`, declarative statement macros only) and install through **Advanced → Packs & plugins**.
- Translations edit `apps/studio/src/locales/en.json`/`fa.json` keeping key and placeholder parity; see `docs/27-community-governance.md` and `COMMUNITY.md` for maintainer rotation, decisions, moderation and continuity (the project can continue without a single owner).
