import {
  CORE_BLOCKS,
  normalizeSearchText,
  searchBlocks,
  type BlockDefinition,
} from "@botforge/blocks";

export const INTENT_ALIASES: Record<string, readonly string[]> = {
  send_media: ["send photo", "send picture", "send video", "ارسال عکس", "عکس بفرست", "ارسال ویدیو"],
  send_message: ["send message", "reply", "پیام بفرست", "جواب بده"],
  send_buttons: ["buttons", "keyboard", "menu", "دکمه", "منو"],
  event_command: ["command", "start", "trigger", "دستور", "شروع"],
  event_join: ["new member", "welcome group", "عضو جدید", "خوش‌آمد گروه"],
  schedule_reminder: ["remind me", "reminder", "یادآوری", "یادم بنداز"],
  webapp_data_save: ["save web app data", "mini app data", "ذخیره داده وب‌اپ", "داده مینی‌اپ"],
  db_set: ["save data", "database", "ذخیره اطلاعات", "دیتابیس"],
  shop_buy: ["buy", "purchase", "checkout", "خرید", "پرداخت"],
  http_get: ["api", "web request", "درخواست وب", "ای‌پی‌آی"],
};

export interface BlockSearchState {
  recent: string[];
  favorites: string[];
}

export const BLOCK_SEARCH_STORAGE_KEY = "botforge.v5.block-search.v1";
const MAX_RECENT = 8;

export function loadBlockSearchState(): BlockSearchState {
  try {
    if (typeof window === "undefined") return { recent: [], favorites: [] };
    const raw = window.localStorage.getItem(BLOCK_SEARCH_STORAGE_KEY);
    if (!raw) return { recent: [], favorites: [] };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return { recent: [], favorites: [] };
    const record = parsed as Record<string, unknown>;
    const known = new Set(CORE_BLOCKS.map((block) => block.type));
    const clean = (value: unknown) =>
      Array.isArray(value)
        ? [
            ...new Set(
              value.filter((item): item is string => typeof item === "string" && known.has(item)),
            ),
          ]
        : [];
    return { recent: clean(record.recent), favorites: clean(record.favorites) };
  } catch {
    return { recent: [], favorites: [] };
  }
}

export function saveBlockSearchState(state: BlockSearchState): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(BLOCK_SEARCH_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Search history is optional and never blocks editing.
  }
}

export function recordRecentBlock(type: string, state = loadBlockSearchState()): BlockSearchState {
  if (!CORE_BLOCKS.some((block) => block.type === type)) return state;
  const next = {
    ...state,
    recent: [type, ...state.recent.filter((item) => item !== type)].slice(0, MAX_RECENT),
  };
  saveBlockSearchState(next);
  return next;
}

export function toggleFavoriteBlock(
  type: string,
  state = loadBlockSearchState(),
): BlockSearchState {
  if (!CORE_BLOCKS.some((block) => block.type === type)) return state;
  const favorites = state.favorites.includes(type)
    ? state.favorites.filter((item) => item !== type)
    : [...state.favorites, type];
  const next = { ...state, favorites };
  saveBlockSearchState(next);
  return next;
}

export function intentAliases(type: string): readonly string[] {
  return INTENT_ALIASES[type] ?? [];
}

export function searchBlocksByIntent(
  query: string,
  localized: Record<string, { name: string; description?: string }>,
  blocks: readonly BlockDefinition[] = CORE_BLOCKS,
): BlockDefinition[] {
  // First prefer exact alias hits such as "send photo" and "ارسال عکس".
  const normalized = normalizeSearchText(query);
  const aliasHits = blocks.filter((block) =>
    intentAliases(block.type).some((alias) => normalizeSearchText(alias) === normalized),
  );
  const found = searchBlocks(blocks, query, (block) => ({
    name: localized[block.type]?.name ?? block.type,
    description: localized[block.type]?.description ?? "",
    keywords: [block.type, block.category, ...intentAliases(block.type)].join(" "),
  }));
  const seen = new Set(aliasHits.map((block) => block.type));
  return [...aliasHits, ...found.filter((block) => !seen.has(block.type))];
}

export function keyboardSearchIndex(current: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return (current + delta + length) % length;
}
