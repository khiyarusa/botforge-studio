# Master prompt — continuous autonomous mode

Give this to the agent once. It then works through all stages by itself.

```text
Open my GitHub repository khiyarusa/botforge-studio and build it professionally in continuous autonomous mode.

First read AGENTS.md, README.md and docs/10-roadmap.md completely. Load and follow the project skills in .opencode/skills whenever their trigger matches.

Start at the earliest incomplete stage in docs/stages. For each stage: read its file completely, turn every acceptance criterion into a test or verifiable evidence before coding, implement only that stage, run format/lint/typecheck/tests, use GitHub Actions for heavy and Windows builds, update docs, CHANGELOG.md and PROGRESS.md, then commit and push.

When a stage passes every gate and CI is green, automatically start the next stage. Do not wait for me between stages and do not ask permission to continue. Keep stages as separate checkpoints: never merge, skip or rush them, and never move on with a red gate. Quality beats speed.

Stop and ask me only if a quality gate keeps failing after honest attempts, a choice is irreversible, a secret or account is needed, the product direction would change, or all stages are complete. Every 5 stages, write a milestone summary in PROGRESS.md.

Non-negotiables: cute simple menus with power behind the Advanced toggle, English first with flawless Persian RTL, no secrets anywhere, main always green, generated Python/TypeScript/Rust behaviorally identical.
```
