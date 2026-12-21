import { invoke } from "@tauri-apps/api/core";

export type KeychainResult = { ok: true; key?: string } | { ok: false; error: string };

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function isKeychainAvailable(): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }
  try {
    return await invoke<boolean>("copilot_keychain_available");
  } catch {
    return false;
  }
}

export async function saveCopilotKey(secret: string): Promise<KeychainResult> {
  const trimmed = secret.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "empty" };
  }
  if (trimmed.length > 512) {
    return { ok: false, error: "too-long" };
  }
  if (!isTauriRuntime()) {
    return { ok: false, error: "unavailable" };
  }
  try {
    await invoke("copilot_save_key", { secret: trimmed });
    return { ok: true };
  } catch {
    return { ok: false, error: "failed" };
  }
}

export async function loadCopilotKey(): Promise<KeychainResult> {
  if (!isTauriRuntime()) {
    return { ok: false, error: "unavailable" };
  }
  try {
    const key = await invoke<string>("copilot_load_key");
    return key.length > 0 ? { ok: true, key } : { ok: false, error: "missing" };
  } catch {
    return { ok: false, error: "missing" };
  }
}

export async function hasCopilotKey(): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }
  try {
    return await invoke<boolean>("copilot_has_key");
  } catch {
    return false;
  }
}

export async function deleteCopilotKey(): Promise<KeychainResult> {
  if (!isTauriRuntime()) {
    return { ok: false, error: "unavailable" };
  }
  try {
    await invoke("copilot_delete_key");
    return { ok: true };
  } catch {
    return { ok: false, error: "failed" };
  }
}
