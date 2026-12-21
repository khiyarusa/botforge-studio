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

  const resolveChat = (chatId: string): number | string => {
    const trimmed = chatId.trim();
    return /^-?\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
  };

  const createTransport = (chatId: number | string, incomingMessageId?: number): Transport => {
    let lastSent = 0;
    let lock: Promise<void> = Promise.resolve();
    const resolveMessageId = (messageId: string): number => {
      if (/^-?\d+$/.test(messageId)) return Number(messageId);
      return incomingMessageId ?? 0;
    };
    const runWithRetry = async (action: () => Promise<unknown>): Promise<void> => {
      const run = async (): Promise<void> => {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const delay = minInterval - (Date.now() - lastSent) / 1000;
          if (delay > 0) await sleep(delay * 1000);
          try {
            await action();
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
            console.error(
              "Telegram could not send a message:",
              error instanceof Error ? error.message : "unknown error",
            );
            return;
          }
        }
      };
      const next = lock.then(run, run);
      lock = next;
      await next;
    };
    return {
      async sendMessage(text: string, options?: SendOptions): Promise<void> {
        const keyboard = new InlineKeyboard();
        for (const button of options?.buttons ?? []) {
          keyboard.text(button.text, button.payload);
        }
        const replyMarkup = (options?.buttons ?? []).length > 0 ? keyboard : undefined;
        await runWithRetry(() =>
          bot.api.sendMessage(chatId, text, replyMarkup ? { reply_markup: replyMarkup } : {}),
        );
      },
      async sendMiniApp(text: string, url: string, button: string): Promise<void> {
        if (!/^https:\/\/[^\s]{1,2040}$/i.test(url)) {
          console.error("Mini app URL must be a public HTTPS address; message skipped.");
          return;
        }
        const keyboard = new InlineKeyboard().webApp(button || "Open mini app", url);
        await runWithRetry(() =>
          bot.api.sendMessage(chatId, text, { reply_markup: keyboard }),
        );
      },
      async sendMedia(kind: string, url: string, caption: string): Promise<void> {
        if (kind === "video") {
          await runWithRetry(() => bot.api.sendVideo(chatId, url, { caption }));
        } else if (kind === "document") {
          await runWithRetry(() => bot.api.sendDocument(chatId, url, { caption }));
        } else {
          await runWithRetry(() => bot.api.sendPhoto(chatId, url, { caption }));
        }
      },
      async sendKeyboard(text: string, buttons: string[]): Promise<void> {
        const replyMarkup = {
          keyboard: buttons.map((label) => [{ text: label }]),
          resize_keyboard: true,
        };
        await runWithRetry(() => bot.api.sendMessage(chatId, text, { reply_markup: replyMarkup }));
      },
      async editMessage(messageId: string, text: string): Promise<void> {
        await runWithRetry(() => bot.api.editMessageText(chatId, resolveMessageId(messageId), text));
      },
      async deleteMessage(messageId: string): Promise<void> {
        await runWithRetry(() => bot.api.deleteMessage(chatId, resolveMessageId(messageId)));
      },
      async pinMessage(messageId: string): Promise<void> {
        await runWithRetry(() => bot.api.pinChatMessage(chatId, resolveMessageId(messageId)));
      },
      async sendToChannel(target: string, text: string): Promise<void> {
        await runWithRetry(() => bot.api.sendMessage(resolveChat(target), text));
      },
      async warnUser(user: User, reason: string): Promise<void> {
        await runWithRetry(() => bot.api.sendMessage(chatId, `Warning for ${user.name}: ${reason}`));
      },
      async muteUser(user: User, minutes: number): Promise<void> {
        const untilDate = Math.floor(Date.now() / 1000) + Math.max(1, Math.trunc(minutes)) * 60;
        await runWithRetry(() =>
          bot.api.restrictChatMember(
            chatId,
            user.id,
            { can_send_messages: false },
            { until_date: untilDate },
          ),
        );
      },
      async banUser(user: User, reason: string): Promise<void> {
        void reason;
        await runWithRetry(() => bot.api.banChatMember(chatId, user.id));
      },
      async setRole(user: User, role: string): Promise<void> {
        if (role === "admin") {
          await runWithRetry(() => bot.api.promoteChatMember(chatId, user.id));
        } else {
          console.info(`Role for ${user.name} set to ${role}`);
        }
      },
    };
  };

  bot.on("message", async (ctx): Promise<void> => {
    const message = ctx.message;
    if (!message) return;
    let trigger: string | undefined;
    let sender = ctx.from;
    let miniAppData: string | undefined;
    if (message.web_app_data) {
      trigger = "[mini_app]";
      miniAppData = message.web_app_data.data;
    } else if (message.photo && message.photo.length > 0) {
      trigger = "[photo]";
    } else if (message.document) {
      trigger = "[file]";
    } else if (message.new_chat_members && message.new_chat_members.length > 0) {
      const joined = message.new_chat_members[0];
      if (joined) {
        trigger = "[join]";
        sender = joined;
      }
    } else if (message.text !== undefined) {
      trigger = message.text;
    }
    if (!trigger || !sender) return;
    try {
      await logic.handleMessage(
        trigger,
        buildUser(sender),
        createTransport(message.chat.id, message.message_id),
        miniAppData !== undefined ? { miniAppData } : {},
      );
    } catch (error) {
      console.error("Bot handler failed:", error instanceof Error ? error.message : "unknown error");
    }
  });

  bot.on("callback_query:data", async (ctx): Promise<void> => {
    const query = ctx.callbackQuery;
    const from = ctx.from;
    const message = query?.message;
    const chatId = message && "chat" in message ? message.chat.id : ctx.chat?.id;
    const messageId = message && "message_id" in message ? message.message_id : undefined;
    const data = query?.data;
    if (!query || !from || !data || chatId === undefined) return;
    await ctx.answerCallbackQuery();
    try {
      await logic.handleMessage(data, buildUser(from), createTransport(chatId, messageId), {
        isButton: true,
      });
    } catch (error) {
      console.error("Bot handler failed:", error instanceof Error ? error.message : "unknown error");
    }
  });

  bot.on("message_reaction", async (ctx): Promise<void> => {
    const reaction = ctx.messageReaction;
    const from = reaction.user;
    const emoji = reaction.new_reaction
      .map((item) => ("emoji" in item ? item.emoji : undefined))
      .find((value) => value !== undefined);
    if (!from || !emoji) return;
    try {
      await logic.handleMessage(
        `[reaction] ${emoji}`,
        buildUser(from),
        createTransport(reaction.chat.id, reaction.message_id),
      );
    } catch (error) {
      console.error("Bot handler failed:", error instanceof Error ? error.message : "unknown error");
    }
  });

  bot.on("poll_answer", async (ctx): Promise<void> => {
    const answer = ctx.pollAnswer;
    const from = answer.user;
    if (!from) return;
    const user = buildUser(from);
    try {
      await logic.handleMessage("[poll]", user, createTransport(user.id));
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
