# BotForge Studio v5 — Security, privacy & reliability review

| Area | Control | Evidence |
| --- | --- | --- |
| Tauri CSP | Strict `default-src 'self'` policy; Telegram/GitHub only in `connect-src`; no wildcard | `apps/studio/src-tauri/tauri.conf.json`, `v5/security.ts`, `v5-reliability.test.tsx` |
| Capabilities | Only `core:default`; no shell execute/spawn, no all-filesystem read/write, no unrestricted HTTP | `apps/studio/src-tauri/capabilities/default.json` |
| Secrets | Tokens in OS keychain only; exports blocked on planted token; logs/support bundles redact | `v5/token-vault.ts`, `v5/secret-scanner.ts`, `v5/export-deploy.test.ts` |
| Privacy | Zero telemetry by default, local crash reports opt-in, in-app fa/en privacy details, support bundle lists exact items | `v5/privacy.ts`, `AdvancedPanel`, `v5-reliability.test.tsx` |
| Autosave | Write-ahead journal tested at every fault point and by real SIGKILL runs | `v5/journal.ts`, `docs/bench/v5-kill-test-report.json` |
| Backups | Versioned snapshots with checksums, diff preview and bundle import validation | `v5/backup-pro.ts`, `v5-reliability.test.tsx` |
| Dependencies | Lockfiles pinned, template SBOM OSV gate, license inventory | `.github/workflows/ci.yml`, `dependency_audit.mjs` |

Known limitations (honest): Windows code signing and updater secret are owner-only and not present in the repo; the installer is unsigned and documented with SmartScreen guidance and SHA-256 verification.
