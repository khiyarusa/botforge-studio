import {
  createOrder,
  processPaymentWebhook,
  type CommerceStore,
  type Order,
  type PaymentEvent,
} from "../commerce/model";
import type { ProjectMiniApp } from "../ir/types";

export type MiniAppThemeId = "classic" | "dusk" | "neon" | "pastel";
export type MiniAppDeviceId = "phone" | "tablet" | "desktop";

export interface MiniAppTheme {
  id: MiniAppThemeId;
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
}

export const MINIAPP_THEMES: Record<MiniAppThemeId, MiniAppTheme> = {
  classic: {
    id: "classic",
    background: "#FFF8F2",
    surface: "#FFFFFF",
    text: "#2B2140",
    muted: "#5E5275",
    accent: "#5B3FD6",
    border: "#EADFD7",
  },
  dusk: {
    id: "dusk",
    background: "#171224",
    surface: "#221B35",
    text: "#F7F3FF",
    muted: "#C9BFE0",
    accent: "#A78BFA",
    border: "#3A3157",
  },
  neon: {
    id: "neon",
    background: "#07131F",
    surface: "#0D2233",
    text: "#E8FBFF",
    muted: "#9ED8EA",
    accent: "#00E5FF",
    border: "#1C4B63",
  },
  pastel: {
    id: "pastel",
    background: "#FFF4F8",
    surface: "#FFFFFF",
    text: "#3B2540",
    muted: "#74597A",
    accent: "#E5659B",
    border: "#F3D6E3",
  },
};

export const MINIAPP_DEVICES: Record<
  MiniAppDeviceId,
  { width: number; height: number; labelKey: string }
> = {
  phone: { width: 390, height: 844, labelKey: "devicePhone" },
  tablet: { width: 768, height: 1024, labelKey: "deviceTablet" },
  desktop: { width: 1280, height: 800, labelKey: "deviceDesktop" },
};

export function normalizeMiniAppTheme(value: unknown): MiniAppThemeId {
  return typeof value === "string" && value in MINIAPP_THEMES
    ? (value as MiniAppThemeId)
    : "classic";
}

export function normalizeMiniAppDevice(value: unknown): MiniAppDeviceId {
  return typeof value === "string" && value in MINIAPP_DEVICES
    ? (value as MiniAppDeviceId)
    : "phone";
}

