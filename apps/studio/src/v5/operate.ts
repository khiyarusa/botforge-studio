import type { ExportLanguage } from "../export/api";

export type OperateTarget = "computer" | "docker" | "vps";

export interface OperateGuide {
  target: OperateTarget;
  title: { en: string; fa: string };
  summary: { en: string; fa: string };
  steps: Array<{ title: { en: string; fa: string }; command: string }>;
}

export function buildOperateGuide(target: OperateTarget, language: ExportLanguage): OperateGuide {
  const runCommand =
    language === "python"
      ? "python bot.py"
      : language === "typescript"
        ? "npm start"
        : "cargo run --release";
  if (target === "docker") {
    return {
      target,
      title: { en: "Run with Docker", fa: "اجرا با داکر" },
      summary: {
        en: "Put your bot in a small box that starts the same way on any computer.",
        fa: "ربات را در یک جعبه کوچک بگذار که روی هر رایانه یکسان اجرا شود.",
      },
      steps: [
        {
          title: {
            en: "Copy .env.example to .env and add your token.",
            fa: "‎.env.example‎ را به ‎.env‎ کپی کن و توکن را بگذار.",
          },
          command: "cp .env.example .env",
        },
        {
          title: { en: "Build the box once.", fa: "جعبه را یک‌بار بساز." },
          command: "docker build -t my-bot .",
        },
        {
          title: { en: "Start the bot.", fa: "ربات را شروع کن." },
          command: "docker run --env-file .env my-bot",
        },
      ],
    };
  }
  if (target === "vps") {
    return {
      target,
      title: { en: "Put it on a small server", fa: "روی یک سرور کوچک بگذار" },
      summary: {
        en: "Copy these steps to your server. Keep the token only in .env.",
        fa: "این قدم‌ها را روی سرور بچسبان. توکن را فقط در ‎.env‎ نگه دار.",
      },
      steps: [
        {
          title: { en: "Upload your export folder.", fa: "پوشه خروجی را آپلود کن." },
          command: "scp -r my-bot user@server:/opt/my-bot",
        },
        {
          title: { en: "Install the helper libraries.", fa: "کتابخانه‌های کمکی را نصب کن." },
          command:
            language === "python"
              ? "pip install -r requirements.txt"
              : language === "typescript"
                ? "npm ci"
                : "cargo build --release --locked",
        },
        {
          title: { en: "Start it and keep it running.", fa: "شروعش کن و روشن نگه دار." },
          command: `${runCommand}  # or: docker compose up -d`,
        },
        {
          title: {
            en: "Use HTTPS for webhooks (example with Caddy).",
            fa: "برای وب‌هوک از HTTPS استفاده کن (نمونه با Caddy).",
          },
          command: "caddy reverse-proxy --from https://bot.example.com --to 127.0.0.1:8080",
        },
      ],
    };
  }
  return {
    target,
    title: { en: "Run on this computer", fa: "اجرا روی این رایانه" },
    summary: {
      en: "The easiest way: one folder, three short steps.",
      fa: "ساده‌ترین راه: یک پوشه و سه قدم کوتاه.",
    },
    steps: [
      {
        title: {
          en: "Copy .env.example to .env and paste your token.",
          fa: "‎.env.example‎ را به ‎.env‎ کپی کن و توکن را بگذار.",
        },
        command: "cp .env.example .env",
      },
      {
        title: { en: "Install the helper libraries.", fa: "کتابخانه‌های کمکی را نصب کن." },
        command:
          language === "python"
            ? "pip install -r requirements.txt"
            : language === "typescript"
              ? "npm install"
              : "cargo build",
      },
      {
        title: {
          en: "Start the bot and stop with Ctrl+C.",
          fa: "ربات را شروع کن و با Ctrl+C متوقف کن.",
        },
        command: runCommand,
      },
    ],
  };
}

export interface AliveInput {
  tokenOk: boolean;
  webhookUrl?: string;
  webhookExpected?: string;
  healthOk?: boolean;
  lastError?: string;
}

export interface AliveReport {
  state: "alive" | "needs-fix" | "waiting";
  title: { en: string; fa: string };
  message: { en: string; fa: string };
  fix: { en: string; fa: string } | null;
}

export function isMyBotAlive(input: AliveInput): AliveReport {
  if (!input.tokenOk) {
    return {
      state: "needs-fix",
      title: { en: "Token needs a check", fa: "توکن نیاز به بررسی دارد" },
      message: {
        en: "Telegram did not accept the token yet.",
        fa: "تلگرام هنوز توکن را قبول نکرده.",
      },
      fix: {
        en: "Copy the token again from @BotFather into .env or the secure vault.",
        fa: "توکن را دوباره از ‎@BotFather‎ در ‎.env‎ یا گاوصندوق امن بگذار.",
      },
    };
  }
  if (input.lastError && input.lastError.length > 0) {
    return {
      state: "needs-fix",
      title: { en: "Bot is not answering", fa: "ربات جواب نمی‌دهد" },
      message: {
        en: `Telegram reported: ${input.lastError}`,
        fa: `تلگرام گزارش داد: ${input.lastError}`,
      },
      fix: {
        en: "Check the webhook URL and make sure only one copy of the bot is running.",
        fa: "آدرس وب‌هوک را بررسی کن و مطمئن شو فقط یک نسخه ربات روشن است.",
      },
    };
  }
  if (
    input.webhookUrl &&
    input.webhookExpected &&
    input.webhookUrl.replace(/\/+$/, "") !== input.webhookExpected.replace(/\/+$/, "")
  ) {
    return {
      state: "needs-fix",
      title: { en: "Webhook points somewhere else", fa: "وب‌هوک به جای دیگری اشاره می‌کند" },
      message: {
        en: `Telegram sends updates to ${input.webhookUrl}.`,
        fa: `تلگرام پیام‌ها را به ${input.webhookUrl} می‌فرستد.`,
      },
      fix: { en: "Register the new HTTPS address again.", fa: "آدرس HTTPS تازه را دوباره ثبت کن." },
    };
  }
  if (input.healthOk === false) {
    return {
      state: "needs-fix",
      title: { en: "Health check failed", fa: "بررسی سلامت رد شد" },
      message: {
        en: "The bot is running but the health address did not answer.",
        fa: "ربات روشن است اما آدرس سلامت جواب نداد.",
      },
      fix: {
        en: "Open the health URL in a browser and check the port and HTTPS.",
        fa: "آدرس سلامت را در مرورگر باز کن و پورت و HTTPS را بررسی کن.",
      },
    };
  }
  if (input.healthOk === true) {
    return {
      state: "alive",
      title: { en: "Your bot is alive", fa: "رباتت زنده است" },
      message: {
        en: "Telegram can reach your bot and the health check passed.",
        fa: "تلگرام به رباتت می‌رسد و بررسی سلامت قبول شد.",
      },
      fix: null,
    };
  }
  return {
    state: "waiting",
    title: { en: "Waiting for the first update", fa: "منتظر اولین پیام" },
    message: {
      en: "The token is good. Send /start to your bot, then check again.",
      fa: "توکن درست است. به ربات /start بفرست و دوباره بررسی کن.",
    },
    fix: null,
  };
}
