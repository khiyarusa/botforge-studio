import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";

export type ExportGoal = "pc" | "online" | "developer";

export interface ExportGoalOption {
  id: ExportGoal;
  title: { en: string; fa: string };
  description: { en: string; fa: string };
  language: "python" | "typescript" | "rust";
  transport: "polling" | "webhook";
  docker: boolean;
  outputMode: "single_file" | "multi_file";
}

export const EXPORT_GOALS: readonly ExportGoalOption[] = [
  {
    id: "pc",
    title: { en: "Run on my computer", fa: "اجرا روی رایانه من" },
    description: {
      en: "The easiest way. One Python file and a simple guide.",
      fa: "ساده‌ترین راه. یک فایل پایتون و یک راهنمای ساده.",
    },
    language: "python",
    transport: "polling",
    docker: false,
    outputMode: "single_file",
  },
  {
    id: "online",
    title: { en: "Put it online", fa: "گذاشتن روی اینترنت" },
    description: {
      en: "Ready for a server with a webhook.",
      fa: "آماده برای سرور با وب‌هوک.",
    },
    language: "python",
    transport: "webhook",
    docker: true,
    outputMode: "multi_file",
  },
  {
    id: "developer",
    title: { en: "Give to a developer", fa: "دادن به برنامه‌نویس" },
    description: {
      en: "Full project files in any supported language.",
      fa: "همه فایل‌های پروژه با هر زبان پشتیبانی‌شده.",
    },
    language: "python",
    transport: "polling",
    docker: false,
    outputMode: "multi_file",
  },
];

export interface FileExplanation {
  level: "beginner" | "advanced";
  en: string;
  fa: string;
}

export function explainExportFile(path: string): FileExplanation {
  const file = path.toLowerCase();
  if (file.includes("readme-beginner")) {
    return {
      level: "beginner",
      en: "Start here. This guide explains every file in simple words.",
      fa: "از اینجا شروع کن. این راهنما همه فایل‌ها را با زبان ساده توضیح می‌دهد.",
    };
  }
  if (file.includes(".env")) {
    return {
      level: "beginner",
      en: "Your secret bot token goes here. Never share this file.",
      fa: "توکن محرمانه ربات اینجاست. این فایل را هرگز به کسی نده.",
    };
  }
  if (file.includes("readme")) {
    return {
      level: "beginner",
      en: "How to set up and start the bot.",
      fa: "راهنمای نصب و اجرای ربات.",
    };
  }
  if (
    file.endsWith("bot.py") ||
    file.endsWith("index.ts") ||
    file.endsWith("main.rs") ||
    file.endsWith("src/main.rs")
  ) {
    return {
      level: "beginner",
      en: "The bot itself: the blocks you drew become code here.",
      fa: "خود ربات: بلوک‌هایی که چیدی اینجا کد می‌شوند.",
    };
  }
  if (
    file.includes("requirements") ||
    file.includes("package.json") ||
    file.includes("cargo.toml")
  ) {
    return {
      level: "beginner",
      en: "The list of small helper libraries the bot needs.",
      fa: "فهرست کتابخانه‌های کمکی که ربات لازم دارد.",
    };
  }
  if (
    file.includes("start") ||
    file.includes(".sh") ||
    file.includes(".bat") ||
    file.includes(".ps1")
  ) {
    return {
      level: "beginner",
      en: "Press or double-click this to start the bot for you.",
      fa: "این را اجرا کن تا ربات خودکار شروع شود.",
    };
  }
  if (file.endsWith(".md")) {
    return {
      level: "beginner",
      en: "Helpful notes written for you.",
      fa: "یادداشت‌های راهنما برای تو.",
    };
  }
  return {
    level: "advanced",
    en: "Extra helper file for advanced setup. You can ignore it at first.",
    fa: "فایل کمکی برای تنظیم پیشرفته. اول می‌توانی نادیده بگیری.",
  };
}

export function partitionExportFiles<T extends { path: string }>(
  files: readonly T[],
): { simple: T[]; advanced: T[] } {
  const simple: T[] = [];
  const advanced: T[] = [];
  for (const file of files) {
    if (explainExportFile(file.path).level === "advanced") advanced.push(file);
    else simple.push(file);
  }
  return { simple, advanced };
}

