export const ANALYTICS_EVENT_PREFIX = "analytics:event:";
export const ANALYTICS_FUNNEL_PREFIX = "analytics:funnel:";
export const ANALYTICS_DAU_PREFIX = "analytics:dau:";

/** Stable FNV-1a 32-bit hash of the opaque user id (privacy: no raw ids stored). */
export function hashAnalyticsUser(userId: string): string {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(userId)) {
    hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function analyticsDay(nowMs: number): number {
  return Math.floor(nowMs / 86_400_000);
}

function padOrder(order: number): string {
  return String(Math.min(50, Math.max(1, Math.round(order)))).padStart(2, "0");
}

export function recordAnalyticsEvent(
  tables: Record<string, string>,
  eventName: string,
  userId: string,
  nowMs: number,
): { eventKey: string; eventValue: string; dauKey: string } {
  const cleaned = eventName.trim().slice(0, 80) || "event";
  const eventKey = `${ANALYTICS_EVENT_PREFIX}${cleaned}`;
  const next = Number(tables[eventKey] ?? "0") + 1;
  const eventValue = String(Number.isFinite(next) ? Math.max(0, Math.trunc(next)) : 1);
  tables[eventKey] = eventValue;
  const dauKey = `${ANALYTICS_DAU_PREFIX}${analyticsDay(nowMs)}:${hashAnalyticsUser(userId)}`;
  tables[dauKey] = "1";
  return { eventKey, eventValue, dauKey };
}

export function recordAnalyticsFunnel(
  tables: Record<string, string>,
  step: string,
  order: number,
  userId: string,
  nowMs: number,
): { key: string; value: string } {
  const cleaned = step.trim().slice(0, 80) || "step";
  const key = `${ANALYTICS_FUNNEL_PREFIX}${padOrder(order)}:${cleaned}`;
  const next = Number(tables[key] ?? "0") + 1;
  const value = String(Number.isFinite(next) ? Math.max(0, Math.trunc(next)) : 1);
  tables[key] = value;
  void userId;
  void nowMs;
  return { key, value };
}

export function analyticsEventCount(tables: Record<string, string>, eventName: string): number {
  const cleaned = eventName.trim().slice(0, 80) || "event";
  const parsed = Number(tables[`${ANALYTICS_EVENT_PREFIX}${cleaned}`] ?? "0");
  return Number.isFinite(parsed) ? parsed : 0;
}

export function analyticsDau(tables: Record<string, string>, nowMs: number): number {
  const prefix = `${ANALYTICS_DAU_PREFIX}${analyticsDay(nowMs)}:`;
  return Object.keys(tables).filter((key) => key.startsWith(prefix)).length;
}

export function analyticsErrorRate(updates: number, errors: number): number {
  if (!Number.isFinite(updates) || updates <= 0) {
    return 0;
  }
  const safeErrors = Number.isFinite(errors) ? Math.max(0, errors) : 0;
  return Math.round((safeErrors / updates) * 10_000) / 100;
}

export interface AnalyticsSummary {
  dau: number;
  events: Record<string, number>;
  funnel: Array<{ order: number; step: string; count: number }>;
  errorRate: number;
}

export function summarizeAnalyticsTables(
  tables: Record<string, string>,
  updates: number,
  errors: number,
  nowMs = Date.now(),
): AnalyticsSummary {
  const events: Record<string, number> = {};
  const funnelMap = new Map<string, { order: number; step: string; count: number }>();
  for (const [key, value] of Object.entries(tables)) {
    if (key.startsWith(ANALYTICS_EVENT_PREFIX)) {
      const name = key.slice(ANALYTICS_EVENT_PREFIX.length);
      const parsed = Number(value);
      events[name] = Number.isFinite(parsed) ? parsed : 0;
    } else if (key.startsWith(ANALYTICS_FUNNEL_PREFIX)) {
      const rest = key.slice(ANALYTICS_FUNNEL_PREFIX.length);
      const separator = rest.indexOf(":");
      if (separator <= 0) {
        continue;
      }
      const order = Number(rest.slice(0, separator));
      const step = rest.slice(separator + 1);
      const parsed = Number(value);
      funnelMap.set(key, {
        order: Number.isFinite(order) ? order : 0,
        step,
        count: Number.isFinite(parsed) ? parsed : 0,
      });
    }
  }
  return {
    dau: analyticsDau(tables, nowMs),
    events,
    funnel: [...funnelMap.values()].sort(
      (a, b) => a.order - b.order || a.step.localeCompare(b.step),
    ),
    errorRate: analyticsErrorRate(updates, errors),
  };
}

export interface BotBackupAnalyticsSource {
  tables?: Record<string, string>;
  updates?: number;
  errors?: number;
  analytics?: AnalyticsSummary;
}

export function analyticsFromBotBackup(raw: unknown): AnalyticsSummary | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const tables: Record<string, string> = {};
  if (record.tables && typeof record.tables === "object" && !Array.isArray(record.tables)) {
    for (const [key, value] of Object.entries(record.tables as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number") {
        tables[key] = String(value);
      }
    }
  }
  if (
    record.analytics &&
    typeof record.analytics === "object" &&
    !Array.isArray(record.analytics)
  ) {
    const summary = record.analytics as Partial<AnalyticsSummary>;
    if (typeof summary.dau === "number" && summary.events && Array.isArray(summary.funnel)) {
      return {
        dau: summary.dau,
        events: summary.events,
        funnel: summary.funnel,
        errorRate: typeof summary.errorRate === "number" ? summary.errorRate : 0,
      };
    }
  }
  if (Object.keys(tables).length === 0) {
    return null;
  }
  const updates = typeof record.updates === "number" ? record.updates : 0;
  const errors = typeof record.errors === "number" ? record.errors : 0;
  return summarizeAnalyticsTables(tables, updates, errors);
}

export function analyticsFunnelDropoffs(
  funnel: readonly { order: number; step: string; count: number }[],
): Array<{ step: string; count: number; dropoffPercent: number }> {
  return funnel.map((item, index) => {
    const previous = index === 0 ? item.count : (funnel[index - 1]?.count ?? item.count);
    const dropoff =
      index === 0 || previous <= 0
        ? 0
        : Math.round(((previous - item.count) / previous) * 1000) / 10;
    return { ...item, dropoffPercent: Math.max(0, dropoff) };
  });
}
