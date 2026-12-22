import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  MINIAPP_CACHE_KEY,
  MINIAPP_DEVICES,
  MINIAPP_THEMES,
  applyMiniAppPayment,
  createMiniAppPayment,
  miniAppOfflineManifest,
  miniAppThemeCss,
  readMiniAppCache,
  verifyTelegramInitData,
  writeMiniAppCache,
} from "./pro";
import { defaultMiniApp } from "./model";
import { emptyCommerceStore } from "../commerce/model";

async function signInitData(fields: Record<string, string>, token: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle ?? webcrypto.subtle;
  const key = await subtle.importKey(
    "raw",
    new TextEncoder().encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const secret = new Uint8Array(await subtle.sign("HMAC", key, new TextEncoder().encode(token)));
  const dataCheck = Object.keys(fields)
    .sort()
    .map((name) => `${name}=${fields[name]}`)
    .join("\n");
  const key2 = await subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const hash = [
    ...new Uint8Array(await subtle.sign("HMAC", key2, new TextEncoder().encode(dataCheck))),
  ]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const params = new URLSearchParams({ ...fields, hash });
  return params.toString();
}

describe("stage 33 mini apps pro", () => {
  it("provides four themes, device presets and themed preview CSS", () => {
    expect(Object.keys(MINIAPP_THEMES)).toEqual(["classic", "dusk", "neon", "pastel"]);
    expect(MINIAPP_DEVICES.phone.width).toBe(390);
    expect(MINIAPP_DEVICES.tablet.width).toBe(768);
    expect(MINIAPP_DEVICES.desktop.width).toBe(1280);
    expect(miniAppThemeCss("dusk")).toContain("--bg: #171224");
    expect(miniAppThemeCss("neon", "#ff0000")).toContain("--accent: #ff0000");
    expect(miniAppOfflineManifest(defaultMiniApp())).toMatchObject({ offlineReady: true });
  });

  it("validates Telegram initData HMAC-SHA256, expiry and tampering", async () => {
    if (!globalThis.crypto?.subtle) {
      Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
    }
    const now = 1_800_000_000;
    const fields = {
      auth_date: String(now - 10),
      query_id: "AAE",
      user: JSON.stringify({ id: 4242, first_name: "Mina" }),
    };
    const initData = await signInitData(fields, "123456:SECRET");
    const valid = await verifyTelegramInitData(initData, "123456:SECRET", { now });
    expect(valid).toMatchObject({ ok: true, userId: "4242" });
    expect(await verifyTelegramInitData(initData, "wrong-token", { now })).toEqual({
      ok: false,
      error: "invalid-hash",
    });
    expect(
      await verifyTelegramInitData(initData.replace("AAE", "BAD"), "123456:SECRET", { now }),
    ).toEqual({ ok: false, error: "invalid-hash" });
    expect(
      await verifyTelegramInitData(initData, "123456:SECRET", {
        now: now + 7200,
        maxAgeSeconds: 3600,
      }),
    ).toEqual({ ok: false, error: "expired" });
    expect(await verifyTelegramInitData("user=%7B%7D", "123456:SECRET", { now })).toEqual({
      ok: false,
      error: "missing-hash",
    });
    expect(await verifyTelegramInitData(initData, "", { now })).toEqual({
      ok: false,
      error: "crypto-unavailable",
    });
  });

  it("caches small offline payloads safely", () => {
    window.localStorage.clear();
    expect(writeMiniAppCache("leaderboard", "42")).toBe(true);
    expect(readMiniAppCache("leaderboard")).toBe("42");
    expect(writeMiniAppCache("bad", "x".repeat(65_000))).toBe(false);
    expect(writeMiniAppCache("a", "1")).toBe(false);
    window.localStorage.setItem(MINIAPP_CACHE_KEY, "{broken");
    expect(readMiniAppCache("leaderboard")).toBeNull();
  });

  it("creates idempotent Telegram mini app payments and applies webhooks", () => {
    const first = createMiniAppPayment(emptyCommerceStore(), {
      item: "Extra lives",
      priceMinor: 250,
      userId: "u1",
      idempotencyKey: "mini-key-1",
      now: 5000,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.request.provider).toBe("telegram_payments");
    expect(first.request.order.totalMinor).toBe(250);
    const replay = createMiniAppPayment(first.store, {
      item: "Extra lives",
      priceMinor: 250,
      userId: "u1",
      idempotencyKey: "mini-key-1",
    });
    expect(replay.ok && replay.replayed).toBe(true);
    if (!replay.ok) return;
    const event = {
      eventId: "mini-evt-1",
      orderId: replay.request.order.id,
      provider: "telegram_payments" as const,
      status: "paid" as const,
      amountMinor: 250,
      currency: "USD" as const,
    };
    const paid = applyMiniAppPayment(replay.store, event);
    expect(paid).toMatchObject({ ok: true, duplicate: false });
    if (!paid.ok) return;
    expect(paid.order.status).toBe("paid");
    expect(applyMiniAppPayment(paid.store, event)).toMatchObject({ ok: true, duplicate: true });
  });
});
