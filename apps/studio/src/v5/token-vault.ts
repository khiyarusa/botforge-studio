import { invoke } from "@tauri-apps/api/core";

import { isValidTelegramToken } from "../deploy/telegram";

export type VaultResult = { ok: true; value?: string } | { ok: false; error: string };

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function validateBotToken(token: string): {
  ok: boolean;
  message: { en: string; fa: string };
} {
  const trimmed = token.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      message: { en: "Paste your bot token first.", fa: "اول توکن رباتت را بچسبان." },
    };
  }
  if (!isValidTelegramToken(trimmed)) {
    return {
      ok: false,
      message: {
        en: "That does not look like a bot token. Copy it again from @BotFather.",
        fa: "این شبیه توکن ربات نیست. دوباره از ‎@BotFather‎ کپی کن.",
      },
    };
  }
  return { ok: true, message: { en: "Token looks right.", fa: "توکن درست به نظر می‌رسد." } };
}

export async function tokenVaultAvailable(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    return await invoke<boolean>("bot_secret_available");
  } catch {
    return false;
  }
}

export async function saveBotToken(
  projectId: string,
  profileId: string,
  token: string,
): Promise<VaultResult> {
  const check = validateBotToken(token);
  if (!check.ok) return { ok: false, error: "invalid-token" };
  if (!isTauriRuntime()) return { ok: false, error: "unavailable" };
  try {
    await invoke("bot_secret_save", { projectId, profileId, secret: token.trim() });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: typeof error === "string" ? error : "keychain-failed" };
  }
}

export async function loadBotToken(projectId: string, profileId: string): Promise<VaultResult> {
  if (!isTauriRuntime()) return { ok: false, error: "unavailable" };
  try {
    const value = await invoke<string>("bot_secret_load", { projectId, profileId });
    return value.trim().length > 0 ? { ok: true, value } : { ok: false, error: "missing" };
  } catch {
    return { ok: false, error: "missing" };
  }
}

export async function hasBotToken(projectId: string, profileId: string): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    return await invoke<boolean>("bot_secret_has", { projectId, profileId });
  } catch {
    return false;
  }
}

export async function deleteBotToken(projectId: string, profileId: string): Promise<VaultResult> {
  if (!isTauriRuntime()) return { ok: false, error: "unavailable" };
  try {
    await invoke("bot_secret_delete", { projectId, profileId });
    return { ok: true };
  } catch {
    return { ok: false, error: "keychain-failed" };
  }
}
