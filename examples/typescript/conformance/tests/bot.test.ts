// Behavior tests generated from the project IR. They use a fake Telegram transport.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Logic } from "../bot.js";
import type { SendOptions, Transport, User } from "../bot.js";
import { parseResp, respEncode } from "../bot.js";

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

test("event 1_c001_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c001", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 001"]);
});

test("event 2_c002_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c002", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 3_c003_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c003", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 4_c004_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c004", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 004"]);
});

test("event 5_c005_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c005", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 6_c006_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c006", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 7_c007_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c007", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 8_c008_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c008", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 9_c009_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c009", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 009"]);
});

test("event 10_c010_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c010", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 11_c011_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c011", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 12_c012_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c012", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 012"]);
});

test("event 13_c013_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c013", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 14_c014_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c014", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 15_c015_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c015", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 16_c016_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c016", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 17_c017_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c017", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 017"]);
});

test("event 18_c018_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c018", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 19_c019_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c019", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 20_c020_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c020", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 020"]);
});

test("event 21_c021_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c021", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 22_c022_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c022", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 23_c023_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c023", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 24_c024_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c024", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 25_c025_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c025", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 025"]);
});

test("event 26_c026_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c026", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 27_c027_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c027", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 28_c028_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c028", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 028"]);
});

test("event 29_c029_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c029", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 30_c030_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c030", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 31_c031_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c031", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 32_c032_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c032", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 33_c033_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c033", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 033"]);
});

test("event 34_c034_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c034", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 35_c035_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c035", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 36_c036_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c036", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 036"]);
});

test("event 37_c037_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c037", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 38_c038_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c038", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 39_c039_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c039", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 40_c040_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c040", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 41_c041_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c041", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 041"]);
});

test("event 42_c042_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c042", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 43_c043_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c043", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 44_c044_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c044", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 044"]);
});

test("event 45_c045_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c045", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 46_c046_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c046", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 47_c047_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c047", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 48_c048_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c048", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 49_c049_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c049", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 049"]);
});

test("event 50_c050_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c050", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 51_c051_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c051", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 52_c052_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c052", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 052"]);
});

test("event 53_c053_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c053", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 54_c054_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c054", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 55_c055_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c055", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 56_c056_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c056", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 57_c057_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c057", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 057"]);
});

test("event 58_c058_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c058", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 59_c059_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c059", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 60_c060_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c060", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 060"]);
});

test("event 61_c061_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c061", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 62_c062_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c062", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 63_c063_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c063", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 64_c064_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c064", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 65_c065_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c065", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 065"]);
});

test("event 66_c066_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c066", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 67_c067_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c067", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 68_c068_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c068", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 068"]);
});

test("event 69_c069_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c069", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 70_c070_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c070", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 71_c071_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c071", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 72_c072_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c072", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 73_c073_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c073", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 073"]);
});

test("event 74_c074_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c074", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 75_c075_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c075", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 76_c076_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c076", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 076"]);
});

test("event 77_c077_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c077", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 78_c078_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c078", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 79_c079_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c079", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 80_c080_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c080", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 81_c081_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c081", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 081"]);
});

test("event 82_c082_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c082", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 83_c083_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c083", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 84_c084_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c084", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 084"]);
});

test("event 85_c085_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c085", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 86_c086_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c086", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 87_c087_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c087", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 88_c088_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c088", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 89_c089_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c089", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 089"]);
});

test("event 90_c090_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c090", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 91_c091_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c091", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 92_c092_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c092", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 092"]);
});

test("event 93_c093_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c093", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 94_c094_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c094", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 95_c095_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c095", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 96_c096_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c096", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 97_c097_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c097", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 097"]);
});

test("event 98_c098_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c098", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 99_c099_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c099", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 100_c100_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c100", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 100"]);
});

test("event 101_c101_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c101", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 102_c102_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c102", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 103_c103_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c103", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 104_c104_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c104", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 105_c105_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c105", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 105"]);
});

test("event 106_c106_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c106", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 107_c107_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c107", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 108_c108_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c108", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 108"]);
});

test("event 109_c109_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c109", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 110_c110_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c110", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 111_c111_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c111", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 112_c112_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c112", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 113_c113_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c113", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 113"]);
});

test("event 114_c114_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c114", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 115_c115_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c115", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 116_c116_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c116", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 116"]);
});

test("event 117_c117_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c117", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 118_c118_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c118", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 119_c119_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c119", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 120_c120_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c120", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 121_c121_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c121", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 121"]);
});

