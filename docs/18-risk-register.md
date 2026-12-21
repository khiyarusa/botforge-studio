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
| Large canvas paints every block (slow first paint / drag on software renderers) | Viewport culling (nearby stacks only), cached block sizes, stronger magnets; 1,000-block drag benchmark in CI; full lazy loading tracked for stage 26 |
| Onboarding feels like a modal trap or loses its place | Non-modal tour card, skip always available, every step persisted locally and resumable from home, reduced-motion aware mascot |
| Optional sounds annoy users or break audio-less environments | Gentle Web Audio tones are off by default, toggle in Advanced, short throttled notes, all failures swallowed and tested |
| Automated usability script mistaken for real human testing | Documentation clearly labels it an automated regression walkthrough; physical Windows laptop/human acceptance remains a release-checklist item and Windows CI benchmark is published separately |
| Tutorial data drifts from real UI/actions | Tutorials are versioned JSON; every lesson/quest/gallery tour completes in automated EN/FA UI tests; every command is simulated against its real template before release |
| Community translations become stale or partial | Locale parity test fails on missing keys/placeholders; tutorial JSON requires non-empty EN/FA fields validated by tests |
| Gallery grows with broken/unsafe examples | New templates must pass IR validation, Rust three-language export test, simulator tour command test and screenshot tour; dangerous blocks stay behind confirmation |
| Quest hints become noisy or wrong | Hints are derived from actual diagnostics/connection problems; pure plan tests prove exact fix payloads; mascot clears when healthy and never blocks work |
| Plugin SDK v2 package tampering or unknown signers | ECDSA P-256 signature over canonical payload is verified at install with trusted public JWKs; tampered packages rejected; unknown keys require explicit confirmation; v1 gets deprecation notice |
| Imported ZIP bombs or path traversal | Manual central-directory parser enforces 20 entries/300KB per file/600KB total/4MB archive, rejects `..`, absolute/drive paths, encryption and unsupported methods; existing safety scanner runs before templates are accepted |
| Best-effort aiogram/Python import misrepresents source | Regex-only, never executes Python; clearly labeled best-effort; f-strings/inline keyboards produce warnings; every imported block is standard editable core IR and validated |
| Shared block library ID collisions across projects | Libraries save ID-less Blockly states; inserting appends fresh IDs with `recordUndo` so two projects can safely reuse the same stack |
| CLI drifts from GUI exports | CLI export delegates to the Rust core binary using the same generator and atomic writer as Tauri commands; Rust conformance test asserts byte equality for all three languages; CLI smoke runs on Linux and Windows CI |
