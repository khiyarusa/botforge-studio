import type { TemplateId } from "../templates";

export type IntentGoalId = "shop" | "group" | "quiz" | "booking" | "channel" | "game";
export interface IntentGoal {
  id: IntentGoalId;
  templateId: TemplateId;
  title: { en: string; fa: string };
  description: { en: string; fa: string };
  icon: "template" | "group" | "examples" | "save" | "export" | "sparkles";
  tone: string;
}

const goal = (
  id: IntentGoalId,
  templateId: TemplateId,
  title: [string, string],
  description: [string, string],
  icon: IntentGoal["icon"],
  tone: string,
): IntentGoal => ({
  id,
  templateId,
  title: { en: title[0], fa: title[1] },
  description: { en: description[0], fa: description[1] },
  icon,
  tone,
});

export const INTENT_GOALS: readonly IntentGoal[] = [
  goal(
    "shop",
    "shop-store",
    ["Shop bot", "ربات فروشگاه"],
    ["Sell things with a cart and coins.", "با سبد و سکه چیزی بفروش."],
    "export",
    "shop-payments",
  ),
  goal(
    "group",
    "group",
    ["Group helper", "مدیر گروه"],
    ["Welcome new people and keep chats tidy.", "به تازه‌ها خوش‌آمد بگو و چت را مرتب کن."],
    "group",
    "users-groups",
  ),
  goal(
    "quiz",
    "quiz-game",
    ["Quiz bot", "ربات کوییز"],
    ["Ask fun questions and give points.", "سؤال‌های بامزه بپرس و امتیاز بده."],
    "examples",
    "games-economy",
  ),
  goal(
    "booking",
    "appointment",
    ["Booking bot", "ربات نوبت‌دهی"],
    ["Let people pick a time to meet.", "بگذار مردم زمان قرار را انتخاب کنند."],
    "save",
    "automation",
  ),
  goal(
    "channel",
    "channel",
    ["Channel helper", "ربات کانال"],
    ["Send posts to your channel.", "به کانالت پست بفرست."],
    "template",
    "messages",
  ),
  goal(
    "game",
    "score-game",
    ["Game bot", "ربات بازی"],
    ["Add points, coins and a small game.", "امتیاز و سکه و یک بازی کوچک اضافه کن."],
    "sparkles",
    "games-economy",
  ),
];

export function getIntentGoal(id: string): IntentGoal | undefined {
  return INTENT_GOALS.find((item) => item.id === id);
}
