import { describe, expect, it } from "vitest";

import {
  ANALYTICS_DAU_PREFIX,
  ANALYTICS_EVENT_PREFIX,
  ANALYTICS_FUNNEL_PREFIX,
  analyticsDau,
  analyticsErrorRate,
  analyticsEventCount,
  analyticsFromBotBackup,
  analyticsFunnelDropoffs,
  hashAnalyticsUser,
  recordAnalyticsEvent,
  recordAnalyticsFunnel,
  summarizeAnalyticsTables,
} from "./model";

describe("stage 26 privacy-friendly analytics helpers", () => {
  it("hashes user ids one-way with FNV-1a 32-bit", () => {
    expect(hashAnalyticsUser("1001")).toBe("2397cc57");
    expect(hashAnalyticsUser("1001")).toHaveLength(8);
    expect(hashAnalyticsUser("1001")).toBe(hashAnalyticsUser("1001"));
    expect(hashAnalyticsUser("1001")).not.toBe(hashAnalyticsUser("1002"));
    expect(hashAnalyticsUser("1001")).not.toContain("1001");
  });

  it("tracks events, DAU and funnel counts in privacy-safe tables", () => {
    const tables: Record<string, string> = {};
    const now = 5 * 86_400_000 + 1234;
    recordAnalyticsEvent(tables, " order_paid ", "1001", now);
    recordAnalyticsEvent(tables, "order_paid", "1002", now);
    recordAnalyticsEvent(tables, "", "1001", now);
    expect(tables[`${ANALYTICS_EVENT_PREFIX}order_paid`]).toBe("2");
    expect(tables[`${ANALYTICS_EVENT_PREFIX}event`]).toBe("1");
    expect(analyticsEventCount(tables, "order_paid")).toBe(2);
    expect(analyticsDau(tables, now)).toBe(2);
    expect(
      Object.keys(tables).filter((key) => key.startsWith(`${ANALYTICS_DAU_PREFIX}5:`)),
    ).toHaveLength(2);
    expect(Object.keys(tables).some((key) => key.includes("1001"))).toBe(false);
    recordAnalyticsFunnel(tables, "start", 1, "1001", now);
    recordAnalyticsFunnel(tables, "pay", 2, "1001", now);
    recordAnalyticsFunnel(tables, "pay", 2, "1002", now);
    expect(tables[`${ANALYTICS_FUNNEL_PREFIX}01:start`]).toBe("1");
    expect(tables[`${ANALYTICS_FUNNEL_PREFIX}02:pay`]).toBe("2");
  });

  it("summarizes analytics and computes error rate/funnel drop-off", () => {
    const tables: Record<string, string> = {
      "analytics:event:a": "10",
      "analytics:funnel:01:start": "10",
      "analytics:funnel:02:pay": "5",
      "analytics:dau:9:aa": "1",
      "analytics:dau:9:bb": "1",
    };
    const summary = summarizeAnalyticsTables(tables, 40, 2, 9 * 86_400_000);
    expect(summary.dau).toBe(2);
    expect(summary.errorRate).toBe(5);
    expect(summary.events).toEqual({ a: 10 });
    expect(summary.funnel).toEqual([
      { order: 1, step: "start", count: 10 },
      { order: 2, step: "pay", count: 5 },
    ]);
    expect(analyticsErrorRate(0, 5)).toBe(0);
    expect(analyticsFunnelDropoffs(summary.funnel)).toEqual([
      { order: 1, step: "start", count: 10, dropoffPercent: 0 },
      { order: 2, step: "pay", count: 5, dropoffPercent: 50 },
    ]);
  });

  it("parses bot backup JSON into an analytics summary", () => {
    const backup = {
      updates: 20,
      errors: 1,
      tables: { "analytics:event:buy": "4", "analytics:funnel:01:start": "3" },
    };
    expect(analyticsFromBotBackup(backup)).toMatchObject({
      errorRate: 5,
      events: { buy: 4 },
      funnel: [{ order: 1, step: "start", count: 3 }],
    });
    expect(analyticsFromBotBackup(null)).toBeNull();
    expect(analyticsFromBotBackup({ tables: {} })).toBeNull();
    expect(
      analyticsFromBotBackup({
        analytics: { dau: 7, events: { x: 1 }, funnel: [], errorRate: 2 },
      }),
    ).toEqual({ dau: 7, events: { x: 1 }, funnel: [], errorRate: 2 });
  });
});
