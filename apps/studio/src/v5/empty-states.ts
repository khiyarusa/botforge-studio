export interface EmptyStateCopy {
  id: string;
  title: { en: string; fa: string };
  example: { en: string; fa: string };
  action: { en: string; fa: string };
}

const copy = (
  id: string,
  title: [string, string],
  example: [string, string],
  action: [string, string],
): EmptyStateCopy => ({
  id,
  title: { en: title[0], fa: title[1] },
  example: { en: example[0], fa: example[1] },
  action: { en: action[0], fa: action[1] },
});

export const EMPTY_STATES: readonly EmptyStateCopy[] = [
  copy(
    "recent",
    ["No bots yet", "هنوز رباتی نداری"],
    ["Example: make a welcome bot.", "مثال: یک ربات خوش‌آمد بساز."],
    ["Make my first bot", "اولین رباتم را بساز"],
  ),
  copy(
    "history",
    ["No saved versions yet", "هنوز نسخه‌ای نیست"],
    ["Example: press Save a version.", "مثال: ذخیره نسخه را بزن."],
    ["Save this version", "این نسخه را ذخیره کن"],
  ),
  copy(
    "comments",
    ["No notes yet", "هنوز یادداشتی نیست"],
    ["Example: note the start block.", "مثال: روی بلوک شروع یادداشت بگذار."],
    ["Add the first note", "اولین یادداشت را بنویس"],
  ),
  copy(
    "simulator",
    ["No chat yet", "هنوز پیامی نیست"],
    ["Example: type /start and press Send.", "مثال: /start را بنویس و ارسال را بزن."],
    ["Try /start now", "همین حالا /start را امتحان کن"],
  ),
  copy(
    "scenarios",
    ["No tests yet", "هنوز آزمایشی نیست"],
    ["Example: add a test for /start.", "مثال: آزمایشی برای /start اضافه کن."],
    ["Add an example test", "یک آزمایش نمونه اضافه کن"],
  ),
  copy(
    "palette",
    ["Nothing matched", "چیزی پیدا نشد"],
    ["Example: try shop or ایمیل.", "مثال: فروشگاه یا ایمیل را امتحان کن."],
    ["Show all choices", "همه گزینه‌ها را نشان بده"],
  ),
];

export function getEmptyState(id: string): EmptyStateCopy | undefined {
  return EMPTY_STATES.find((item) => item.id === id);
}
