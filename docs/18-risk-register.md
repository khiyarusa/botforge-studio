# Risk register

| Risk | Mitigation |
|---|---|
| Scope explosion ("build everything") | Shared core + packs; Telegram excellent first; stage gates |
| Three-language parity cost | One IR, shared behavioral tests, explicit capability matrix |
| Generated Rust too hard for beginners | Friendly templates, run scripts, plain-language README |
| Telegram API changes | Changelog tracking, capability flags, contract tests against a mock Bot API |
| Flood limits / bans | Rate-limit-aware queues, broadcast pacing, warnings in studio |
| Secrets leaking | Keychain storage, .env only, secret scanning in CI and exports |
| Small dev server | GitHub Actions for heavy/Windows builds, aggressive caching |
| Plugin abuse | Signing, sandbox, permissions, review |
| Beginner confusion | Simple mode, tutorials, simulator, plain-language errors, UX lint |
| Data loss | Autosave, version history, backups, migration previews |
