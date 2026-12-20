---
name: stage-runner
description: Run one numbered BotForge stage exactly as specified, with tests, docs and a report, then ask before the next stage.
---

# stage-runner

Run one numbered BotForge stage exactly as specified, with tests, docs and a report, then ask before the next stage.

- Read AGENTS.md, README.md, roadmap and the stage file fully before touching code.
- Turn acceptance criteria into tests first; implement only this stage.
- Update docs, CHANGELOG, PROGRESS; commit and push; if every gate is green, automatically start the next stage without waiting. Stop only on a real blocker, irreversible choice, needed secret/account, direction change, or completion of all stages.
