# Stage 36 — Live Ops (v3)

Stage 36 adds live operations planning around the existing deploy wizard,
admin/ops endpoints and backups: validated deploy targets (VPS/Docker/
serverless), zero-downtime rollout with rollback, weighted health evaluation,
alert rule evaluation, secret-redacting log filtering, and backup/restore/
rollback run plans.

## Modules & guarantees

- `ops/live.ts`:
  - `validateDeployTarget` rejects unsafe kinds/hosts/ports/replicas and
    sanitizes health paths/images; `deployPlan` emits reversible build,
    migration, upload/push/publish and health-check steps per target.
  - `zeroDowntimePlan` keeps at least half the replicas healthy, checks health
    before traffic shift and returns an explicit rollback command.
  - `evaluateHealth` computes weighted health score/status/failed checks;
    `evaluateAlerts` evaluates `>`, `>=` rules for error rate, latency, queue
    depth and disk.
  - `redactLogLine`/`filterLogs` strip GitHub/OpenAI/token/Bearer secrets before
    display or search; limit bounded to 500 entries.
  - `backupAndRollbackPlan` produces encrypted backup, restore drill and
    keep-data rollback commands.
- Runtime tools remain the stage-18 ops endpoints (`/health`, `/admin/api/*`),
  generated admin panel, stage-25 graceful shutdown/failover/queue backpressure
  and stage-26 encrypted backups/restore drill.
- Tests: `ops/live.test.ts` (4 tests). Total TS **355** (343 studio + 8 UI +
  4 blocks); Rust 80. No new UI surface or locale keys were added; 62
  screenshots and 22 axe screens remain valid; frontend budget unchanged
  (entry 164,629 B gzip, total JS 508,134 B gzip, CSS 22,870 B gzip, largest
  raw 829,304 B).

## Honest gaps

- Real VPS/serverless providers are not called from tests (no accounts/
  secrets); plans are deterministic commands reviewed by humans or CI deploy
  jobs. Manual production rollout/rollback should follow the generated plan.
