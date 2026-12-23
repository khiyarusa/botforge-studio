export interface BilingualText {
  en: string;
  fa: string;
}

export type QuestCheck =
  | "bot"
  | "reply"
  | "simulate"
  | "export"
  | "button"
  | "data"
  | "payment"
  | "group"
  | "channel"
  | "game"
  | "deploy";

export interface V4QuestStep {
  id: string;
  title: BilingualText;
  hint: BilingualText;
  check: QuestCheck;
}

export interface V4Quest {
  id: string;
  minutes: number;
  title: BilingualText;
  steps: V4QuestStep[];
}

export const V4_QUESTS: readonly V4Quest[] = [
  {
    id: "first-bot-5min",
    minutes: 5,
    title: { en: "Your first bot in 5 minutes", fa: "اولین ربات تو در ۵ دقیقه" },
    steps: [
      {
        id: "create",
        title: { en: "Create a bot", fa: "یک ربات بساز" },
        hint: { en: "Press Make a bot on the home screen.", fa: "در خانه «ساخت ربات» را بزن." },
        check: "bot",
      },
      {
        id: "start",
        title: { en: "Answer /start", fa: "به /start جواب بده" },
        hint: {
          en: "Add a When /start block and a Send message block.",
          fa: "بلوک «وقتی /start» و «پیام بفرست» را اضافه کن.",
        },
        check: "reply",
      },
      {
        id: "test",
        title: { en: "Test in simulator", fa: "در شبیه‌ساز تست کن" },
        hint: {
          en: "Press Simulate, type /start and see the answer.",
          fa: "شبیه‌ساز را بزن، /start را بنویس و جواب را ببین.",
        },
        check: "simulate",
      },
      {
        id: "export",
        title: { en: "Download your bot", fa: "رباتت را بگیر" },
        hint: { en: "Press Export and pick a folder.", fa: "خروجی را بزن و یک پوشه انتخاب کن." },
        check: "export",
      },
    ],
  },
  {
    id: "buttons",
    title: { en: "Buttons & menus", fa: "دکمه‌ها و منوها" },
    minutes: 5,
    steps: [
      {
        id: "add",
        title: { en: "Add a button", fa: "یک دکمه اضافه کن" },
        hint: { en: "Use the Send buttons block.", fa: "از بلوک «ارسال دکمه‌ها» استفاده کن." },
        check: "button",
      },
      {
        id: "simulate",
        title: { en: "Press the button", fa: "دکمه را بزن" },
        hint: {
          en: "Open Simulate and tap your new button.",
          fa: "شبیه‌ساز را باز کن و دکمه تازه را بزن.",
        },
        check: "simulate",
      },
    ],
  },
  {
    id: "user-data",
    title: { en: "Remember user data", fa: "ذخیره اطلاعات کاربر" },
    minutes: 6,
    steps: [
      {
        id: "save",
        title: { en: "Save a name", fa: "یک نام ذخیره کن" },
        hint: {
          en: "Use Set variable after the user answers.",
          fa: "بعد از جواب کاربر از «تنظیم متغیر» استفاده کن.",
        },
        check: "data",
      },
    ],
  },
  {
    id: "shop-pay",
    title: { en: "Shop & payments basics", fa: "فروشگاه و پرداخت" },
    minutes: 8,
    steps: [
      {
        id: "item",
        title: { en: "Add a product", fa: "یک محصول اضافه کن" },
        hint: {
          en: "Open the Shop builder and add one item.",
          fa: "فروشگاه را باز کن و یک کالا اضافه کن.",
        },
        check: "payment",
      },
    ],
  },
  {
    id: "groups",
    title: { en: "Groups: welcome", fa: "گروه‌ها: خوش‌آمد" },
    minutes: 5,
    steps: [
      {
        id: "welcome",
        title: { en: "Welcome new members", fa: "به اعضای تازه خوش‌آمد بگو" },
        hint: { en: "Add a When new member block.", fa: "بلوک «وقتی عضو جدید» را اضافه کن." },
        check: "group",
      },
    ],
  },
  {
    id: "channels",
    title: { en: "Channels: post", fa: "کانال‌ها: پست" },
    minutes: 5,
    steps: [
      {
        id: "post",
        title: { en: "Send a post", fa: "یک پست بفرست" },
        hint: { en: "Use a channel post block.", fa: "از بلوک پست کانال استفاده کن." },
        check: "channel",
      },
    ],
  },
  {
    id: "games",
    title: { en: "Games: score", fa: "بازی: امتیاز" },
    minutes: 6,
    steps: [
      {
        id: "play",
        title: { en: "Add a point", fa: "یک امتیاز اضافه کن" },
        hint: { en: "Add an Add points block.", fa: "بلوک «اضافه کردن امتیاز» را اضافه کن." },
        check: "game",
      },
    ],
  },
  {
    id: "go-live",
    title: { en: "Going live", fa: "انتشار" },
    minutes: 7,
    steps: [
      {
        id: "deploy",
        title: { en: "Follow the live steps", fa: "مراحل انتشار را برو" },
        hint: {
          en: "Open Live ops and use the checklist.",
          fa: "عملیات زنده را باز کن و چک‌لیست را برو.",
        },
        check: "deploy",
      },
    ],
  },
];

