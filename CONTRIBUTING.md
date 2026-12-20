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

BotForge Studio follows [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`), starting at `0.1.0` while in foundation development. Before `1.0.0`, breaking changes bump `MINOR` and must be recorded in [DECISIONS.md](DECISIONS.md) and [CHANGELOG.md](CHANGELOG.md). Every user-visible change gets a `CHANGELOG.md` entry.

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
