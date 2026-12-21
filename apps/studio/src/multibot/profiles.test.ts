import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));

import {
  BOT_PROFILES_STORAGE_KEY,
  addBotProfile,
  deleteBotSecret,
  hasBotSecret,
  isBotKeychainAvailable,
  loadBotSecret,
  loadProfileStore,
  normalizeProfileStore,
  removeBotProfile,
  saveBotSecret,
  saveProfileStore,
  setActiveBotProfile,
  updateBotProfile,
  validateProfileDraft,
} from "./profiles";

beforeEach(() => {
  mocks.invoke.mockReset();
  window.localStorage.clear();
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("stage 26 multi-bot profiles and per-bot keychain secrets", () => {
  it("normalizes and persists profiles without secrets", () => {
    expect(normalizeProfileStore(null)).toEqual({ profiles: [], activeId: null });
    const store = addBotProfile(normalizeProfileStore(null));
    expect(store.profiles).toHaveLength(1);
    expect(store.activeId).toBe(store.profiles[0]!.id);
    const updated = updateBotProfile(store, store.profiles[0]!.id, {
      name: "Main shop bot",
      tokenEnv: "SHOP_BOT_TOKEN",
      webhookUrl: "https://shop.example.com/telegram",
      username: "shop_bot",
    });
    expect(validateProfileDraft(updated.profiles[0]!)).toBeNull();
    expect(validateProfileDraft({ ...updated.profiles[0]!, name: " " })).toBe("name");
    expect(validateProfileDraft({ ...updated.profiles[0]!, tokenEnv: "bad name" })).toBe(
      "tokenEnv",
    );
    expect(validateProfileDraft({ ...updated.profiles[0]!, webhookUrl: "http://bad" })).toBe(
      "webhookUrl",
    );
    saveProfileStore(updated);
    expect(loadProfileStore()).toEqual(updated);
    expect(window.localStorage.getItem(BOT_PROFILES_STORAGE_KEY)).not.toContain("secret");
    const second = addBotProfile(updated);
    const active = setActiveBotProfile(second, second.profiles[1]!.id);
    expect(active.activeId).toBe(second.profiles[1]!.id);
    const removed = removeBotProfile(active, active.profiles[0]!.id);
    expect(removed.profiles).toHaveLength(1);
  });

  it("stores per-bot secrets only through the OS keychain invoke bridge", async () => {
    expect(await isBotKeychainAvailable()).toBe(false);
    expect(await saveBotSecret("project-1", "bot-1", "123:ABC")).toEqual({
      ok: false,
      error: "unavailable",
    });
    expect(await saveBotSecret("project-1", "bot-1", " ")).toEqual({ ok: false, error: "empty" });
    expect(await saveBotSecret("project-1", "bot-1", "x".repeat(2049))).toEqual({
      ok: false,
      error: "too-long",
    });
    expect(await saveBotSecret("../bad", "bot-1", "123:ABC")).toEqual({
      ok: false,
      error: "invalid-id",
    });
    (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    mocks.invoke.mockResolvedValueOnce(true);
    expect(await isBotKeychainAvailable()).toBe(true);
    mocks.invoke.mockResolvedValueOnce(undefined);
    expect(await saveBotSecret("project-1", "bot-1", "  123:ABC  ")).toEqual({ ok: true });
    expect(mocks.invoke).toHaveBeenCalledWith("bot_secret_save", {
      projectId: "project-1",
      profileId: "bot-1",
      secret: "123:ABC",
    });
    expect(window.localStorage.getItem("123:ABC")).toBeNull();
    mocks.invoke.mockResolvedValueOnce("123:ABC");
    expect(await loadBotSecret("project-1", "bot-1")).toEqual({ ok: true, secret: "123:ABC" });
    mocks.invoke.mockResolvedValueOnce(true);
    expect(await hasBotSecret("project-1", "bot-1")).toBe(true);
    mocks.invoke.mockResolvedValueOnce(undefined);
    expect(await deleteBotSecret("project-1", "bot-1")).toEqual({ ok: true });
    mocks.invoke.mockRejectedValueOnce(new Error("boom"));
    expect(await saveBotSecret("project-1", "bot-1", "123:ABC")).toEqual({
      ok: false,
      error: "failed",
    });
  });
});
