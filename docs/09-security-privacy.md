# امنیت و حریم خصوصی

توکن و کلید فقط در .env کاربر می‌ماند و هرگز داخل بلوک، فایل پروژه، خروجی، لاگ یا کامیت نمی‌آید. بلوک‌های خطرناک تأیید می‌خواهند. افزونه و قالب جامعه قبل از انتشار بررسی می‌شوند. اپ بدون حساب کاربری و آفلاین هم کار می‌کند و داده‌ای بی‌اجازه نمی‌فرستد.

## Stage 25 — secret rotation and supply chain
- Secret rotation runbook: `docs/33-runtime-hardening.md` (Telegram token via BotFather revoke, webhook secret + setWebhook, admin token, AI/email/API keys, Redis URL). Secrets stay in environment/secret store only; generated adapters sanitize logs and read env per start.
- Exported projects ship minimal pinned dependencies, lockfiles, CycloneDX SBOM (`sbom.cdx.json`), and pass an OSV vulnerability scan in template CI; Docker builds use lockfiles (`pip -r requirements.lock`, `npm ci`, `cargo --locked`).

## Stage 26 — encrypted backups, per-bot keychain and private analytics
- Project backups are encrypted client-side with AES-256-GCM + PBKDF2-SHA256 when a passphrase is used; tokens/passphrases stay in memory and are never stored. Bot backup restore endpoints require the admin Bearer token and validate payload shape.
- Per-bot secrets live only in the OS keychain (`bot_secret_*` Tauri commands scoped by `projectId:profileId`); profile metadata in localStorage contains no secrets.
- Analytics stores only event/funnel names and counts; user ids are one-way hashed with FNV-1a 32-bit (no raw ids or message content). All analytics stay self-hosted in bot tables/admin backup.

## Stage 28 — marketplace trust and moderation privacy
- Community packages are scanned offline in the studio for secrets, scripts, private URLs, dangerous blocks, malware commands and obfuscated payloads; nothing is executed and no content is uploaded to external scanners. Signed fixtures use a public verification key only; private signing keys are never committed.
- Unsigned/unknown-key packages require explicit user trust before import/publish/install/use. Reviews reject links/secrets/spam and are rate-limited; reports keep only item id/name, reason, short note and timestamps — never tokens, chats or personal data.
- GitHub showcase export downloads a local ZIP and opens a prefilled issue link; the studio never asks for or stores a GitHub token.

## Stage 31 — AI credentials, memory privacy and local moderation
- AI keys stay in `.env` only; generated helpers enforce `BOTFORGE_AI_MAX_CALLS` cost caps and never store keys in projects/exports. `ai_moderate` and `ai_intent` run locally with no network. Conversation memory stores only user-provided notes under `memory:<user_id>:<key>` in bot tables; the memory designer warns never to store passwords/tokens.

