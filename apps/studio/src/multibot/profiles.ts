import { invoke } from "@tauri-apps/api/core";

export const BOT_PROFILES_STORAGE_KEY = "botforge.bot-profiles.v1";
export const MAX_BOT_PROFILES = 20;

export interface BotProfile {
  id: string;
  name: string;
  tokenEnv: string;
  webhookUrl: string;
  username: string;
}

export interface BotProfileStore {
  profiles: BotProfile[];
  activeId: string | null;
}

export type BotSecretResult = { ok: true; secret?: string } | { ok: false; error: string };

const ENV_NAME = /^[A-Z_][A-Z0-9_]{0,80}$/;

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `bot-${crypto.randomUUID()}`;
  }
  return `bot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeWebhookUrl(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "";
  }
  if (!/^https:\/\/[^\s/]+/i.test(trimmed) || trimmed.length > 500) {
    return null;
  }
  return trimmed;
}

export function createBotProfile(index = 1): BotProfile {
  return {
    id: makeId(),
    name: `Bot ${index}`,
    tokenEnv: "TELEGRAM_BOT_TOKEN",
    webhookUrl: "",
    username: "",
  };
}

export function normalizeBotProfile(raw: unknown): BotProfile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    typeof record.name !== "string" ||
    record.name.trim().length === 0 ||
    typeof record.tokenEnv !== "string" ||
    !ENV_NAME.test(record.tokenEnv)
  ) {
    return null;
  }
  const webhookUrl = normalizeWebhookUrl(
    typeof record.webhookUrl === "string" ? record.webhookUrl : "",
  );
  if (webhookUrl === null) {
    return null;
  }
  return {
    id: record.id,
    name: record.name.trim().slice(0, 60),
    tokenEnv: record.tokenEnv,
    webhookUrl,
    username: typeof record.username === "string" ? record.username.trim().slice(0, 80) : "",
  };
}

export function normalizeProfileStore(raw: unknown): BotProfileStore {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { profiles: [], activeId: null };
  }
  const record = raw as Record<string, unknown>;
  const profiles = Array.isArray(record.profiles)
    ? record.profiles
        .map(normalizeBotProfile)
        .filter((profile): profile is BotProfile => profile !== null)
        .filter(
          (profile, index, list) => list.findIndex((item) => item.id === profile.id) === index,
        )
        .slice(0, MAX_BOT_PROFILES)
    : [];
  const activeId =
    typeof record.activeId === "string" &&
    profiles.some((profile) => profile.id === record.activeId)
      ? record.activeId
      : (profiles[0]?.id ?? null);
  return { profiles, activeId };
}

export function loadProfileStore(): BotProfileStore {
  try {
    const raw = window.localStorage.getItem(BOT_PROFILES_STORAGE_KEY);
    return raw ? normalizeProfileStore(JSON.parse(raw)) : { profiles: [], activeId: null };
  } catch {
    return { profiles: [], activeId: null };
  }
}

export function saveProfileStore(store: BotProfileStore): void {
  try {
    window.localStorage.setItem(BOT_PROFILES_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Profiles are metadata only; failures are non-fatal.
  }
}

export function addBotProfile(store: BotProfileStore): BotProfileStore {
  const profile = createBotProfile(store.profiles.length + 1);
  const profiles = [...store.profiles, profile].slice(0, MAX_BOT_PROFILES);
  return { profiles, activeId: store.activeId ?? profile.id };
}

export function updateBotProfile(
  store: BotProfileStore,
  profileId: string,
  patch: Partial<Omit<BotProfile, "id">>,
): BotProfileStore {
  return {
    ...store,
    profiles: store.profiles.map((profile) =>
      profile.id === profileId
        ? {
            ...profile,
            ...patch,
            name: (patch.name ?? profile.name).trim().slice(0, 60),
            webhookUrl:
              patch.webhookUrl !== undefined ? patch.webhookUrl.trim() : profile.webhookUrl,
          }
        : profile,
    ),
  };
}

export function removeBotProfile(store: BotProfileStore, profileId: string): BotProfileStore {
  const profiles = store.profiles.filter((profile) => profile.id !== profileId);
  const activeId = store.activeId === profileId ? (profiles[0]?.id ?? null) : store.activeId;
  return { profiles, activeId };
}

export function setActiveBotProfile(store: BotProfileStore, profileId: string): BotProfileStore {
  if (!store.profiles.some((profile) => profile.id === profileId)) {
    return store;
  }
  return { ...store, activeId: profileId };
}

export function validateProfileDraft(profile: BotProfile): string | null {
  if (profile.name.trim().length === 0) {
    return "name";
  }
  if (!ENV_NAME.test(profile.tokenEnv)) {
    return "tokenEnv";
  }
  if (normalizeWebhookUrl(profile.webhookUrl) === null) {
    return "webhookUrl";
  }
  return null;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function validSegment(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,80}$/.test(value);
}

export async function isBotKeychainAvailable(): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }
  try {
    return await invoke<boolean>("bot_secret_available");
  } catch {
    return false;
  }
}

export async function saveBotSecret(
  projectId: string,
  profileId: string,
  secret: string,
): Promise<BotSecretResult> {
  const trimmed = secret.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "empty" };
  }
  if (trimmed.length > 2048) {
    return { ok: false, error: "too-long" };
  }
  if (!validSegment(projectId) || !validSegment(profileId)) {
    return { ok: false, error: "invalid-id" };
  }
  if (!isTauriRuntime()) {
    return { ok: false, error: "unavailable" };
  }
  try {
    await invoke("bot_secret_save", { projectId, profileId, secret: trimmed });
    return { ok: true };
  } catch {
    return { ok: false, error: "failed" };
  }
}

export async function loadBotSecret(
  projectId: string,
  profileId: string,
): Promise<BotSecretResult> {
  if (!isTauriRuntime()) {
    return { ok: false, error: "unavailable" };
  }
  try {
    const secret = await invoke<string>("bot_secret_load", { projectId, profileId });
    return secret.length > 0 ? { ok: true, secret } : { ok: false, error: "missing" };
  } catch {
    return { ok: false, error: "missing" };
  }
}

export async function hasBotSecret(projectId: string, profileId: string): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }
  try {
    return await invoke<boolean>("bot_secret_has", { projectId, profileId });
  } catch {
    return false;
  }
}

export async function deleteBotSecret(
  projectId: string,
  profileId: string,
): Promise<BotSecretResult> {
  if (!isTauriRuntime()) {
    return { ok: false, error: "unavailable" };
  }
  try {
    await invoke("bot_secret_delete", { projectId, profileId });
    return { ok: true };
  } catch {
    return { ok: false, error: "failed" };
  }
}