export function buildBeginnerReadme(projectName: string, language: string): string {
  const runtime =
    language === "python" ? "python bot.py" : language === "typescript" ? "npm start" : "cargo run";
  const install =
    language === "python"
      ? "pip install -r requirements.txt"
      : language === "typescript"
        ? "npm install"
        : "cargo build";
  return `# ${projectName} — Start here / از اینجا شروع کن

## English
This folder is your finished bot. You do not need to read the code.

### What is in this folder
- **bot.py / index.ts / src/main.rs** — the bot program made from your blocks.
- **.env.example** — copy it to **.env** and put your bot token after \`BOT_TOKEN=\`.
- **README.md** — English and Persian setup notes.
- **tests/ and config files** — optional checks for developers.

### Run in 3 steps
1. Install the helper libraries once: \`${install}\`
2. Copy \`.env.example\` to \`.env\` and paste your token from @BotFather.
3. Start the bot: \`${runtime}\`

### How to stop
Press \`Ctrl+C\` in the window, or close the window. Your bot stops safely.

### Where the token goes
Only inside the \`.env\` file. Never paste it into chats, screenshots or shared templates.

### Common problems
- **"BOT_TOKEN is missing"** — create \`.env\` next to the bot and paste the token.
- **"python not found"** — install Python 3 from python.org, then try again.
- **Bot does not reply** — make sure nobody else is running the same token, then restart.

## فارسی
این پوشه ربات آماده توست. لازم نیست کد را بخوانی.

### در این پوشه چیست
- **bot.py / index.ts / src/main.rs** — برنامه ربات که از بلوک‌های تو ساخته شده.
- **.env.example** — آن را به **.env** کپی کن و توکن ربات را بعد از \`BOT_TOKEN=\` بگذار.
- **README.md** — راهنمای نصب انگلیسی و فارسی.
- **tests/ و فایل‌های تنظیمات** — بررسی‌های اختیاری برای برنامه‌نویس‌ها.

### اجرا در ۳ قدم
۱. کتابخانه‌های کمکی را یک‌بار نصب کن: \`${install}\`
۲. فایل \`.env.example\` را به \`.env\` کپی کن و توکن را از ‎@BotFather‎ بگذار.
۳. ربات را شروع کن: \`${runtime}\`

### چطور متوقف شود
کلید \`Ctrl+C\` را بزن یا پنجره را ببند. ربات بی‌خطر متوقف می‌شود.

### توکن کجا می‌رود
فقط داخل فایل \`.env\`. آن را هرگز در چت، عکس یا قالب مشترک نگذار.

### مشکلات رایج
- **«BOT_TOKEN وجود ندارد»** — فایل \`.env\` را کنار ربات بساز و توکن را بگذار.
- **«python پیدا نشد»** — پایتون ۳ را از python.org نصب کن و دوباره امتحان کن.
- **ربات جواب نمی‌دهد** — مطمئن شو کس دیگری با همین توکن ربات را اجرا نمی‌کند و دوباره شروع کن.
`;
}

export interface ChecklistItem {
  id: "events" | "reply" | "orphans" | "token" | "guide";
  ok: boolean;
  fix?: "open-editor" | "add-welcome" | "remove-token" | "add-env";
  title: { en: string; fa: string };
  detail: { en: string; fa: string };
  fixLabel: { en: string; fa: string };
}

export interface PreExportChecklist {
  ok: boolean;
  items: ChecklistItem[];
}

