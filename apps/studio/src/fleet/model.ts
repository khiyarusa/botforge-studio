export const FLEET_STORAGE_KEY = "botforge.fleet.v1";

export type TeamRole = "owner" | "admin" | "builder" | "viewer";
export type TeamAction =
  "editBlocks" | "export" | "deploy" | "manageBots" | "manageMembers" | "viewAnalytics";

export interface FleetBot {
  id: string;
  name: string;
  username: string;
  tokenEnv: string;
  enabled: boolean;
  sharedDatabase: string;
}

export interface CrossBotEvent {
  id: string;
  fromBotId: string;
  toBotId: string;
  event: string;
}

export interface WhiteLabel {
  studioName: string;
  accent: string;
  supportUrl: string;
}

export interface FleetStore {
  bots: FleetBot[];
  role: TeamRole;
  events: CrossBotEvent[];
  whiteLabel: WhiteLabel;
}

const ROLE_ACTIONS: Record<TeamRole, readonly TeamAction[]> = {
  owner: ["editBlocks", "export", "deploy", "manageBots", "manageMembers", "viewAnalytics"],
  admin: ["editBlocks", "export", "deploy", "manageBots", "viewAnalytics"],
  builder: ["editBlocks", "export", "viewAnalytics"],
  viewer: ["viewAnalytics"],
};

export function roleCan(role: TeamRole, action: TeamAction): boolean {
  return ROLE_ACTIONS[role].includes(action);
}

export function defaultFleetStore(): FleetStore {
  return {
    bots: [],
    role: "owner",
    events: [],
    whiteLabel: {
      studioName: "BotForge Studio",
      accent: "#5B3FD6",
      supportUrl: "https://example.com/support",
    },
  };
}

export function normalizeFleetBot(input: {
  id?: string;
  name: string;
  username?: string;
  tokenEnv: string;
  sharedDatabase?: string;
}): FleetBot | null {
  const name = input.name.trim().slice(0, 80);
  const tokenEnv = input.tokenEnv.trim();
  if (name.length < 2 || !/^[A-Z_][A-Z0-9_]{1,80}$/.test(tokenEnv)) return null;
  if (/token|secret|key/i.test(name) && name.includes("=")) return null;
  return {
    id:
      (input.id ?? "")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 40) ||
      `bot-${name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 24)}`,
    name,
    username: (input.username ?? "").trim().replace(/^@/, "").slice(0, 80),
    tokenEnv,
    enabled: true,
    sharedDatabase:
      (input.sharedDatabase ?? "fleet-main")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "-")
        .slice(0, 40) || "fleet-main",
  };
}

export function addFleetBot(
  store: FleetStore,
  bot: FleetBot,
): { ok: boolean; store: FleetStore; error?: "limit" | "duplicate" } {
  if (store.bots.some((item) => item.id === bot.id))
    return { ok: false, store, error: "duplicate" };
  if (store.bots.length >= 20) return { ok: false, store, error: "limit" };
  return { ok: true, store: { ...store, bots: [...store.bots, bot] } };
}

export function removeFleetBot(store: FleetStore, id: string): FleetStore {
  return {
    ...store,
    bots: store.bots.filter((bot) => bot.id !== id),
    events: store.events.filter((event) => event.fromBotId !== id && event.toBotId !== id),
  };
}

export function validateCrossBotEvent(
  store: FleetStore,
  input: { fromBotId: string; toBotId: string; event: string; id?: string },
):
  | { ok: true; event: CrossBotEvent; store: FleetStore }
  | { ok: false; error: "invalid" | "same-bot" | "duplicate" } {
  const eventName = input.event
    .trim()
    .replace(/[^a-zA-Z0-9_.:-]/g, "")
    .slice(0, 60);
  if (
    !eventName ||
    !store.bots.some((bot) => bot.id === input.fromBotId) ||
    !store.bots.some((bot) => bot.id === input.toBotId)
  ) {
    return { ok: false, error: "invalid" };
  }
  if (input.fromBotId === input.toBotId) return { ok: false, error: "same-bot" };
  if (
    store.events.some(
      (item) =>
        item.fromBotId === input.fromBotId &&
        item.toBotId === input.toBotId &&
        item.event === eventName,
    )
  ) {
    return { ok: false, error: "duplicate" };
  }
  const event: CrossBotEvent = {
    id: input.id ?? `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    fromBotId: input.fromBotId,
    toBotId: input.toBotId,
    event: eventName,
  };
  return { ok: true, event, store: { ...store, events: [...store.events, event] } };
}

export function routeCrossBotEvent(
  store: FleetStore,
  fromBotId: string,
  eventName: string,
  payload: string,
): { targets: string[]; payload: string } {
  const safePayload = payload.slice(0, 4000);
  return {
    targets: store.events
      .filter((event) => event.fromBotId === fromBotId && event.event === eventName)
      .map((event) => event.toBotId)
      .filter((id) => store.bots.some((bot) => bot.id === id && bot.enabled)),
    payload: safePayload,
  };
}

export function normalizeWhiteLabel(raw: unknown): WhiteLabel {
  const defaults = defaultFleetStore().whiteLabel;
  if (!raw || typeof raw !== "object") return defaults;
  const record = raw as Partial<WhiteLabel>;
  const name =
    typeof record.studioName === "string"
      ? record.studioName.trim().slice(0, 60)
      : defaults.studioName;
  const accent =
    typeof record.accent === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(record.accent)
      ? record.accent
      : defaults.accent;
  const supportUrl =
    typeof record.supportUrl === "string" &&
    /^https:\/\/[^\s]{1,300}$/i.test(record.supportUrl.trim())
      ? record.supportUrl.trim()
      : defaults.supportUrl;
  return { studioName: name || defaults.studioName, accent, supportUrl };
}

export function whiteLabelCss(config: WhiteLabel): string {
  const safe = normalizeWhiteLabel(config);
  return `:root { --brand-name: ${JSON.stringify(safe.studioName)}; --color-primary: ${safe.accent}; }`;
}

export function loadFleetStore(): FleetStore {
  try {
    if (typeof window === "undefined") return defaultFleetStore();
    const raw = window.localStorage.getItem(FLEET_STORAGE_KEY);
    if (!raw) return defaultFleetStore();
    const parsed = JSON.parse(raw) as Partial<FleetStore>;
    const defaults = defaultFleetStore();
    const bots = Array.isArray(parsed.bots)
      ? parsed.bots.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const normalized = normalizeFleetBot(item as FleetBot);
          return normalized
            ? [{ ...normalized, enabled: (item as FleetBot).enabled !== false }]
            : [];
        })
      : [];
    const ids = new Set(bots.map((bot) => bot.id));
    const events = Array.isArray(parsed.events)
      ? parsed.events.filter(
          (event): event is CrossBotEvent =>
            typeof event === "object" &&
            event !== null &&
            typeof (event as CrossBotEvent).event === "string" &&
            ids.has((event as CrossBotEvent).fromBotId) &&
            ids.has((event as CrossBotEvent).toBotId),
        )
      : [];
    const role: TeamRole = ["owner", "admin", "builder", "viewer"].includes(String(parsed.role))
      ? (parsed.role as TeamRole)
      : defaults.role;
    return { bots, events, role, whiteLabel: normalizeWhiteLabel(parsed.whiteLabel) };
  } catch {
    return defaultFleetStore();
  }
}

export function saveFleetStore(store: FleetStore): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(FLEET_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
