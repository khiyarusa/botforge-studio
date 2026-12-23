export type StudioTheme = "light" | "dark" | "high-contrast";

export const STUDIO_THEMES: readonly StudioTheme[] = ["light", "dark", "high-contrast"];

export interface TypeScale {
  body: string;
  label: string;
  title: string;
  numeric: string;
}

export const TYPE_SCALE: TypeScale = {
  body: "1rem",
  label: "0.875rem",
  title: "1.5rem",
  numeric: "tabular-nums",
};

export const MIRRORED_RTL_ICONS = ["arrow", "continue", "export", "undo", "redo"] as const;

export function iconTransform(direction: "ltr" | "rtl", icon: string): string {
  if (direction !== "rtl") return "none";
  return (MIRRORED_RTL_ICONS as readonly string[]).includes(icon) ? "scaleX(-1)" : "none";
}

export function logicalAlign(direction: "ltr" | "rtl"): "left" | "right" {
  return direction === "rtl" ? "right" : "left";
}

export function logicalMarginStart(
  direction: "ltr" | "rtl",
  px: number,
): { marginLeft?: number; marginRight?: number } {
  return direction === "rtl" ? { marginRight: px } : { marginLeft: px };
}

export function motionMode(
  reduceMotion: boolean,
  setting?: "full" | "reduced" | "none",
): "full" | "reduced" | "none" {
  if (setting === "none") return "none";
  if (setting === "reduced" || reduceMotion) return "reduced";
  return "full";
}

export function themeScope(theme: StudioTheme): Record<string, string> {
  if (theme === "dark") return { "data-theme": "dark", "data-contrast": "normal" };
  if (theme === "high-contrast") return { "data-theme": "light", "data-contrast": "high" };
  return { "data-theme": "light", "data-contrast": "normal" };
}

export interface ReviewChecklistItem {
  id: string;
  en: string;
  fa: string;
  required: boolean;
}

export const V5_REVIEW_CHECKLIST: readonly ReviewChecklistItem[] = [
  {
    id: "three-choice-home",
    en: "Home shows only three primary choices.",
    fa: "خانه فقط سه انتخاب اصلی نشان می‌دهد.",
    required: true,
  },
  {
    id: "intent-wizard",
    en: "Intent wizard cards wrap without clipping.",
    fa: "کارت‌های جادوگر هدف بدون بریدگی می‌پیچند.",
    required: true,
  },
  {
    id: "rtl-direction",
    en: "Persian screens are RTL and arrows mirror.",
    fa: "صفحه‌های فارسی راست‌به‌چپ‌اند و فلش‌ها قرینه می‌شوند.",
    required: true,
  },
  {
    id: "contrast",
    en: "Text has strong contrast in light, dark and high contrast.",
    fa: "متن در روشن، تیره و کنتراست بالا خوانا است.",
    required: true,
  },
  {
    id: "targets",
    en: "Buttons and inputs are at least 44px tall.",
    fa: "دکمه‌ها و ورودی‌ها حداقل ۴۴ پیکسل بلندند.",
    required: true,
  },
  {
    id: "scaling",
    en: "No horizontal clipping at 125% or 150% scaling.",
    fa: "در بزرگ‌نمایی ۱۲۵٪ و ۱۵۰٪ بریدگی افقی نیست.",
    required: true,
  },
];