const TOKEN_PATTERN =
  /\b(?:\d{6,}:[A-Za-z0-9_-]{20,}|(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)\b/;

export function preExportChecklist(ir: ProjectIr): PreExportChecklist {
  const report = validateIr(ir);
  const codes = report.diagnostics.map((item) => item.code);
  const blocks = ir.blocks ?? [];
  const hasEvent = blocks.some((block) => block.type.startsWith("event_"));
  const hasReply = blocks.some(
    (block) => block.type.startsWith("send_") || block.type.startsWith("message_"),
  );
  const hasOrphans = codes.includes("ir.disconnected_stack");
  const hasMissingEvent = codes.includes("ir.missing_event") || !hasEvent;
  const serialized = JSON.stringify(ir);
  const hasToken = TOKEN_PATTERN.test(serialized);
  const hasGuide = !report.diagnostics.some((item) => item.severity === "error");

  const items: ChecklistItem[] = [
    {
      id: "events",
      ok: !hasMissingEvent,
      fix: hasMissingEvent ? "add-welcome" : undefined,
      title: { en: "A way to start", fa: "یک راه شروع" },
      detail: {
        en: hasMissingEvent
          ? "Your bot has no When /start block, so it cannot answer yet."
          : "Your bot knows which message to listen for.",
        fa: hasMissingEvent
          ? "ربات بلوک «وقتی /start» ندارد و هنوز جواب نمی‌دهد."
          : "ربات می‌داند به کدام پیام گوش بدهد.",
      },
      fixLabel: { en: "Show me how", fa: "نشانم بده" },
    },
    {
      id: "reply",
      ok: hasReply,
      fix: hasReply ? undefined : "add-welcome",
      title: { en: "A reply to send", fa: "پاسخ برای فرستادن" },
      detail: {
        en: hasReply
          ? "Your bot sends an answer."
          : "Add a Send message block so the bot can answer.",
        fa: hasReply ? "ربات جواب می‌فرستد." : "یک بلوک «پیام بفرست» اضافه کن تا ربات جواب بدهد.",
      },
      fixLabel: { en: "Open editor", fa: "باز کردن ویرایشگر" },
    },
    {
      id: "orphans",
      ok: !hasOrphans,
      fix: hasOrphans ? "open-editor" : undefined,
      title: { en: "No loose blocks", fa: "بدون بلوک جداشده" },
      detail: {
        en: hasOrphans
          ? "Some blocks are not connected to anything. Connect or remove them."
          : "Every block is connected.",
        fa: hasOrphans
          ? "بعضی بلوک‌ها به چیزی وصل نیستند. وصل یا حذفشان کن."
          : "همه بلوک‌ها وصل هستند.",
      },
      fixLabel: { en: "Open editor", fa: "باز کردن ویرایشگر" },
    },
    {
      id: "token",
      ok: !hasToken,
      fix: hasToken ? "remove-token" : undefined,
      title: { en: "Your token stays secret", fa: "توکن محرمانه می‌ماند" },
      detail: {
        en: hasToken
          ? "A bot token is inside the project. Remove it before exporting."
          : "No token is inside the project. Put it in .env after export.",
        fa: hasToken
          ? "یک توکن ربات داخل پروژه است. قبل از خروجی آن را بردار."
          : "توکنی داخل پروژه نیست. بعد از خروجی آن را در ‎.env‎ بگذار.",
      },
      fixLabel: { en: "Remove token", fa: "حذف توکن" },
    },
    {
      id: "guide",
      ok: hasGuide,
      fix: hasGuide ? undefined : "open-editor",
      title: { en: "Project is ready", fa: "پروژه آماده است" },
      detail: {
        en: hasGuide
          ? "A simple guide will be added to the export folder."
          : "Fix the red project errors before exporting.",
        fa: hasGuide
          ? "یک راهنمای ساده به پوشه خروجی اضافه می‌شود."
          : "قبل از خروجی، خطاهای قرمز پروژه را درست کن.",
      },
      fixLabel: { en: "Open editor", fa: "باز کردن ویرایشگر" },
    },
  ];

  return { ok: items.every((item) => item.ok), items };
}

export function withBeginnerGuide(
  files: readonly { path: string; content: string }[],
  projectName: string,
  language: string,
): { path: string; content: string }[] {
  if (files.some((file) => file.path.toLowerCase().includes("readme-beginner"))) {
    return [...files];
  }
  const guide = {
    path: "README-BEGINNER.md",
    content: buildBeginnerReadme(projectName, language),
  };
  return [guide, ...files];
}

export function envExampleFile(): { path: string; content: string } {
  return {
    path: ".env.example",
    content: "BOT_TOKEN=put_your_bot_token_here\n",
  };
}
