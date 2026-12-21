import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: mocks.invoke,
}));

import {
  deleteCopilotKey,
  hasCopilotKey,
  isKeychainAvailable,
  loadCopilotKey,
  saveCopilotKey,
} from "./keychain";

beforeEach(() => {
  mocks.invoke.mockReset();
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  window.localStorage.clear();
});

afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("copilot OS keychain bridge (stage 16)", () => {
  it("uses only the desktop invoke bridge and never localStorage", async () => {
    expect(await isKeychainAvailable()).toBe(false);
    expect(await saveCopilotKey("sk-test-key")).toMatchObject({ ok: false, error: "unavailable" });
    expect(window.localStorage.length).toBe(0);

    (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    mocks.invoke.mockResolvedValueOnce(true);
    expect(await isKeychainAvailable()).toBe(true);
    mocks.invoke.mockResolvedValueOnce(undefined);
    expect(await saveCopilotKey("  sk-test-key  ")).toEqual({ ok: true });
    expect(mocks.invoke).toHaveBeenCalledWith("copilot_save_key", { secret: "sk-test-key" });
    expect(window.localStorage.getItem("sk-test-key")).toBeNull();
    expect(window.localStorage.length).toBe(0);

    mocks.invoke.mockResolvedValueOnce("sk-test-key");
    expect(await loadCopilotKey()).toEqual({ ok: true, key: "sk-test-key" });
    mocks.invoke.mockResolvedValueOnce(true);
    expect(await hasCopilotKey()).toBe(true);
    mocks.invoke.mockResolvedValueOnce(undefined);
    expect(await deleteCopilotKey()).toEqual({ ok: true });
  });

  it("validates keys and maps failures calmly", async () => {
    expect(await saveCopilotKey("   ")).toEqual({ ok: false, error: "empty" });
    expect(await saveCopilotKey("x".repeat(513))).toEqual({ ok: false, error: "too-long" });
    (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    mocks.invoke.mockRejectedValueOnce(new Error("boom"));
    expect(await saveCopilotKey("sk-test-key")).toEqual({ ok: false, error: "failed" });
    mocks.invoke.mockRejectedValueOnce(new Error("missing"));
    expect(await loadCopilotKey()).toEqual({ ok: false, error: "missing" });
    mocks.invoke.mockRejectedValueOnce(new Error("missing"));
    expect(await hasCopilotKey()).toBe(false);
    mocks.invoke.mockRejectedValueOnce(new Error("boom"));
    expect(await deleteCopilotKey()).toEqual({ ok: false, error: "failed" });
    mocks.invoke.mockRejectedValueOnce(new Error("boom"));
    expect(await isKeychainAvailable()).toBe(false);
  });
});
