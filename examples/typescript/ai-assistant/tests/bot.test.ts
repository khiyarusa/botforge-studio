// Behavior tests generated from the project IR. They use a fake Telegram transport.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Logic } from "../ai_assistant/logic.js";
import type { SendOptions, Transport, User } from "../ai_assistant/runtime.js";
import { parseResp, respEncode } from "../ai_assistant/main.js";
process.env["BOTFORGE_OFFLINE"] = "1";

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

  async sendMiniApp(text: string, _url: string, button: string): Promise<void> {
    this.messages.push({
      text,
      buttons: [button],
      replyTo: undefined,
    });
  }

  async sendMedia(kind: string, url: string, caption: string): Promise<void> {
    this.messages.push({
      text: caption || `[${kind}] ${url}`,
      buttons: [],
      replyTo: undefined,
    });
  }

  async sendKeyboard(text: string, buttons: string[]): Promise<void> {
    this.messages.push({ text, buttons: [...buttons], replyTo: undefined });
  }

  async editMessage(messageId: string, text: string): Promise<void> {
    this.messages.push({ text, buttons: [], replyTo: messageId });
  }

  async deleteMessage(messageId: string): Promise<void> {
    this.messages.push({ text: `deleted ${messageId}`, buttons: [], replyTo: undefined });
  }

  async pinMessage(messageId: string): Promise<void> {
    this.messages.push({ text: `pinned ${messageId}`, buttons: [], replyTo: undefined });
  }

  async sendToChannel(chatId: string, text: string): Promise<void> {
    this.messages.push({ text: `[${chatId}] ${text}`, buttons: [], replyTo: undefined });
  }

  async warnUser(user: User, reason: string): Promise<void> {
    this.messages.push({ text: `warn ${user.name}: ${reason}`, buttons: [], replyTo: undefined });
  }

  async muteUser(user: User, minutes: number): Promise<void> {
    this.messages.push({ text: `mute ${user.name} ${minutes}`, buttons: [], replyTo: undefined });
  }

  async banUser(user: User, reason: string): Promise<void> {
    this.messages.push({ text: `ban ${user.name}: ${reason}`, buttons: [], replyTo: undefined });
  }

  async setRole(user: User, role: string): Promise<void> {
    this.messages.push({ text: `role ${user.name} ${role}`, buttons: [], replyTo: undefined });
  }
}

test("project logic starts", () => {
  const logic = new Logic();
  assert.ok(logic);
});
test("admin stats, backup and segments work locally", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 42, name: "Mina", username: "mina_test", isAdmin: true };
  await logic.handleMessage("hello", user, transport);
  logic.recordError("bad token 123456789:ABCDEFGHIJKLMNOPQRSTUV");
  const stats = JSON.parse(logic.adminStatsJson()) as Record<string, number>;
  assert.equal(stats["updates"], 1);
  assert.equal(stats["users"], 1);
  assert.equal(stats["errors"], 1);
  assert.equal(logic.adminRecipientTotal("users"), 1);
  assert.equal(logic.adminRecipientTotal("admins"), 1);
  assert.deepEqual(logic.adminRecipients("all", 0, 25), ["42"]);
  const backup = logic.adminBackupJson();
  assert.ok(backup.includes('"project"'));
  assert.ok(!backup.includes("ABCDEFGHIJKLMNOPQRSTUV"));
  assert.equal(logic.restoreBackupJson(backup), true);
  assert.equal(logic.restoreBackupJson("{ nope"), false);
  assert.equal(logic.restoreBackupJson(JSON.stringify({ variables: { restore_check: 3 }, tables: { restore_k: "ok" } })), true);
  assert.equal(logic.variables["restore_check"], 3);
  assert.equal(logic.tables["restore_k"], "ok");
});

test("redis queue RESP helpers round-trip", () => {
  assert.ok(respEncode(["SET", "key", "1"]).toString("utf8").startsWith("*3\r\n"));
  assert.equal(parseResp(Buffer.from("+OK\r\n"))?.value, "OK");
  assert.equal(parseResp(Buffer.from("$5\r\nhello\r\n"))?.value, "hello");
  assert.equal(parseResp(Buffer.from("$3\r\nab")), null);
});

test("external services fail safely offline", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/ask", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 1_evt_start", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/start", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["AI assistant ready. Try /ask, /summary, /translate or /classify."]);
});

test("event 2_evt_ask", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/ask", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 3_evt_summary", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/summary", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 4_evt_translate", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/translate", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 5_evt_classify", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/classify", user, transport);
  assert.ok(Array.isArray(transport.messages));
});
