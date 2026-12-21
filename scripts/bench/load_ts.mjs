#!/usr/bin/env node
// Measures one compiled generated TypeScript bot under N synthetic /start updates.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [entryPath, countText] = process.argv.slice(2);
if (!entryPath || !countText) {
  console.error("usage: load_ts.mjs <compiled-bot.js> <updates>");
  process.exit(2);
}
const updates = Number(countText);
const compiled = await import(pathToFileURL(resolve(entryPath)).href);
class FakeTransport {
  constructor() {
    this.messages = 0;
  }
  async sendMessage() {
    this.messages += 1;
  }
  async sendMiniApp() {}
  async sendMedia() {}
  async sendKeyboard() {}
  async editMessage() {}
  async deleteMessage() {}
  async pinMessage() {}
  async sendToChannel() {}
  async warnUser() {}
  async muteUser() {}
  async banUser() {}
  async setRole() {}
}
const logic = new compiled.Logic();
const user = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
const transport = new FakeTransport();
for (let index = 0; index < 50; index += 1) {
  await logic.handleMessage("/start", user, transport);
}
transport.messages = 0;
const cpuStart = process.cpuUsage();
const started = process.hrtime.bigint();
for (let index = 0; index < updates; index += 1) {
  await logic.handleMessage("/start", user, transport);
}
const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
const cpu = process.cpuUsage(cpuStart);
const cpuMs = (cpu.user + cpu.system) / 1000;
console.log(
  JSON.stringify({
    backend: "typescript",
    updates,
    wallMs: Number(elapsedMs.toFixed(3)),
    cpuMs: Number(cpuMs.toFixed(3)),
    msPerUpdate: Number((elapsedMs / updates).toFixed(4)),
    peakRssKb: Math.round(process.memoryUsage().rss / 1024),
    messages: transport.messages,
  }),
);
