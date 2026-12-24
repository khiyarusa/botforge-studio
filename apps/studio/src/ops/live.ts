export type DeployTargetKind = "vps" | "docker" | "serverless";

export interface DeployTarget {
  kind: DeployTargetKind;
  host: string;
  port: number;
  replicas: number;
  healthPath: string;
  image?: string;
}

export interface LiveOpsPlanStep {
  id: string;
  title: string;
  command: string;
  reversible: boolean;
}

export interface HealthCheck {
  name: string;
  ok: boolean;
  latencyMs: number;
  weight?: number;
}

export interface AlertRule {
  id: string;
  metric: "errorRate" | "latencyMs" | "queueDepth" | "diskPercent";
  threshold: number;
  comparison: ">" | ">=";
  message: string;
}

export interface LogEntry {
  ts: string;
  level: "debug" | "info" | "warn" | "error";
  message: string;
}

export function validateDeployTarget(
  raw: unknown,
): { ok: true; target: DeployTarget } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "target-not-object" };
  const record = raw as Partial<DeployTarget>;
  if (!["vps", "docker", "serverless"].includes(String(record.kind)))
    return { ok: false, error: "bad-kind" };
  const host = typeof record.host === "string" ? record.host.trim() : "";
  if (!/^[a-zA-Z0-9.-]{2,120}$/.test(host) && record.kind !== "serverless")
    return { ok: false, error: "bad-host" };
  const port = Number(record.port ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { ok: false, error: "bad-port" };
  const replicas = Number(record.replicas ?? 1);
  if (!Number.isInteger(replicas) || replicas < 1 || replicas > 50)
    return { ok: false, error: "bad-replicas" };
  const healthPath =
    typeof record.healthPath === "string" && record.healthPath.startsWith("/")
      ? record.healthPath.slice(0, 120)
      : "/health";
  const image =
    typeof record.image === "string" &&
    /^[a-z0-9._/-]{2,120}:[\w.-]{1,40}$/i.test(record.image.trim())
      ? record.image.trim()
      : record.kind === "docker"
        ? "botforge/bot:6.0.0"
        : undefined;
  return {
    ok: true,
    target: {
      kind: record.kind as DeployTargetKind,
      host,
      port,
      replicas,
      healthPath,
      ...(image ? { image } : {}),
    },
  };
}

export function deployPlan(target: DeployTarget, version = "6.0.0"): LiveOpsPlanStep[] {
  const base = [
    {
      id: "build",
      title: `Build release ${version}`,
      command: `botforge export --release ${version} && docker build -t botforge/bot:${version} .`,
      reversible: true,
    },
    {
      id: "migrate",
      title: "Apply safe database migrations",
      command: "botforge migrate --safe --backup-before",
      reversible: true,
    },
  ];
  if (target.kind === "vps") {
    return [
      ...base,
      {
        id: "upload",
        title: "Upload image to VPS",
        command: `scp release.tar.gz ${target.host}:/opt/botforge/`,
        reversible: true,
      },
      {
        id: "health",
        title: "Verify health check",
        command: `curl -fsS http://${target.host}:${target.port}${target.healthPath}`,
        reversible: true,
      },
      {
        id: "switch",
        title: "Switch systemd release symlink",
        command: `ssh ${target.host} 'systemctl reload botforge'`,
        reversible: true,
      },
    ];
  }
  if (target.kind === "docker") {
    return [
      ...base,
      {
        id: "push",
        title: "Push container image",
        command: `docker push ${target.image ?? `botforge/bot:${version}`}`,
        reversible: true,
      },
      {
        id: "roll",
        title: "Rolling update replicas",
        command: `docker compose up -d --no-deps --scale bot=${target.replicas} bot`,
        reversible: true,
      },
      {
        id: "health",
        title: "Verify health check",
        command: `curl -fsS http://${target.host}:${target.port}${target.healthPath}`,
        reversible: true,
      },
    ];
  }
  return [
    ...base,
    {
      id: "package",
      title: "Package serverless handler",
      command: `botforge deploy serverless --out dist/serverless-${version}`,
      reversible: true,
    },
    {
      id: "publish",
      title: "Publish function version",
      command: `botforge publish serverless --version ${version} --alias live`,
      reversible: true,
    },
    {
      id: "health",
      title: "Verify health check",
      command: `curl -fsS https://${target.host || "app.example.com"}${target.healthPath}`,
      reversible: true,
    },
  ];
}