export function miniAppThemeCss(themeId: MiniAppThemeId, accentOverride?: string): string {
  const theme = MINIAPP_THEMES[themeId];
  const accent =
    accentOverride && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(accentOverride)
      ? accentOverride
      : theme.accent;
  return `:root { color-scheme: ${themeId === "dusk" || themeId === "neon" ? "dark" : "light"}; --accent: ${accent}; --bg: ${theme.background}; --surface: ${theme.surface}; --text: ${theme.text}; --muted: ${theme.muted}; --border: ${theme.border}; }`;
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256(keyBytes: Uint8Array, message: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("crypto-unavailable");
  const key = await subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return toHex(await subtle.sign("HMAC", key, new TextEncoder().encode(message)));
}

export type InitDataError =
  "crypto-unavailable" | "missing-hash" | "expired" | "invalid-hash" | "invalid-data";

export interface InitDataResult {
  ok: boolean;
  userId?: string;
  authDate?: number;
  error?: InitDataError;
}

/**
 * Validates Telegram WebApp initData HMAC-SHA256 (secret = HMAC("WebAppData", botToken))
 * without exposing or storing the bot token. Optional maxAgeSeconds keeps stale
 * payloads from being replayed forever.
 */
export async function verifyTelegramInitData(
  initData: string,
  botToken: string,
  options: { now?: number; maxAgeSeconds?: number } = {},
): Promise<InitDataResult> {
  if (!botToken.trim() || typeof globalThis.crypto?.subtle === "undefined") {
    return { ok: false, error: "crypto-unavailable" };
  }
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) {
    return { ok: false, error: "missing-hash" };
  }
  const authDateRaw = params.get("auth_date");
  const authDate = Number.parseInt(authDateRaw ?? "", 10);
  if (!authDateRaw || !Number.isFinite(authDate) || authDate <= 0) {
    return { ok: false, error: "invalid-data" };
  }
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const maxAge = options.maxAgeSeconds ?? 3600;
  if (authDate > now + 60 || now - authDate > maxAge) {
    return { ok: false, error: "expired" };
  }
  const pairs = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`);
  const dataCheckString = pairs.join("\n");
  try {
    const secretHex = await hmacSha256(new TextEncoder().encode("WebAppData"), botToken.trim());
    const secretBytes = new Uint8Array(
      secretHex.match(/.{2}/g)!.map((byte) => Number.parseInt(byte, 16)),
    );
    const computed = await hmacSha256(secretBytes, dataCheckString);
    if (computed !== hash.toLowerCase()) {
      return { ok: false, error: "invalid-hash" };
    }
  } catch {
    return { ok: false, error: "crypto-unavailable" };
  }
  let userId: string | undefined;
  const userRaw = params.get("user");
  if (userRaw) {
    try {
      const user = JSON.parse(userRaw) as { id?: unknown };
      if (typeof user.id === "number" && Number.isFinite(user.id)) {
        userId = String(user.id);
      }
    } catch {
      return { ok: false, error: "invalid-data" };
    }
  }
  return { ok: true, authDate, ...(userId ? { userId } : {}) };
}

export const MINIAPP_CACHE_KEY = "botforge.miniapp.cache.v1";
export const MINIAPP_CACHE_MAX_BYTES = 64_000;

export interface MiniAppCacheEntry {
  key: string;
  value: string;
  savedAt: string;
}

export function writeMiniAppCache(
  key: string,
  value: string,
  storage: Pick<Storage, "getItem" | "setItem"> = window.localStorage,
): boolean {
  const safeKey = key.trim().slice(0, 60);
  if (safeKey.length < 2 || value.length > MINIAPP_CACHE_MAX_BYTES) return false;
  try {
    const existing = readMiniAppCacheList(storage);
    const next = [
      { key: safeKey, value, savedAt: new Date().toISOString() },
      ...existing.filter((entry) => entry.key !== safeKey),
    ].slice(0, 20);
    storage.setItem(MINIAPP_CACHE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

function readMiniAppCacheList(storage: Pick<Storage, "getItem">): MiniAppCacheEntry[] {
  try {
    const raw = storage.getItem(MINIAPP_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is MiniAppCacheEntry =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as MiniAppCacheEntry).key === "string" &&
        typeof (entry as MiniAppCacheEntry).value === "string" &&
        typeof (entry as MiniAppCacheEntry).savedAt === "string",
    );
  } catch {
    return [];
  }
}

export function readMiniAppCache(
  key: string,
  storage: Pick<Storage, "getItem"> = window.localStorage,
): string | null {
  const entry = readMiniAppCacheList(storage).find((item) => item.key === key.trim().slice(0, 60));
  return entry?.value ?? null;
}

export function miniAppOfflineManifest(miniApp: ProjectMiniApp): {
  name: string;
  cacheKeys: string[];
  offlineReady: boolean;
} {
  return {
    name: `botforge-miniapp-${miniApp.id}`,
    cacheKeys: [MINIAPP_CACHE_KEY, "botforge.miniapp.leaderboard"],
    offlineReady: true,
  };
}

export interface MiniAppPaymentRequest {
  order: Order;
  provider: "telegram_payments";
  idempotencyKey: string;
}

export function createMiniAppPayment(
  store: CommerceStore,
  input: {
    item: string;
    priceMinor: number;
    userId: string;
    idempotencyKey: string;
    now?: number;
  },
):
  | { ok: true; store: CommerceStore; request: MiniAppPaymentRequest; replayed: boolean }
  | { ok: false; error: string; store: CommerceStore } {
  const item = input.item.trim().slice(0, 60) || "Mini app item";
  const productId = `miniapp-${item
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 30)}`;
  const existingProduct = store.catalog.find((product) => product.id === productId);
  const nextStore: CommerceStore = existingProduct
    ? store
    : {
        ...store,
        catalog: [
          ...store.catalog,
          {
            id: productId,
            name: item,
            priceMinor: Math.max(0, Math.round(input.priceMinor)),
            stock: 99_999,
            active: true,
          },
        ],
      };
  const result = createOrder(nextStore, {
    cart: [
      {
        productId,
        name: item,
        unitPriceMinor: Math.max(0, Math.round(input.priceMinor)),
        quantity: 1,
      },
    ],
    userId: input.userId,
    idempotencyKey: input.idempotencyKey,
    provider: "telegram_payments",
    now: input.now,
  });
  if (!result.ok) return { ok: false, error: result.error, store: result.store };
  return {
    ok: true,
    store: result.store,
    replayed: result.replayed,
    request: {
      order: result.order,
      provider: "telegram_payments",
      idempotencyKey: input.idempotencyKey,
    },
  };
}

export function applyMiniAppPayment(
  store: CommerceStore,
  event: PaymentEvent,
):
  | { ok: true; store: CommerceStore; order: Order; duplicate: boolean }
  | { ok: false; error: string; store: CommerceStore } {
  return processPaymentWebhook(store, event);
}
