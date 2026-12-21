// Behavior tests generated from the project IR. They use a fake Telegram transport.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Logic } from "../shop_store/logic.js";
import { Database } from "../shop_store/database.js";
import type { SendOptions, Transport, User } from "../shop_store/runtime.js";
import { parseResp, respEncode } from "../shop_store/main.js";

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

test("event 1_evt_daily", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/daily", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Daily 100 coins added (once per day)."]);
});

test("event 2_evt_mission", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/mission", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Mission reward: 20 coins (once)."]);
});

test("event 3_evt_shop", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/shop", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Choose an item:"]);
});

test("event 4_evt_apple", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("Apple (10)", user, transport, { isButton: true });
  assert.ok(Array.isArray(transport.messages));
});

test("event 5_evt_potion", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("Potion (25)", user, transport, { isButton: true });
  assert.ok(Array.isArray(transport.messages));
});

test("event 6_evt_use", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/use", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Used one Apple from your bag."]);
});

test("event 7_evt_bag", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/bag", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 8_evt_pay", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/pay", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Payment status updated to paid."]);
});

test("event 9_evt_status", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/status", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 10_evt_sales", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/sales", user, transport);
  assert.ok(Array.isArray(transport.messages));
});
