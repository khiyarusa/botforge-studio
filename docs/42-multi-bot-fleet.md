# Stage 35 — Multi-Bot Empire (v3)

Stage 35 adds multi-bot fleet management, team roles/permissions, cross-bot
event routing, shared database assignment and white-label branding.

## 1. Fleet, roles and cross-bot events

- `fleet/model.ts`: `FleetBot` metadata stores only name, username, token env
  variable (`SHOP_BOT_TOKEN` pattern), shared database id and enabled flag —
  never token values. Up to 20 bots per fleet, duplicate ids rejected, corrupt
  localStorage falls back safely (`botforge.fleet.v1`).
- Team roles (`owner`, `admin`, `builder`, `viewer`) map to explicit
  permissions (`editBlocks`, `export`, `deploy`, `manageBots`, `manageMembers`,
  `viewAnalytics`); `roleCan` enforces least privilege (builder cannot deploy,
  viewer read-only, only owner manages members).
- Cross-bot events validate distinct existing bots and unique
  from/to/event routes; `routeCrossBotEvent` resolves only enabled bots and
  truncates payload to 4000 chars.
- White-label config (`studioName`, hex `accent`, HTTPS `supportUrl`)
  normalizes/rejects unsafe values and renders safe CSS variables.

## 2. UI & tests

- `FleetDialog` (editor toolbar forge button, EN/FA): role picker with
  permission checklist, add/remove bots with shared database, cross-bot route
  builder + payload test, white-label editor + CSS preview.
- Tests: `fleet/model.test.ts` (4) and `Stage35Fleet.test.tsx` (2 EN/FA).
  Total TS **351** (339 studio + 8 UI + 4 blocks); Rust 80.
- axe-core **22 screens** 0 serious/critical; **62 PNG** screenshots including
  `en-fleet` and `fa-fleet`. Budgets: 5 chunks, entry 164,629 B gzip, total JS
  508,134 B gzip (<512,000), CSS 22,870 B gzip, largest raw 829,304 B.

## 3. Honest notes

- Cross-bot routing is a pure planning/dispatch helper in the studio; runtime
  transport between deployed bots belongs to Live Ops (stage 36) and export
  deployment docs. Shared databases reuse the stage-26 DB designer/seed model.