export interface BlockFamilyLesson {
  id: string;
  title: BilingualText;
  summary: BilingualText;
  prompt: BilingualText;
  accept: string;
}

export const BLOCK_FAMILY_LESSONS: readonly BlockFamilyLesson[] = [
  {
    id: "events",
    title: { en: "When something happens", fa: "وقتی اتفاقی می‌افتد" },
    summary: {
      en: "Start every bot with a When block.",
      fa: "هر ربات با یک بلوک «وقتی» شروع می‌شود.",
    },
    prompt: {
      en: "Type the command users send first.",
      fa: "دستوری که کاربر اول می‌فرستد را بنویس.",
    },
    accept: "/start",
  },
  {
    id: "messages",
    title: { en: "Send a message", fa: "پیام بفرست" },
    summary: {
      en: "Send message shows words to the user.",
      fa: "«پیام بفرست» حرف‌هایت را به کاربر نشان می‌دهد.",
    },
    prompt: { en: "Say hello in the box.", fa: "در جعبه سلام کن." },
    accept: "hello",
  },
  {
    id: "logic",
    title: { en: "Ask and choose", fa: "سؤال و انتخاب" },
    summary: { en: "If blocks pick one path.", fa: "بلوک «اگر» یک مسیر را انتخاب می‌کند." },
    prompt: { en: "Type yes to pick the happy path.", fa: "برای مسیر خوشحال yes بنویس." },
    accept: "yes",
  },
  {
    id: "variables-lists",
    title: { en: "Remember values", fa: "نگه‌داری مقدار" },
    summary: {
      en: "Variables keep one value for later.",
      fa: "متغیر یک مقدار را برای بعد نگه می‌دارد.",
    },
    prompt: { en: "Save the word name.", fa: "کلمه name را ذخیره کن." },
    accept: "name",
  },
  {
    id: "ai",
    title: { en: "Helpful smart replies", fa: "پاسخ‌های هوشمند" },
    summary: {
      en: "AI blocks answer questions with your notes.",
      fa: "بلوک‌های هوش مصنوعی با یادداشت‌هایت جواب می‌دهند.",
    },
    prompt: { en: "Type a simple question.", fa: "یک سؤال ساده بنویس." },
    accept: "how",
  },
  {
    id: "database",
    title: { en: "Save in tables", fa: "ذخیره در جدول" },
    summary: {
      en: "Tables keep many rows of data.",
      fa: "جدول‌ها ردیف‌های زیادی از داده را نگه می‌دارند.",
    },
    prompt: { en: "Name one table: users", fa: "یک جدول را نام ببر: users" },
    accept: "users",
  },
  {
    id: "games-economy",
    title: { en: "Points and prizes", fa: "امتیاز و جایزه" },
    summary: { en: "Points reward players.", fa: "امتیاز به بازیکنان جایزه می‌دهد." },
    prompt: { en: "Type the word points.", fa: "کلمه points را بنویس." },
    accept: "points",
  },
  {
    id: "payments-shop",
    title: { en: "Sell products", fa: "فروش محصول" },
    summary: {
      en: "Shop blocks take orders and send invoices.",
      fa: "بلوک‌های فروشگاه سفارش می‌گیرند و فاکتور می‌فرستند.",
    },
    prompt: { en: "Type the word order.", fa: "کلمه order را بنویس." },
    accept: "order",
  },
  {
    id: "groups-channels",
    title: { en: "Groups and channels", fa: "گروه و کانال" },
    summary: {
      en: "Group and channel blocks manage members and posts.",
      fa: "بلوک‌های گروه و کانال اعضا و پست‌ها را مدیریت می‌کنند.",
    },
    prompt: { en: "Type the word group.", fa: "کلمه group را بنویس." },
    accept: "group",
  },
];

export type StuckAction = "none" | "hint" | "show-me" | "do-it-for-me";

export function nextStuckAction(wrongAttempts: number, idleSeconds: number): StuckAction {
  if (wrongAttempts >= 3 || idleSeconds >= 60) return "do-it-for-me";
  if (wrongAttempts === 2 || idleSeconds >= 30) return "show-me";
  if (wrongAttempts === 1 || idleSeconds >= 15) return "hint";
  return "none";
}

export interface QuestSave {
  questId: string;
  stepIndex: number;
  completed: boolean;
  wrongAttempts: number;
}

const KEY = "botforge.v4quest.v1";

export function loadQuestSaves(): Record<string, QuestSave> {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, QuestSave>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveQuestSave(save: QuestSave): Record<string, QuestSave> {
  const all = { ...loadQuestSaves(), [save.questId]: save };
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
  return all;
}

export function checkQuestStep(
  quest: V4Quest,
  stepIndex: number,
  doneChecks: readonly string[],
): boolean {
  const step = quest.steps[stepIndex];
  return Boolean(step && doneChecks.includes(step.check));
}

export function questProgress(save: QuestSave, quest: V4Quest): number {
  if (save.completed) return 100;
  return Math.round((Math.min(save.stepIndex, quest.steps.length) / quest.steps.length) * 100);
}

export function checkSandboxAnswer(lesson: BlockFamilyLesson, answer: string): boolean {
  return answer.trim().toLowerCase().includes(lesson.accept.toLowerCase());
}
