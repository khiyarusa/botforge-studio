import rawTutorials from "../../../../fixtures/tutorials/tutorials.v1.json";

import enLocale from "../locales/en.json";
import faLocale from "../locales/fa.json";
import { baseLocale, type Locale } from "../i18n";

export interface LocalizedText {
  en: string;
  fa: string;
}

export interface TutorialStepDefinition {
  id: string;
  kind: "info" | "wait";
  focusBlock?: string;
  command?: string;
  action?: "simulate_reply" | "add_block";
  expectText?: string;
  blockType?: string;
  target?: string;
  title?: LocalizedText;
  body?: LocalizedText;
  tip?: LocalizedText;
  waitHint?: LocalizedText;
  adaptHint?: LocalizedText;
  successText?: LocalizedText;
}

export interface LessonDefinitionData {
  id: string;
  templateId: string;
  steps: readonly TutorialStepDefinition[];
}

export interface QuestBadgeDefinition {
  id: string;
  icon: string;
  name: LocalizedText;
}

export interface QuestDefinition {
  id: string;
  templateId: string | null;
  xp: number;
  badge: QuestBadgeDefinition;
  title: LocalizedText;
  summary: LocalizedText;
  steps: readonly TutorialStepDefinition[];
}

export interface GalleryTourData {
  command: string;
  expectText: string;
  focusBlock: string;
}

export interface GalleryItemDefinition {
  id: string;
  templateId: string;
  tone: string;
  icon: string;
  title: LocalizedText;
  description: LocalizedText;
  tour: GalleryTourData;
}

export interface TutorialRegistry {
  format: string;
  schemaVersion: number;
  lessons: readonly LessonDefinitionData[];
  quests: readonly QuestDefinition[];
  gallery: readonly GalleryItemDefinition[];
}

export const TUTORIAL_REGISTRY = rawTutorials as unknown as TutorialRegistry;
export const LESSON_DEFINITIONS = TUTORIAL_REGISTRY.lessons;
export const QUEST_DEFINITIONS = TUTORIAL_REGISTRY.quests;
export const GALLERY_ITEMS = TUTORIAL_REGISTRY.gallery;
export const GALLERY_TOUR_XP = 10;
export const GALLERY_TOUR_STEP_COUNT = 3;
export const TARGETS_FOR_TEST = [
  '[data-tour="workspace"]',
  '[data-tour="simulator"]',
  '[data-tour="block-search"]',
  '[data-tour="validation"]',
  '[data-tour="export"]',
  '[data-tour="toolbar"]',
] as const;
export const TUTORIAL_TARGETS = TARGETS_FOR_TEST;

export function localizedText(text: LocalizedText | undefined, locale: Locale): string {
  if (!text) {
    return "";
  }
  return text[baseLocale(locale)];
}

export function getQuestDefinition(questId: string | null | undefined): QuestDefinition | null {
  if (!questId) {
    return null;
  }
  return QUEST_DEFINITIONS.find((quest) => quest.id === questId) ?? null;
}

export function getGalleryItem(itemId: string | null | undefined): GalleryItemDefinition | null {
  if (!itemId) {
    return null;
  }
  return GALLERY_ITEMS.find((item) => item.id === itemId) ?? null;
}

export type TourKind = "quest" | "gallery";

export interface TourDefinition {
  id: string;
  kind: TourKind;
  xp: number;
  badge: QuestBadgeDefinition | null;
  title: string;
  summary: string;
  steps: readonly TutorialStepDefinition[];
}

export function tourProgressId(kind: TourKind, id: string): string {
  return `${kind}:${id}`;
}

export function parseTourProgressId(
  tourId: string | null | undefined,
): { kind: TourKind; id: string } | null {
  if (!tourId) {
    return null;
  }
  const [kind, ...rest] = tourId.split(":");
  const id = rest.join(":");
  if ((kind === "quest" || kind === "gallery") && id.length > 0) {
    return { kind, id };
  }
  return null;
}

const HEX_FALLBACK_ICON = "sparkles";

export function galleryItemIcon(item: GalleryItemDefinition): string {
  return item.icon || HEX_FALLBACK_ICON;
}

/**
 * Builds a real, localized guided tour from a gallery item's versioned data.
 * The simulator step waits for the user's actual command/reply and adapts when
 * they try something else.
 */
export function buildGalleryTour(item: GalleryItemDefinition, locale: Locale): TourDefinition {
  const name = localizedText(item.title, locale);
  const copies: Record<"en" | "fa", Record<string, string>> = {
    en: enLocale.tutorials.galleryTour,
    fa: faLocale.tutorials.galleryTour,
  };
  const blockNames: Record<"en" | "fa", Record<string, { name?: string }>> = {
    en: enLocale.blocks,
    fa: faLocale.blocks,
  };
  const fill = (key: string, targetLocale: "en" | "fa") => {
    const values: Record<string, string> = {
      name: localizedText(item.title, targetLocale),
      command: item.tour.command,
      expected: item.tour.expectText,
      block: blockNames[targetLocale][item.tour.focusBlock]?.name ?? item.tour.focusBlock,
    };
    const template = copies[targetLocale][key] ?? "";
    return template.replace(/\{\{(\w+)\}\}/g, (_match, token: string) => values[token] ?? "");
  };
  const localizedCopy = (key: string): LocalizedText => ({
    en: fill(key, "en"),
    fa: fill(key, "fa"),
  });
  const steps: TutorialStepDefinition[] = [
    {
      id: "meet",
      kind: "info",
      focusBlock: item.tour.focusBlock,
      target: '[data-tour="workspace"]',
      title: localizedCopy("meetTitle"),
      body: localizedCopy("meetBody"),
      tip: localizedCopy("meetTip"),
    },
    {
      id: "try",
      kind: "wait",
      action: "simulate_reply",
      command: item.tour.command,
      expectText: item.tour.expectText,
      target: '[data-tour="simulator"]',
      title: localizedCopy("tryTitle"),
      body: localizedCopy("tryBody"),
      tip: localizedCopy("tryTip"),
      waitHint: localizedCopy("waitHint"),
      adaptHint: localizedCopy("adaptHint"),
      successText: localizedCopy("successText"),
    },
    {
      id: "finish",
      kind: "info",
      title: localizedCopy("finishTitle"),
      body: localizedCopy("finishBody"),
    },
  ];
  return {
    id: item.id,
    kind: "gallery",
    xp: GALLERY_TOUR_XP,
    badge: null,
    title: name,
    summary: localizedText(item.description, locale),
    steps,
  };
}

export function buildQuestTour(quest: QuestDefinition, locale: Locale): TourDefinition {
  return {
    id: quest.id,
    kind: "quest",
    xp: quest.xp,
    badge: quest.badge,
    title: localizedText(quest.title, locale),
    summary: localizedText(quest.summary, locale),
    steps: quest.steps,
  };
}

export function resolveTour(kind: TourKind, id: string, locale: Locale): TourDefinition | null {
  if (kind === "quest") {
    const quest = getQuestDefinition(id);
    return quest ? buildQuestTour(quest, locale) : null;
  }
  const item = getGalleryItem(id);
  return item ? buildGalleryTour(item, locale) : null;
}