export function zeroDowntimePlan(
  nextVersion: string,
  previousVersion: string,
  replicas: number,
): {
  steps: string[];
  rollbackCommand: string;
  minHealthyReplicas: number;
  note: string;
} {
  const safeReplicas = Math.max(1, Math.min(50, Math.trunc(replicas)));
  const minHealthy = Math.max(1, Math.ceil(safeReplicas / 2));
  return {
    steps: [
      `Start ${minHealthy} new replica(s) on version ${nextVersion} while old replicas stay live`,
      "Wait for readiness /health and error-rate check before sending traffic",
      "Shift traffic gradually to new replicas and watch alerts for 5 minutes",
      `Drain and stop old replicas on version ${previousVersion}`,
    ],
    rollbackCommand: `botforge rollback --to ${previousVersion} --replicas ${safeReplicas}`,
    minHealthyReplicas: minHealthy,
    note: "Keep at least half of the replicas healthy during rollout; abort if health or alerts fail.",
  };
}

export function evaluateHealth(checks: readonly HealthCheck[]): {
  status: "healthy" | "degraded" | "unhealthy";
  score: number;
  failed: string[];
} {
  if (checks.length === 0) return { status: "unhealthy", score: 0, failed: ["no-checks"] };
  let total = 0;
  let passed = 0;
  const failed: string[] = [];
  for (const check of checks) {
    const weight = Math.max(1, Math.min(10, check.weight ?? 1));
    total += weight;
    if (check.ok) passed += weight;
    else failed.push(check.name);
  }
  const score = total > 0 ? Math.round((passed / total) * 1000) / 10 : 0;
  return {
    status: failed.length === 0 ? "healthy" : score >= 50 ? "degraded" : "unhealthy",
    score,
    failed,
  };
}

export function evaluateAlerts(
  metrics: Record<AlertRule["metric"], number>,
  rules: readonly AlertRule[],
): AlertRule[] {
  return rules.filter((rule) => {
    const value = metrics[rule.metric] ?? 0;
    return rule.comparison === ">" ? value > rule.threshold : value >= rule.threshold;
  });
}

export function redactLogLine(line: string): string {
  return line
    .replace(/\b(?:token|secret|password|api[_-]?key)\s*[:=]\s*\S+/gi, "$1=[redacted]")
    .replace(/\b(?:ghp_|github_pat_|sk-|AKIA)[A-Za-z0-9_-]{8,}/g, "[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [redacted]");
}

export function filterLogs(
  entries: readonly LogEntry[],
  options: { level?: LogEntry["level"] | "all"; search?: string; limit?: number } = {},
): LogEntry[] {
  const ranks: Record<LogEntry["level"], number> = { debug: 0, info: 1, warn: 2, error: 3 };
  const minimum = options.level && options.level !== "all" ? ranks[options.level] : 0;
  const needle = (options.search ?? "").trim().toLowerCase();
  return entries
    .filter((entry) => ranks[entry.level] >= minimum)
    .filter((entry) => !needle || redactLogLine(entry.message).toLowerCase().includes(needle))
    .slice(0, Math.max(1, Math.min(500, options.limit ?? 100)))
    .map((entry) => ({ ...entry, message: redactLogLine(entry.message) }));
}

export function backupAndRollbackPlan(
  version: string,
  previousVersion: string,
): { backup: string; restore: string; rollback: string } {
  return {
    backup: `botforge backup --encrypted --out backups/pre-${version}-<date>.bfbackup`,
    restore: `botforge restore --file backups/pre-${version}-<date>.bfbackup --drill`,
    rollback: `botforge rollback --to ${previousVersion} --keep-data`,
  };
}
