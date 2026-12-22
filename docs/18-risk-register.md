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
| State-machine design drifts from block behavior or produces invalid IR | Compiler emits only core IR blocks, validates in tests, and conformance tests compare compiled vs hand-built block simulator behavior; applying saves an undo snapshot |
| Retry/rate-limit/debounce bugs hide behind real-time waits | Simulator uses a virtual clock with explicit `virtualTime`/UI advance controls; delay/backoff/rate boundaries have deterministic tests across simulator + generators |
| Per-user locks leak when an inner block throws | `finally` release in simulator/Python/TS and captured result/remove in Rust; lock re-entrancy test covers nested locks |
| Scheduled jobs and dead letters grow unbounded in tables | Documented table keys (`job:<n>`, `dead_letter:<n>`) are bounded per update but not automatically pruned; draining/pruning and durable queues are follow-up work for runtime hardening/data-scale stages |
| User regex patterns cause slow backtracking in generated bots | Patterns are capped at 160 characters and invalid patterns fail safely, but complex user-authored regex still runs in-process; presets are recommended in the Validation toolbox and ReDoS timeouts are a future hardening item |
| Generated TS/Rust diverges in sanitizer/mask behavior | Pure TS helpers tested directly; matching implementations generated in Python/TypeScript/Rust and exercised by the stage-24 fixture export checks |
| Silent export divergence between languages | 240-program conformance suite compares simulator + Python + TypeScript + Rust in CI; capability matrix test exports all 117 blocks and rejects unsupported markers |
| Webhook misconfiguration or Telegram outage takes bot offline | Runtime webhook→polling failover with sanitized `transport.failover` logging and `BOTFORGE_TRANSPORT` override; graceful SIGINT/SIGTERM shutdown |
| Duplicate webhook retries double-process updates | Bounded 24h in-memory update-key cache per process plus Redis `SET NX EX 86400` queue dedupe; unit/E2E checks |
| Redis queue grows unbounded or drops updates under load | `BOTFORGE_QUEUE_MAX` depth cap with seen-key release and direct-processing fallback; fake RESP backpressure test in CI |
| Template dependency vulnerabilities or non-reproducible builds | Minimal exact pins, Python/TS/Rust lockfiles (Rust `--locked` verified), CycloneDX SBOMs, OSV scan in CI; unmaintained transitive advisories reported separately |
| Secret exposure during rotation | Runbook in `docs/33-runtime-hardening.md`; secrets only in env/secret store, logs redact token shapes, no secrets in projects/exports/SBOM/backups |
| Grpc/supply-chain lockfile drift in committed examples | Committed-example tests compare generated lockfiles/SBOMs; Rust feature-specific lock templates verified with `--locked` |
| Destructive migration loses data or cannot roll back | Safe migrations store inverse ops with rollback button; destructive drops are flagged and block automatic rollback; sample data migrates through renames; round-trip tests cover three engines |
| Backup files leak project data or are unrecoverable | Optional AES-256-GCM/PBKDF2 encryption with in-memory passphrase; restore validates every document before writing; encrypted fixture restore drill runs in CI |
| Multiple bots leak tokens between each other or into project files | Profiles store metadata only; tokens go to OS keychain scoped by projectId:profileId; mocked tests verify localStorage has no secrets; browser shows unavailable |
| Analytics collects private user data | Only event/funnel names and counts; user id one-way hashed with FNV-1a; no message content; self-hosted tables/dashboard |
| Bot data restore endpoint abused | Requires admin Bearer token; strict payload/size validation; restores only numeric variables/string tables, never executes SQL |
| Keyboard or screen-reader users cannot build bots | Full DOM Keyboard canvas with live-region announcements, skip links, focus-visible outlines; automated keyboard-only welcome-bot build in CI |
| Color is the only way to tell block families apart | Color-safe WCAG-AA palette toggle plus unique symbols per family in toolbox and keyboard panel; tests cover contrast and symbols |
| Community translations break keys/placeholders or introduce complex wording | Locale audit requires subset keys, non-empty strings and placeholder parity; plain-language audit/test caps sentence length and jargon |
| Mixed RTL/LTR text corrupts names or dates | `<bdi>` isolation on user content, RTL tests and Arabic screenshot/axe coverage; explicit Jalali/Gregorian calendar formatting tests |
| Malicious or tampered community package installs | Offline scanner blocks secrets/scripts/malware/obfuscation; ECDSA signature verification; invalid signatures always blocked; unsigned packages require explicit trust; tests cover silent-install prevention |
| Spam reviews, review-bombing or abusive comments | 24h cooldown, 20-review cap, duplicate/unsafe rejection, 3 ratings/minute burst limit, moderation hide/block and runbook |
| Stolen templates lose author credit or misuse licenses | Remix lineage metadata auto-attached from source, shown in cards/dialog/export, plain-language license picker EN/FA |
| Showcase export leaks secrets or needs GitHub tokens | ZIP contains only template IR/safe metadata/README/LICENSE; no tokens requested; GitHub issue link uses public unauthenticated issue creation |
| AI costs/keys leak or runaway spend | Keys only via `.env`; per-process `BOTFORGE_AI_MAX_CALLS` cap with fallback; mocked/offline tests; no key stored in IR/exports/localStorage |
| Bot memory stores sensitive data or leaks between users | Memory keys scoped `memory:<user_id>:<key>`, designer warning against passwords/tokens, per-user recall tests |

