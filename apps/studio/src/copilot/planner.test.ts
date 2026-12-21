import { describe, expect, it, vi } from "vitest";

import { validateIr } from "../ir/validate";
import { planBlocksFromText } from "./planner";
import { suggestBlocksWithAi } from "./provider";

describe("offline copilot planner (stage 16)", () => {
  it("turns an English command with buttons into valid blocks", () => {
    const result = planBlocksFromText(
      'When /start send "Welcome!" with buttons "About" and "Help"',
    );
    expect(result.ok).toBe(true);
    expect(result.blocks).toEqual(["event_command", "send_buttons", "text_literal"]);
    expect(validateIr(result.ir!).valid).toBe(true);
    expect(result.ir!.blocks[0]).toMatchObject({
      type: "event_command",
      fields: { command: "/start" },
    });
    expect(result.ir!.blocks[1]).toMatchObject({
      type: "send_buttons",
      fields: { button1: "About", button2: "Help" },
    });
    expect(result.ir!.blocks[2]).toMatchObject({
      type: "text_literal",
      fields: { value: "Welcome!" },
    });
    expect(result.summary?.en).toContain("About");
  });

  it("understands Persian join and command prompts", () => {
    const join = planBlocksFromText("وقتی کاربر عضو شد بگو «خوش آمدی»");
    expect(join.ok).toBe(true);
    expect(join.ir!.blocks[0]?.type).toBe("event_join");
    expect(join.ir!.blocks[2]).toMatchObject({ fields: { value: "خوش آمدی" } });
    expect(validateIr(join.ir!).valid).toBe(true);
    expect(join.summary?.fa).toContain("عضو");

    const quiz = planBlocksFromText(
      "وقتی دستور /quiz آمد بگو «وقت مسابقه!» با دکمه‌های «شروع» و «کمک»",
    );
    expect(quiz.ok).toBe(true);
    expect(quiz.ir!.blocks[0]).toMatchObject({
      type: "event_command",
      fields: { command: "/quiz" },
    });
    expect(quiz.ir!.blocks[1]).toMatchObject({
      type: "send_buttons",
      fields: { button1: "شروع", button2: "کمک" },
    });
    expect(validateIr(quiz.ir!).valid).toBe(true);
  });

  it("returns plain error codes for empty or unclear prompts", () => {
    expect(planBlocksFromText("   ")).toMatchObject({ ok: false, error: "empty-prompt" });
    expect(planBlocksFromText("what is the weather on mars?")).toMatchObject({
      ok: false,
      error: "unsupported",
    });
    expect(planBlocksFromText("x".repeat(601))).toMatchObject({ ok: false, error: "unsupported" });
    expect(planBlocksFromText("send a message")).toMatchObject({ ok: true });
  });

  it("validates online AI output before suggesting it", async () => {
    const validScan = await suggestBlocksWithAi("when /start send hi", "key", {
      fetchImpl: (async () => ({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  name: "Greeting",
                  blocks: [
                    {
                      id: "e",
                      type: "event_command",
                      fields: { command: "/start" },
                      next: "s",
                    },
                    { id: "s", type: "send_message", inputs: { text: "t" } },
                    { id: "t", type: "text_literal", fields: { value: "Hi" } },
                  ],
                }),
              },
            },
          ],
        }),
      })) as unknown as typeof fetch,
    });
    expect(validScan.ok).toBe(true);
    expect(validateIr(validScan.ir!).valid).toBe(true);

    const invalid = await suggestBlocksWithAi("when /start send hi", "key", {
      fetchImpl: (async () => ({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '{"name":"Bad","blocks":[{"id":"x","type":"nope"}]}' } }],
        }),
      })) as unknown as typeof fetch,
    });
    expect(invalid).toMatchObject({ ok: false, error: "invalid-ir" });

    const malformed = await suggestBlocksWithAi("hi", "key", {
      fetchImpl: (async () => ({
        ok: true,
        json: async () => ({ choices: [{ message: { content: "not json" } }] }),
      })) as unknown as typeof fetch,
    });
    expect(malformed).toMatchObject({ ok: false, error: "invalid-json" });

    const offline = await suggestBlocksWithAi("hi", "key", {
      fetchImpl: vi.fn(async () => {
        throw new Error("offline");
      }) as unknown as typeof fetch,
    });
    expect(offline).toMatchObject({ ok: false, error: "network" });
    expect(await suggestBlocksWithAi(" ", "key")).toMatchObject({ ok: false, error: "empty" });
  });
});
