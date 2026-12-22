# Stage 33 — Mini Apps Pro (v3)

Stage 33 upgrades the Mini App designer with themes, device-size previews,
Telegram initData auth validation, offline cache helpers and exact minor-unit
in-app payments.

## 1. Themes & device previews

- `miniapp/pro.ts` defines four accessible themes (`classic`, `dusk`, `neon`,
  `pastel`) and three device presets (`phone` 390×844, `tablet` 768×1024,
  `desktop` 1280×800).
- `renderMiniAppPreviewHtml(miniApp, { theme, device })` injects theme CSS
  variables and `data-theme`/`data-device` markers; the offline sandboxed
  preview keeps CSP (`default-src 'none'`, no network, no bot token).
- `MiniAppDialog` adds a theme selector, Phone/Tablet/Desktop preview buttons
  and EN/FA notes for offline cache, auth validation and payments.

## 2. Auth validation, offline cache and payments

- **Telegram auth validation:** `verifyTelegramInitData(initData, botToken,
  { now, maxAgeSeconds = 3600 })` verifies HMAC-SHA256 per Telegram WebApp spec
  (secret = HMAC("WebAppData", bot_token)), enforces `auth_date` freshness,
  rejects tampered/missing hashes and returns `userId` without exposing or
  storing the bot token. Tested with WebCrypto generated signatures, wrong
  token, tampering, expiry and malformed payloads.
- **Offline cache:** `writeMiniAppCache`/`readMiniAppCache` store up to 20 small
  entries (≤64KB each) under `botforge.miniapp.cache.v1` with corrupt-storage
  fallback; `miniAppOfflineManifest` lists leaderboard + cache keys.
- **In-app payments:** `createMiniAppPayment` creates idempotent
  `telegram_payments` orders with exact minor units through the stage-32
  commerce engine; `applyMiniAppPayment` wraps payment webhook validation/dedupe
  and replay tests.

## 3. Evidence

- Tests: `miniapp/pro.test.ts` (4 tests) and `Stage33MiniAppPro.test.tsx`
  (2 tests, EN/FA + preview switching). Total TS **339** (327 studio + 8 UI +
  4 blocks); Rust 80.
- axe-core **20 screens** 0 serious/critical (Mini App pro dialog scanned);
  **58 PNG** screenshots including `en-miniapp-pro` and `fa-miniapp-pro`.
- Budgets: 5 chunks, entry 158,717 B gzip, total JS 499,372 B gzip, CSS 22,852
  B gzip, largest raw 829,304 B — all within stage 19 budgets.
