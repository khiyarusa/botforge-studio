// Behavior tests generated from the project IR. They use a fake Telegram transport.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Logic } from "../welcome_bot/logic.js";
import type { SendOptions, Transport, User } from "../welcome_bot/runtime.js";

interface SentMessage {
  text: string;
  buttons: string[];
  replyTo: string | undefined;
}

class FakeTelegramTransport implements Transport {
  messages: SentMessage[] = [];

  async sendMessage(text: string, options?: SendOptions): Promise<void> {
    this.messages.push({
      text,
      buttons: (options?.buttons ?? []).map((button) => button.text),
      replyTo: options?.replyTo,
    });
  }
}

test("project logic starts", () => {
  const logic = new Logic();
  assert.ok(logic);
});

test("event 1_evt_1", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/start", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Hello!"]);
});
