import { normalizeSearchText } from "@botforge/blocks";

export type PaletteKind = "block" | "setting" | "tutorial" | "file" | "action";

export interface PaletteCommand {
  id: string;
  kind: PaletteKind;
  title: string;
  subtitle?: string;
  keywords: readonly string[];
  run: () => void;
}

export interface PaletteMatch {
  command: PaletteCommand;
  score: number;
}

function isSubsequence(needle: string, haystack: string): boolean {
  let index = 0;
  for (const char of haystack) {
    if (char === needle[index]) index += 1;
    if (index === needle.length) return true;
  }
  return needle.length === 0;
}

export function scorePaletteCommand(command: PaletteCommand, query: string): number {
  const normalized = normalizeSearchText(query);
  if (normalized.length === 0) return 1;
  const tokens = normalized.split(" ").filter(Boolean);
  const title = normalizeSearchText(command.title);
  const subtitle = normalizeSearchText(command.subtitle ?? "");
  const keywords = normalizeSearchText(command.keywords.join(" "));
  const all = `${title} ${subtitle} ${keywords} ${command.kind}`;
  if (!tokens.every((token) => all.includes(token))) {
    if (tokens.length === 1 && isSubsequence(normalized, title)) return 2;
    return 0;
  }
  let score = 1;
  if (title === normalized) score += 40;
  else if (title.startsWith(normalized)) score += 25;
  else if (title.includes(normalized)) score += 15;
  if (keywords.includes(normalized)) score += 8;
  if (subtitle.includes(normalized)) score += 4;
  return score;
}

export function searchPaletteCommands(
  commands: readonly PaletteCommand[],
  query: string,
  limit = 12,
): PaletteCommand[] {
  const normalized = normalizeSearchText(query);
  if (normalized.length === 0) {
    return [...commands].slice(0, limit);
  }
  const matches: PaletteMatch[] = [];
  for (const command of commands) {
    const score = scorePaletteCommand(command, query);
    if (score > 0) matches.push({ command, score });
  }
  return matches
    .sort((a, b) => b.score - a.score || a.command.title.localeCompare(b.command.title))
    .slice(0, limit)
    .map((match) => match.command);
}

export const PALETTE_BLOCK_ALIASES: Record<string, readonly string[]> = {
  send_media: ["send photo", "send picture", "ارسال عکس", "عکس بفرست", "تصویر"],
  send_message: ["send message", "پیام بفرست", "پیام ارسال"],
  send_buttons: ["buttons", "keyboard", "دکمه", "کیبورد"],
  event_command: ["command", "start", "دستور", "شروع"],
  event_message: ["message", "پیام جدید"],
  db_set: ["save data", "ذخیره اطلاعات", "دیتابیس"],
  db_get: ["read data", "خواندن اطلاعات"],
  schedule_post: ["schedule", "زمان‌بندی", "پست زمان‌بندی"],
  shop_buy: ["buy", "purchase", "خرید"],
  event_join: ["new member", "عضو جدید", "ورود عضو"],
};
