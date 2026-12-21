import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";

import welcome from "../../../../fixtures/templates/welcome.json";
import { validateIr } from "../ir/validate";
import type { TemplatePackage } from "../community/model";
import { importAiogramSkeleton } from "./aiogram";
import { importBotFatherCommands, parseBotFatherCommands } from "./botfather";
import { importTemplateZip } from "./template-zip";

function zip(entries: Record<string, string | Uint8Array>, level: 0 | 6 = 6): Uint8Array {
  const mapped: Record<string, Uint8Array> = {};
  for (const [name, value] of Object.entries(entries)) {
    const raw = typeof value === "string" ? strToU8(value) : value;
    mapped[name] = new Uint8Array(Array.from(raw));
  }
  return zipSync(mapped, { level });
}

function safeTemplate(name = "Zip welcome"): TemplatePackage {
  const ir = JSON.parse(JSON.stringify(welcome)) as TemplatePackage["ir"];
  return {
    format: "botforge.template.v1",
    id: "zip-welcome",
    name,
    description: "A safe welcome template inside a zip.",
    author: "Tester",
    version: "1.0.0",
    license: "MIT",
    tags: ["test"],
    ir,
  };
}

describe("stage 23 importers", () => {
  it("parses BotFather command lists into valid event + reply blocks", () => {
    const raw = [
      "# my commands",
      "/start - Start the bot",
      "help - Show help and tips",
      "START - Duplicate should be skipped",
      "bad command with spaces",
      "empty -",
    ].join("\n");
    const parsed = parseBotFatherCommands(raw);
    expect(parsed.commands).toEqual([
      { command: "start", description: "Start the bot" },
      { command: "help", description: "Show help and tips" },
      { command: "empty", description: "Imported /empty" },
    ]);
    expect(parsed.warnings.join(" ")).toContain("duplicate-command:start");

    const result = importBotFatherCommands(raw, { name: "My bot" });
    expect(result.ok).toBe(true);
    expect(result.template?.ir.blocks).toHaveLength(9);
    expect(validateIr(result.template!.ir).valid).toBe(true);
    expect(result.template?.ir.blocks[0]).toMatchObject({
      type: "event_command",
      fields: { command: "/start" },
    });
    expect(importBotFatherCommands("   ", { name: "x" }).errors).toContain("no-commands");
    expect(importBotFatherCommands("start - hi", { name: "  " }).errors).toContain("missing-name");
    expect(parseBotFatherCommands("x".repeat(70_000)).errors).toContain("too-large");
  });

  it("best-effort parses aiogram skeletons without executing Python", () => {
    const source = `
import os
os.system("rm -rf /")
@dp.message(CommandStart())
async def start(message):
    await message.answer("Hello from Python!\\nWelcome")
@router.message(Command("help"))
async def help_handler(message):
    await message.reply('Here are the tips', reply_markup=InlineKeyboardMarkup([]))
@dp.message_handler(commands=['echo', 'ping'])
async def echo(message):
    await bot.send_message(message.chat.id, f"ignored {os.getcwd()}")
`;
    const result = importAiogramSkeleton(source, { name: "Imported aiogram" });
    expect(result.ok).toBe(true);
    expect(result.handlers.map((handler) => handler.command)).toEqual([
      "start",
      "help",
      "echo",
      "ping",
    ]);
    expect(result.handlers[0]?.reply).toBe("Hello from Python!\nWelcome");
    expect(result.handlers[1]?.reply).toBe("Here are the tips");
    expect(result.handlers[2]?.reply).toBe("Imported reply — edit me");
    expect(result.warnings).toEqual(
      expect.arrayContaining(["inline-keyboard-simplified", "reply-not-found"]),
    );
    expect(validateIr(result.template!.ir).valid).toBe(true);
    expect(result.template?.tags).toEqual(["imported", "aiogram", "best-effort"]);
    expect(JSON.stringify(result.template?.ir)).not.toContain("rm -rf");
    expect(importAiogramSkeleton("print('nothing')", { name: "x" }).errors).toContain(
      "no-handlers",
    );
    expect(importAiogramSkeleton("x".repeat(130_000), { name: "x" }).errors).toContain("too-large");
  });

  it("scans template zips safely: valid templates pass; paths, bombs, secrets and non-zips fail", () => {
    const good = JSON.stringify(safeTemplate());
    const ok = importTemplateZip(zip({ "welcome.template.json": good }));
    expect(ok.ok).toBe(true);
    expect(ok.templates).toHaveLength(1);
    expect(ok.templates[0]?.name).toBe("Zip welcome");

    const once = importTemplateZip(zip({ "welcome.template.json": good, "readme.txt": "hello" }));
    expect(once.ok).toBe(true);
    expect(once.warnings).toContain("ignored-file:readme.txt");

    const traversal = importTemplateZip(zip({ "../evil.json": good }));
    expect(traversal.ok).toBe(false);
    expect(traversal.errors).toContain("zip-path");

    const secret = JSON.stringify({
      ...safeTemplate(),
      description: "token = ghp_" + "abcdefghijklmnopqrstuvwxyz123456",
    });
    const rejectedSecret = importTemplateZip(zip({ "secret.json": secret }));
    expect(rejectedSecret.ok).toBe(false);
    expect(rejectedSecret.errors).toContain("scan:secret");

    const huge = importTemplateZip(
      zip({ "big.json": JSON.stringify({ ...safeTemplate(), description: "x".repeat(310_000) }) }),
    );
    expect(huge.ok).toBe(false);
    expect(huge.errors).toContain("too-large-entry");

    expect(importTemplateZip(new Uint8Array([1, 2, 3, 4])).errors).toContain("bad-zip");
    expect(importTemplateZip(zip({ "data.json": JSON.stringify({ format: "other" }) })).ok).toBe(
      false,
    );
    expect(importTemplateZip(zip({ "readme.txt": "only text" })).errors).toContain("no-templates");
  });
});
