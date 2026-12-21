# امنیت و حریم خصوصی

توکن و کلید فقط در .env کاربر می‌ماند و هرگز داخل بلوک، فایل پروژه، خروجی، لاگ یا کامیت نمی‌آید. بلوک‌های خطرناک تأیید می‌خواهند. افزونه و قالب جامعه قبل از انتشار بررسی می‌شوند. اپ بدون حساب کاربری و آفلاین هم کار می‌کند و داده‌ای بی‌اجازه نمی‌فرستد.

## Stage 25 — secret rotation and supply chain
- Secret rotation runbook: `docs/33-runtime-hardening.md` (Telegram token via BotFather revoke, webhook secret + setWebhook, admin token, AI/email/API keys, Redis URL). Secrets stay in environment/secret store only; generated adapters sanitize logs and read env per start.
- Exported projects ship minimal pinned dependencies, lockfiles, CycloneDX SBOM (`sbom.cdx.json`), and pass an OSV vulnerability scan in template CI; Docker builds use lockfiles (`pip -r requirements.lock`, `npm ci`, `cargo --locked`).

