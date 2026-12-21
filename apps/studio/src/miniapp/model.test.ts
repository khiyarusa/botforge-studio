import { describe, expect, it } from "vitest";

import { defaultMiniApp, normalizeMiniApp, parseMiniAppScore, validateMiniApp } from "./model";
import { renderMiniAppPreviewHtml } from "./preview";

describe("mini app model and preview (stage 17)", () => {
  it("normalizes unsafe config and reports validation issues", () => {
    const normalized = normalizeMiniApp({
      id: "coin_rush",
      enabled: true,
      title: "  Coin rush  ",
      heading: "Tap fast",
      accentColor: "red; background:url(x)",
      durationSeconds: 999,
      pointsPerTap: 0,
      openButton: "Play",
      submitLabel: "Send",
      leaderboardSize: -3,
    });
    expect(normalized).toMatchObject({
      title: "Coin rush",
      accentColor: "#5b3fd6",
      durationSeconds: 120,
      pointsPerTap: 1,
      leaderboardSize: 1,
    });
    expect(validateMiniApp(normalized!)).toEqual([]);
    expect(normalizeMiniApp("nope")).toBeUndefined();

    const broken = { ...defaultMiniApp(), title: "", accentColor: "blue", durationSeconds: 2 };
    expect(validateMiniApp(broken)).toEqual(
      expect.arrayContaining(["title", "accentColor", "durationSeconds"]),
    );
  });

  it("validates untrusted mini app score payloads strictly", () => {
    expect(parseMiniAppScore('{"v":1,"game":"tap","score":42,"duration":15}')).toBe(42);
    expect(parseMiniAppScore('{"v":1,"game":"tap","score":0,"duration":5}')).toBe(0);
    for (const bad of [
      '{"v":1,"game":"tap","score":-1,"duration":15}',
      '{"v":1,"game":"tap","score":100001,"duration":15}',
      '{"v":1,"game":"tap","score":1.5,"duration":15}',
      '{"v":1,"game":"tap","score":"42","duration":15}',
      '{"v":2,"game":"tap","score":5,"duration":15}',
      '{"v":1,"game":"other","score":5,"duration":15}',
      '{"v":1,"game":"tap","score":5,"duration":121}',
      '{"v":1,"game":"tap","score":5}',
      "not-json",
      "x".repeat(3000),
    ]) {
      expect(parseMiniAppScore(bad), bad.slice(0, 40)).toBe(0);
    }
    expect(parseMiniAppScore(undefined)).toBe(0);
    expect(parseMiniAppScore(null)).toBe(0);
  });

  it("renders an offline escaped preview with CSP and no bot token", () => {
    const config = {
      ...defaultMiniApp(),
      title: "</script><script>alert(1)</script>",
      heading: "Tap <b>coins</b>",
      accentColor: "javascript:alert(1)",
      durationSeconds: 30,
      pointsPerTap: 3,
    };
    const html = renderMiniAppPreviewHtml(config);
    expect(html).toContain("Content-Security-Policy");
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain("&lt;/script&gt;");
    expect(html).not.toContain("</script><script>alert(1)");
    expect(html).not.toContain("telegram.org");
    expect(html).not.toContain("TELEGRAM_BOT_TOKEN");
    expect(html).toContain("--accent: #5b3fd6");
    expect(html).toContain("durationSeconds: 30");
    expect(html).toContain("pointsPerTap: 3");
    expect(html).toContain("Preview only");
  });
});
