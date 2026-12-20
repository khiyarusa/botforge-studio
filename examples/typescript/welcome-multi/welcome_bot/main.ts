import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Bot, InlineKeyboard } from "grammy";
import { Logic } from "./logic.js";
import type { SendOptions, Transport, User } from "./runtime.js";

// grammY adapter with environment settings, retries and send pacing.
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function loadEnvFile(path = ".env"): void {
  try {
    const content = readFileSync(path, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#") || !line.includes("=")) continue;
      const index = line.indexOf("=");
      const key = line.slice(0, index).trim();
      const value = line.slice(index + 1).trim().replace(/^["']|["']$/g, "");
      if (key && !(key in process.env)) process.env[key] = value;
    }
  } catch {
    // .env is optional; environment variables still work.
  }
}

function requireEnv(name: string, placeholder: string, message: string): string {
  const value = (process.env[name] ?? "").trim();
  if (!value || value === placeholder) {
    throw new Error(message);
  }
  return value;
}

function buildUser(from: { id: number; first_name: string; last_name?: string; username?: string }): User {
  const fullName = [from.first_name, from.last_name].filter(Boolean).join(" ") || from.first_name;
  return {
    id: from.id,
    name: fullName,
    username: from.username ?? "",
    isAdmin: false,
  };
}

export function buildBot(token: string): Bot {
  const bot = new Bot(token);
  const logic = new Logic();
  const minInterval = Number(process.env["BOTFORGE_MIN_SEND_INTERVAL"] ?? "0.05");

  const createTransport = (chatId: number): Transport => {
    let lastSent = 0;
    let lock: Promise<void> = Promise.resolve();
    return {
      async sendMessage(text: string, options?: SendOptions): Promise<void> {
        const run = async (): Promise<void> => {
          for (let attempt = 0; attempt < 3; attempt += 1) {
            const delay = minInterval - (Date.now() - lastSent) / 1000;
            if (delay > 0) await sleep(delay * 1000);
            try {
              const keyboard = new InlineKeyboard();
              for (const button of options?.buttons ?? []) {
                keyboard.text(button.text, button.payload);
              }
              const replyMarkup = (options?.buttons ?? []).length > 0 ? keyboard : undefined;
              await bot.api.sendMessage(chatId, text, replyMarkup ? { reply_markup: replyMarkup } : {});
              lastSent = Date.now();
              return;
            } catch (error) {
              const retryAfter =
                typeof error === "object" && error !== null && "parameters" in error
                  ? (error as { parameters?: { retry_after?: number } }).parameters?.retry_after
                  : undefined;
              if (typeof retryAfter === "number") {
                await sleep(Math.min(retryAfter, 30) * 1000);
                continue;
              }
              console.error("Telegram could not send a message:", error instanceof Error ? error.message : "unknown error");
              return;
            }
          }
        };
        const next = lock.then(run, run);
        lock = next;
        await next;
      },
    };
  };

  bot.on("message:text", async (ctx): Promise<void> => {
    const message = ctx.message;
    const from = ctx.from;
    if (!message || !from) return;
    try {
      await logic.handleMessage(message.text, buildUser(from), createTransport(message.chat.id));
    } catch (error) {
      console.error("Bot handler failed:", error instanceof Error ? error.message : "unknown error");
    }
  });

  bot.on("callback_query:data", async (ctx): Promise<void> => {
    const query = ctx.callbackQuery;
    const from = ctx.from;
    const message = query?.message;
    const chatId = message && "chat" in message ? message.chat.id : ctx.chat?.id;
    const data = query?.data;
    if (!query || !from || !data || chatId === undefined) return;
    await ctx.answerCallbackQuery();
    try {
      await logic.handleMessage(data, buildUser(from), createTransport(chatId), { isButton: true });
    } catch (error) {
      console.error("Bot handler failed:", error instanceof Error ? error.message : "unknown error");
    }
  });

  return bot;
}

export async function main(): Promise<void> {
  loadEnvFile();
  const token = requireEnv(
    "TELEGRAM_BOT_TOKEN",
    "replace-me-with-your-bot-token",
    "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.",
  );
  const bot = buildBot(token);
  await bot.start();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