test("event 122_c122_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c122", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 123_c123_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c123", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 124_c124_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c124", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 124"]);
});

test("event 125_c125_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c125", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 126_c126_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c126", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 127_c127_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c127", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 128_c128_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c128", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 129_c129_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c129", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 129"]);
});

test("event 130_c130_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c130", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 131_c131_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c131", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 132_c132_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c132", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 132"]);
});

test("event 133_c133_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c133", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 134_c134_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c134", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 135_c135_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c135", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 136_c136_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c136", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 137_c137_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c137", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 137"]);
});

test("event 138_c138_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c138", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 139_c139_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c139", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 140_c140_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c140", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 140"]);
});

test("event 141_c141_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c141", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 142_c142_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c142", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 143_c143_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c143", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 144_c144_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c144", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 145_c145_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c145", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 145"]);
});

test("event 146_c146_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c146", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 147_c147_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c147", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 148_c148_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c148", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 148"]);
});

test("event 149_c149_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c149", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 150_c150_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c150", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 151_c151_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c151", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 152_c152_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c152", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 153_c153_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c153", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 153"]);
});

test("event 154_c154_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c154", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 155_c155_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c155", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 156_c156_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c156", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 156"]);
});

test("event 157_c157_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c157", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 158_c158_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c158", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 159_c159_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c159", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 160_c160_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c160", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 161_c161_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c161", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 161"]);
});

test("event 162_c162_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c162", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 163_c163_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c163", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 164_c164_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c164", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 164"]);
});

test("event 165_c165_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c165", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 166_c166_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c166", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 167_c167_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c167", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 168_c168_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c168", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 169_c169_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c169", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 169"]);
});

test("event 170_c170_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c170", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 171_c171_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c171", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 172_c172_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c172", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 172"]);
});

test("event 173_c173_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c173", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 174_c174_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c174", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 175_c175_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c175", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 176_c176_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c176", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 177_c177_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c177", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 177"]);
});

test("event 178_c178_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c178", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 179_c179_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c179", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 180_c180_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c180", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 180"]);
});

test("event 181_c181_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c181", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 182_c182_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c182", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 183_c183_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c183", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 184_c184_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c184", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 185_c185_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c185", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 185"]);
});

test("event 186_c186_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c186", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 187_c187_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c187", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 188_c188_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c188", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 188"]);
});

test("event 189_c189_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c189", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 190_c190_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c190", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 191_c191_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c191", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 192_c192_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c192", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 193_c193_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c193", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 193"]);
});

test("event 194_c194_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c194", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 195_c195_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c195", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 196_c196_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c196", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 196"]);
});

test("event 197_c197_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c197", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 198_c198_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c198", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 199_c199_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c199", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 200_c200_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c200", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 201_c201_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c201", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 201"]);
});

test("event 202_c202_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c202", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 203_c203_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c203", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 204_c204_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c204", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 204"]);
});

test("event 205_c205_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c205", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 206_c206_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c206", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 207_c207_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c207", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 208_c208_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c208", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 209_c209_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c209", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 209"]);
});

test("event 210_c210_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c210", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 211_c211_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c211", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 212_c212_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c212", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 212"]);
});

test("event 213_c213_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c213", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 214_c214_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c214", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 215_c215_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c215", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 216_c216_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c216", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 217_c217_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c217", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 217"]);
});

test("event 218_c218_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c218", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 219_c219_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c219", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 220_c220_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c220", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 220"]);
});

test("event 221_c221_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c221", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 222_c222_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c222", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 223_c223_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c223", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 224_c224_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c224", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 225_c225_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c225", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 225"]);
});

test("event 226_c226_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c226", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 227_c227_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c227", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 228_c228_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c228", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 228"]);
});

test("event 229_c229_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c229", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 230_c230_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c230", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 231_c231_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c231", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 232_c232_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c232", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 233_c233_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c233", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Reply 233"]);
});

test("event 234_c234_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c234", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 235_c235_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c235", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 236_c236_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c236", user, transport);
  assert.deepEqual(transport.messages.map((message) => message.text), ["Table 236"]);
});

test("event 237_c237_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c237", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 238_c238_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c238", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 239_c239_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c239", user, transport);
  assert.ok(Array.isArray(transport.messages));
});

test("event 240_c240_evt", async () => {
  const logic = new Logic();
  const transport = new FakeTelegramTransport();
  const user: User = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
  await logic.handleMessage("/c240", user, transport);
  assert.ok(Array.isArray(transport.messages));
});
