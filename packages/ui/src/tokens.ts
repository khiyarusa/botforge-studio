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

/**
 * Color-blind safe alternative palette (Okabe-Ito inspired, 17 distinguishable
 * light/dark pairs). Families also get text symbols in the toolbox so color is
 * never the only signal.
 */
export const colorblindFamilies: readonly BlockFamily[] = [
  {
    id: "events",
    light: { background: "#0072B2", ink: "#FFFFFF" },
    dark: { background: "#0B4F7A", ink: "#D6EEFF" },
  },
  {
    id: "messages",
    light: { background: "#E69F00", ink: "#1A1200" },
    dark: { background: "#6B4A00", ink: "#FFE8A3" },
  },
  {
    id: "logic",
    light: { background: "#009E73", ink: "#00120D" },
    dark: { background: "#064C39", ink: "#CCF7EE" },
  },
  {
    id: "text-numbers",
    light: { background: "#D55E00", ink: "#1A0800" },
    dark: { background: "#6E2A00", ink: "#FFE0CC" },
  },
  {
    id: "variables-lists",
    light: { background: "#CC79A7", ink: "#240B1A" },
    dark: { background: "#5E2746", ink: "#FFD9E8" },
  },
  {
    id: "users-groups",
    light: { background: "#56B4E9", ink: "#062333" },
    dark: { background: "#0E4C66", ink: "#CFF4FD" },
  },
  {
    id: "database",
    light: { background: "#F0E442", ink: "#231F00" },
    dark: { background: "#5C5600", ink: "#FFF3A8" },
  },
  {
    id: "games-economy",
    light: { background: "#999999", ink: "#111111" },
    dark: { background: "#3D3D3D", ink: "#F2F2F2" },
  },
  {
    id: "shop-payments",
    light: { background: "#8C564B", ink: "#FFFFFF" },
    dark: { background: "#4E2C25", ink: "#F4E3DF" },
  },
  {
    id: "discord",
    light: { background: "#1B9E77", ink: "#00140E" },
    dark: { background: "#0B4A38", ink: "#D5F5EA" },
  },
  {
    id: "automation",
    light: { background: "#7570B3", ink: "#020110" },
    dark: { background: "#34305C", ink: "#E8E5FF" },
  },
  {
    id: "game2d",
    light: { background: "#E7298A", ink: "#240014" },
    dark: { background: "#5C1038", ink: "#FFD6EA" },
  },
  {
    id: "internet-api",
    light: { background: "#66A61E", ink: "#0B1A00" },
    dark: { background: "#2B4A0B", ink: "#E4F5D0" },
  },
  {
    id: "ai",
    light: { background: "#E6AB02", ink: "#1F1600" },
    dark: { background: "#5A4300", ink: "#FFF0BD" },
  },
  {
    id: "scheduling",
    light: { background: "#A6761D", ink: "#1A1000" },
    dark: { background: "#4D3410", ink: "#F5E8D8" },
  },
  {
    id: "admin-stats",
    light: { background: "#666666", ink: "#FFFFFF" },
    dark: { background: "#2E2E2E", ink: "#F0F0F0" },
  },
  {
    id: "custom-functions",
    light: { background: "#1F78B4", ink: "#FFFFFF" },
    dark: { background: "#0B3D5C", ink: "#D6EEFF" },
  },
] as const;

export const blockFamilySymbols: Record<BlockFamilyId, string> = {
  events: "▶",
  messages: "✉",
  logic: "◆",
  "text-numbers": "№",
  "variables-lists": "≡",
  "users-groups": "●",
  database: "▦",
  "games-economy": "★",
  "shop-payments": "¤",
  discord: "◈",
  automation: "⟳",
  game2d: "▲",
  "internet-api": "⬡",
  ai: "✦",
  scheduling: "◷",
  "admin-stats": "◉",
  "custom-functions": "ƒ",
};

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

/** Single source of truth for the tidy Stage 46 spacing, radius and shadow scales. */
export const spacingScale = {
  xs: "0.25rem",
  sm: "0.5rem",
  md: "0.75rem",
  lg: "1rem",
  xl: "1.5rem",
  xxl: "2rem",
  xxxl: "3rem",
} as const;

export const radiusScale = {
  sm: "1rem",
  md: "1.25rem",
  lg: "1.5rem",
  xl: "1.75rem",
  pill: "999px",
} as const;

export const shadowScale = {
  sm: "var(--shadow-sm)",
  md: "var(--shadow-md)",
  lg: "var(--shadow-lg)",
  clay: "var(--shadow-clay)",
} as const;
