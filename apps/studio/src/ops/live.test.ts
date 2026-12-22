import { describe, expect, it } from "vitest";

import {
  backupAndRollbackPlan,
  deployPlan,
  evaluateAlerts,
  evaluateHealth,
  filterLogs,
  redactLogLine,
  validateDeployTarget,
  zeroDowntimePlan,
} from "./live";

describe("stage 36 live ops planning, health, alerts, logs and rollback", () => {
  it("validates deploy targets and builds safe deploy plans", () => {
    expect(validateDeployTarget(null)).toEqual({ ok: false, error: "target-not-object" });
    expect(validateDeployTarget({ kind: "ftp", host: "x" })).toEqual({
      ok: false,
      error: "bad-kind",
    });
    expect(validateDeployTarget({ kind: "vps", host: "bad host!", port: 8080 })).toEqual({
      ok: false,
      error: "bad-host",
    });
    expect(validateDeployTarget({ kind: "docker", host: "bot.test", port: 70000 })).toEqual({
      ok: false,
      error: "bad-port",
    });
    const valid = validateDeployTarget({
      kind: "docker",
      host: "bot.test",
      port: 8080,
      replicas: 3,
      healthPath: "/health",
    });
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const plan = deployPlan(valid.target, "3.0.0");
    expect(plan.map((step) => step.id)).toEqual(["build", "migrate", "push", "roll", "health"]);
    expect(plan.every((step) => step.reversible)).toBe(true);
    const vps = validateDeployTarget({ kind: "vps", host: "1.2.3.4", port: 80, replicas: 1 });
    expect(
      vps.ok && deployPlan(vps.target).some((step) => step.command.includes("systemctl")),
    ).toBe(true);
  });

  it("creates zero-downtime rollout and rollback plans", () => {
    const plan = zeroDowntimePlan("3.0.0", "2.0.0", 4);
    expect(plan.minHealthyReplicas).toBe(2);
    expect(plan.steps.join(" ")).toContain("3.0.0");
    expect(plan.rollbackCommand).toContain("--to 2.0.0");
    expect(backupAndRollbackPlan("3.0.0", "2.0.0")).toMatchObject({
      backup: expect.stringContaining("--encrypted"),
      restore: expect.stringContaining("--drill"),
      rollback: expect.stringContaining("--keep-data"),
    });
  });

  it("evaluates weighted health checks and alert rules", () => {
    expect(evaluateHealth([])).toMatchObject({ status: "unhealthy", score: 0 });
    expect(
      evaluateHealth([
        { name: "api", ok: true, latencyMs: 20 },
        { name: "db", ok: true, latencyMs: 5 },
      ]),
    ).toEqual({
      status: "healthy",
      score: 100,
      failed: [],
    });
    expect(
      evaluateHealth([
        { name: "api", ok: true, latencyMs: 20, weight: 3 },
        { name: "db", ok: false, latencyMs: 5 },
      ]),
    ).toMatchObject({
      status: "degraded",
      score: 75,
      failed: ["db"],
    });
    expect(
      evaluateHealth([
        { name: "api", ok: false, latencyMs: 20 },
        { name: "db", ok: false, latencyMs: 5 },
      ]),
    ).toMatchObject({
      status: "unhealthy",
      score: 0,
    });
    const rules = [
      {
        id: "err",
        metric: "errorRate" as const,
        threshold: 5,
        comparison: ">" as const,
        message: "High errors",
      },
      {
        id: "lat",
        metric: "latencyMs" as const,
        threshold: 500,
        comparison: ">=" as const,
        message: "Slow",
      },
      {
        id: "disk",
        metric: "diskPercent" as const,
        threshold: 90,
        comparison: ">" as const,
        message: "Disk",
      },
    ];
    expect(
      evaluateAlerts({ errorRate: 5, latencyMs: 500, queueDepth: 0, diskPercent: 70 }, rules).map(
        (rule) => rule.id,
      ),
    ).toEqual(["lat"]);
    expect(
      evaluateAlerts({ errorRate: 8, latencyMs: 100, queueDepth: 0, diskPercent: 95 }, rules).map(
        (rule) => rule.id,
      ),
    ).toEqual(["err", "disk"]);
  });

  it("redacts logs, filters entries and never leaks secrets", () => {
    const token = ["ghp_", "abcdefghijklmnopqrstuvwxyz123456"].join("");
    expect(
      redactLogLine(`Authorization: Bearer abcdefghijk token=supersecret123 ${token}`),
    ).not.toContain("supersecret123");
    expect(redactLogLine(`Bearer abcdefghijk`)).toBe("Bearer [redacted]");
    const entries = [
      { ts: "1", level: "info" as const, message: "started" },
      { ts: "2", level: "error" as const, message: `failed ${token}` },
      { ts: "3", level: "debug" as const, message: "noise" },
    ];
    const filtered = filterLogs(entries, { level: "warn", search: "failed" });
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.message).not.toContain(token);
    expect(filterLogs(entries, { level: "debug", limit: 2 })).toHaveLength(2);
  });
});
