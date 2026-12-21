export interface ThemeColorPair {
  background: string;
  ink: string;
}

export type BlockFamilyId =
  | "events"
  | "messages"
  | "logic"
  | "text-numbers"
  | "variables-lists"
  | "users-groups"
  | "database"
  | "games-economy"
  | "shop-payments"
  | "discord"
  | "automation"
  | "game2d"
  | "internet-api"
  | "ai"
  | "scheduling"
  | "admin-stats"
  | "custom-functions";

export interface BlockFamily {
  id: BlockFamilyId;
  light: ThemeColorPair;
  dark: ThemeColorPair;
}

/**
 * Cute, readable colors for every block family in docs/03-block-catalog.md.
 * Each background/ink pair is kept in sync with tokens.css and tested for
 * WCAG AA contrast in both light and dark themes.
 */
export const blockFamilies: readonly BlockFamily[] = [
  {
    id: "events",
    light: { background: "#FFE08A", ink: "#3D2A00" },
    dark: { background: "#5C4300", ink: "#FFE8A3" },
  },
  {
    id: "messages",
    light: { background: "#BFE3FF", ink: "#0B2A44" },
    dark: { background: "#0F3A5C", ink: "#D6EEFF" },
  },
  {
    id: "logic",
    light: { background: "#D9D4FF", ink: "#241A6B" },
    dark: { background: "#332A7A", ink: "#EAE5FF" },
  },
  {
    id: "text-numbers",
    light: { background: "#B8F1E4", ink: "#063B32" },
    dark: { background: "#0C4A40", ink: "#CCF7EE" },
  },
  {
    id: "variables-lists",
    light: { background: "#C9F2C7", ink: "#113D12" },
    dark: { background: "#1B4D1E", ink: "#DFF7DD" },
  },
  {
    id: "users-groups",
    light: { background: "#FFD1B3", ink: "#4A2308" },
    dark: { background: "#5C2E0C", ink: "#FFE0CC" },
  },
  {
    id: "database",
    light: { background: "#FFC9DE", ink: "#4C0E2A" },
    dark: { background: "#5E1332", ink: "#FFD9E8" },
  },
  {
    id: "games-economy",
    light: { background: "#F0C6FF", ink: "#3C0B4A" },
    dark: { background: "#4A1A5C", ink: "#F6DBFF" },
  },
  {
    id: "shop-payments",
    light: { background: "#FFE9A8", ink: "#443100" },
    dark: { background: "#574200", ink: "#FFF0BD" },
  },
  {
    id: "discord",
    light: { background: "#C9D6FF", ink: "#1B2559" },
    dark: { background: "#25336B", ink: "#DCE4FF" },
  },
  {
    id: "automation",
    light: { background: "#FFE2B8", ink: "#4A2A00" },
    dark: { background: "#5C3A0A", ink: "#FFE9C7" },
  },
  {
    id: "game2d",
    light: { background: "#B9F0D0", ink: "#063A20" },
    dark: { background: "#0E4D2E", ink: "#D3F8E4" },
  },
  {
    id: "internet-api",
    light: { background: "#B8ECF7", ink: "#063744" },
    dark: { background: "#0B4454", ink: "#CFF4FD" },
  },
  {
    id: "ai",
    light: { background: "#E2D4FF", ink: "#2D1663" },
    dark: { background: "#3B237A", ink: "#F0E7FF" },
  },
  {
    id: "scheduling",
    light: { background: "#D5DDE8", ink: "#1B2A3D" },
    dark: { background: "#2A3648", ink: "#E8EEF7" },
  },
  {
    id: "admin-stats",
    light: { background: "#FFC7B8", ink: "#4A1308" },
    dark: { background: "#5C2012", ink: "#FFDDD4" },
  },
  {
    id: "custom-functions",
    light: { background: "#E6DDD2", ink: "#33261A" },
    dark: { background: "#3D3022", ink: "#F4ECE3" },
  },
] as const;

export interface ThemePalette {
  background: string;
  surface: string;
  surfaceSoft: string;
  text: string;
  muted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
}

export const themePalettes = {
  light: {
    background: "#FFF8F2",
    surface: "#FFFFFF",
    surfaceSoft: "#FFF1E6",
    text: "#2B2140",
    muted: "#5E5275",
    primary: "#5B3FD6",
    onPrimary: "#FFFFFF",
    accent: "#FF8F70",
    onAccent: "#2B2140",
  },
  dark: {
    background: "#171224",
    surface: "#221B35",
    surfaceSoft: "#2D2445",
    text: "#F7F3FF",
    muted: "#C9BFE0",
    primary: "#A78BFA",
    onPrimary: "#1B1230",
    accent: "#FF9F85",
    onAccent: "#1B1230",
  },
  highContrastLight: {
    background: "#FFFFFF",
    surface: "#FFFFFF",
    surfaceSoft: "#FFFFFF",
    text: "#000000",
    muted: "#1A1A1A",
    primary: "#0000CC",
    onPrimary: "#FFFFFF",
    accent: "#FFE066",
    onAccent: "#000000",
  },
  highContrastDark: {
    background: "#000000",
    surface: "#000000",
    surfaceSoft: "#000000",
    text: "#FFFFFF",
    muted: "#F2F2F2",
    primary: "#FFFF00",
    onPrimary: "#000000",
    accent: "#FFFF00",
    onAccent: "#000000",
  },
} as const satisfies Record<string, ThemePalette>;

function channelToLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const normalized = hex.replace("#", "");
  const red = Number.parseInt(normalized.slice(0, 2), 16);
  const green = Number.parseInt(normalized.slice(2, 4), 16);
  const blue = Number.parseInt(normalized.slice(4, 6), 16);
  return (
    0.2126 * channelToLinear(red) + 0.7152 * channelToLinear(green) + 0.0722 * channelToLinear(blue)
  );
}

/** WCAG 2.x contrast ratio between two hex colors. */
export function contrastRatio(first: string, second: string): number {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isReadable(pair: ThemeColorPair, minimum = 4.5): boolean {
  return contrastRatio(pair.ink, pair.background) >= minimum;
}
