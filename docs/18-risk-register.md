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
| Data loss | Autosave, version history, backups, migration previews, legacy project fixtures |
| Corrupt or hostile project files | Deterministic TS/Rust fuzzing, structured `ProjectFileError` codes, plain-language UI error, localStorage recovery |
| Silent quality or performance regression | Performance budgets in tests, published benchmark trend, release checklist, regression requires a test |
| Bug reports leaking secrets | In-app report includes settings/note only, `scrubSecrets` redacts tokens/keys before preview/copy/download |
| Crash during autosave/export | Write-ahead journal + recovery notice; temp-file atomic rename in core; kill-point tests |
| Unclassified error shown as raw stack | Central EN/FA error catalog + ErrorBoundary + catalog coverage test |
