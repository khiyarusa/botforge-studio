import { describe, expect, it, vi } from "vitest";

import {
  checkBotToken,
  checkHealth,
  checkWebhook,
  isValidHealthUrl,
  isValidTelegramToken,
  registerWebhook,
} from "./telegram";

const TOKEN = "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("deployment live checks (stage 18)", () => {
  it("validates token and health URL shapes", () => {
    expect(isValidTelegramToken(TOKEN)).toBe(true);
    expect(isValidTelegramToken("not-a-token")).toBe(false);
    expect(isValidTelegramToken("abc:ABCDEFGHIJKLMNOPQRSTUVWXYZ")).toBe(false);
    expect(isValidHealthUrl("https://bot.example.com")).toBe(true);
    expect(isValidHealthUrl("http://127.0.0.1:8081")).toBe(true);
    expect(isValidHealthUrl("http://bot.example.com")).toBe(false);
    expect(isValidHealthUrl("https://user:pass@bot.example.com")).toBe(false);
  });

  it("checks the bot token through getMe without returning the token", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toContain("/getMe");
      return jsonResponse({
        ok: true,
        result: { id: 1, username: "demo_bot", first_name: "Demo" },
      });
    });
    const ok = await checkBotToken(TOKEN, fetchMock as unknown as typeof fetch);
    expect(ok).toEqual({
      ok: true,
      value: { id: 1, username: "demo_bot", name: "Demo" },
    });
    expect(JSON.stringify(ok)).not.toContain(TOKEN);

    const badShape = await checkBotToken("bad", fetchMock as unknown as typeof fetch);
    expect(badShape).toEqual({ ok: false, error: "token-shape" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const rejected = await checkBotToken(TOKEN, (async () =>
      jsonResponse({ ok: false, description: "Unauthorized" }, 401)) as unknown as typeof fetch);
    expect(rejected).toEqual({ ok: false, error: "telegram" });
    const network = await checkBotToken(TOKEN, (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch);
    expect(network).toEqual({ ok: false, error: "network" });
  });

  it("checks, registers webhooks and verifies health", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/getWebhookInfo")) {
        return jsonResponse({
          ok: true,
          result: {
            url: "https://bot.example.com/telegram",
            pending_update_count: 2,
            last_error_message: "",
          },
        });
      }
      if (url.includes("/setWebhook")) {
        expect(init?.method).toBe("POST");
        expect(JSON.parse(String(init?.body))).toEqual({
          url: "https://bot.example.com/telegram",
          secret_token: "secret-1",
        });
        return jsonResponse({ ok: true, result: true });
      }
      if (url === "https://bot.example.com/health") {
        return jsonResponse({ ok: true, service: "botforge-bot", uptimeSeconds: 7 });
      }
      throw new Error(`unexpected ${url}`);
    }) as unknown as typeof fetch;

    const checked = await checkWebhook(TOKEN, "https://bot.example.com/telegram/", fetchMock);
    expect(checked).toEqual({
      ok: true,
      value: {
        info: {
          url: "https://bot.example.com/telegram",
          pendingUpdates: 2,
          lastError: "",
        },
        matches: true,
      },
    });
    const mismatch = await checkWebhook(TOKEN, "https://other.example.com/telegram", fetchMock);
    expect(mismatch.ok && mismatch.value.matches).toBe(false);

    const registered = await registerWebhook(
      TOKEN,
      "https://bot.example.com/telegram",
      "secret-1",
      fetchMock,
    );
    expect(registered).toEqual({ ok: true, value: { registered: true } });
    expect(await registerWebhook(TOKEN, "http://bot.example.com/telegram", "", fetchMock)).toEqual({
      ok: false,
      error: "url",
    });

    const health = await checkHealth("https://bot.example.com", fetchMock);
    expect(health).toEqual({
      ok: true,
      value: { service: "botforge-bot", uptimeSeconds: 7 },
    });
    expect(await checkHealth("http://remote.example.com", fetchMock)).toEqual({
      ok: false,
      error: "url",
    });
    const unhealthy = await checkHealth("https://bot.example.com", (async () =>
      jsonResponse({ ok: false })) as unknown as typeof fetch);
    expect(unhealthy).toEqual({ ok: false, error: "unhealthy" });
  });
});
