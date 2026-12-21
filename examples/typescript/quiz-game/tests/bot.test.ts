// Behavior tests generated from the project IR. They use a fake Telegram transport.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Logic } from "../quiz_game/logic.js";
import { Database } from "../quiz_game/database.js";
import type { SendOptions, Transport, User } from "../quiz_game/runtime.js";
import { parseResp, respEncode } from "../quiz_game/main.js";

process.env["BOTFORGE_DB_PATH"] = ":memory:";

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

test("database data store", () => {
  const db = new Database(":memory:");
  db.set("p1", "Mina", 12);
  db.set("p2", "Ali", 20);
  db.update("p1", "Mina", 30);
  assert.equal(db.get("p1"), "Mina");
  assert.equal(db.count(), 2);
  assert.deepEqual(db.sort("desc"), ["p1", "p2"]);
  assert.equal(db.rank("p1"), 1);
  assert.equal(db.rank("p2"), 2);
  db.delete("p2");
  assert.equal(db.count(), 1);
  db.clear();
  assert.equal(db.count(), 0);
});

test("economy is atomic and replay safe", () => {
  const db = new Database(":memory:");
  assert.equal(db.rewardOnce("u1", "mission", 10), true);
  assert.equal(db.rewardOnce("u1", "mission", 10), false);
  assert.equal(db.dailyReward("u1", 5), true);
  assert.equal(db.dailyReward("u1", 5), false);
  assert.equal(db.coins("u1"), 15);
  assert.equal(db.buy("u1", "apple", 10), true);
  assert.equal(db.buy("u1", "apple", 10), false);
  assert.equal(db.coins("u1"), 5);
  assert.equal(db.inventoryCount("u1", "apple"), 1);
  db.inventoryAdd("u1", "key", 2);
  assert.equal(db.inventoryCount("u1", "key"), 2);
  assert.equal(db.inventoryRemove("u1", "key", 1), true);
  assert.equal(db.inventoryRemove("u1", "key", 5), false);
  assert.equal(db.inventoryCount("u1", "key"), 1);
  db.addXp("u1", 150);
  assert.equal(db.level("u1"), 2);
  db.setLives("u1", 2);
  assert.equal(db.lives("u1"), 2);
  assert.equal(db.salesReport(), "orders=1, revenue=10, paid=1");
  assert.ok(db.lastReceipt("u1").includes("apple"));
  db.setPaymentStatus("u1", "pending");
  assert.equal(db.lastPaymentStatus("u1"), "pending");
});

test("event 1_evt_start", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/start", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Quick quiz: What is 2 + 2?"]);
});

test("event 2_evt_quiz", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/quiz", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Another quiz: 2 + 2 = ?"]);
});

test("event 3_evt_right", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("4", user, transport, { isButton: true });
  assert.deepEqual(transport.messages.map((message) => message.text), ["Correct! You earned 10 coins and 50 XP."]);
});

test("event 4_evt_wrong", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("5", user, transport, { isButton: true });
  assert.deepEqual(transport.messages.map((message) => message.text), ["Not quite. Try /quiz again!"]);
});

test("event 5_evt_daily", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/daily", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Daily 20 coins added (once per day)."]);
});

test("event 6_evt_hit", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/hit", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 7_evt_restore", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/restore", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), []);
});

test("event 8_evt_status", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/status", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 9_evt_rank", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/rank", user, transport);
  assert.ok(Array.isArray(transport.messages));
});
