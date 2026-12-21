import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage as HttpRequest, type ServerResponse } from "node:http";
import { createConnection } from "node:net";
import { pathToFileURL } from "node:url";
import { Bot, InlineKeyboard, webhookCallback } from "grammy";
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

const ADMIN_PANEL_HTML = "<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n    <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'\" />\n    <title>BotForge Admin</title>\n    <style>\n      :root { color-scheme: light dark; }\n      * { box-sizing: border-box; }\n      body { margin: 0; padding: 1.25rem; font-family: \"Segoe UI\", system-ui, sans-serif; background: #faf5f0; color: #2b2140; }\n      main { max-width: 48rem; margin: 0 auto; display: grid; gap: 1rem; }\n      section { padding: 1rem; border: 1px solid #e6d9d0; border-radius: 1rem; background: #fff; display: grid; gap: 0.65rem; }\n      h1, h2 { margin: 0; }\n      label { display: grid; gap: 0.25rem; font-weight: 650; font-size: 0.9rem; }\n      input, select, textarea, button { font: inherit; border-radius: 0.65rem; border: 1px solid #d9cbc2; padding: 0.5rem 0.65rem; }\n      button { cursor: pointer; font-weight: 700; background: #5b3fd6; color: #fff; border-color: #5b3fd6; }\n      button.secondary { background: #fff; color: #2b2140; border-color: #d9cbc2; }\n      .row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: end; }\n      .row > label { flex: 1; min-width: 9rem; }\n      pre { margin: 0; padding: 0.75rem; overflow: auto; border-radius: 0.65rem; background: #f4eee8; font-size: 0.82rem; }\n      .analytics-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: 0.5rem; }\n      .metric { padding: 0.65rem; border-radius: 0.65rem; background: #f4eee8; }\n      .metric strong { display: block; font-size: 1.25rem; }\n      .bar { height: 0.55rem; border-radius: 999px; background: #5b3fd6; margin-top: 0.25rem; }\n      p { margin: 0; color: #5e5275; font-size: 0.88rem; }\n      .status { font-weight: 650; min-height: 1.3rem; }\n    </style>\n  </head>\n  <body>\n    <main>\n      <h1>BotForge Admin</h1>\n      <p>Read-only stats, segmented broadcasts and backups. The admin token from <code>BOTFORGE_ADMIN_TOKEN</code> stays only in this page's memory and is sent as a Bearer header.</p>\n      <section>\n        <label>Admin token <input id=\"token\" type=\"password\" autocomplete=\"off\" placeholder=\"BOTFORGE_ADMIN_TOKEN\" /></label>\n        <div class=\"row\">\n          <button id=\"refresh\" type=\"button\">Refresh stats</button>\n          <button id=\"backup\" type=\"button\" class=\"secondary\">Download backup JSON</button>\n          <label>Restore backup JSON <input id=\"restoreFile\" type=\"file\" accept=\"application/json\" /></label>\n          <button id=\"restore\" type=\"button\" class=\"secondary\">Restore bot data</button>\n        </div>\n        <p id=\"status\" class=\"status\" role=\"status\"></p>\n        <pre id=\"stats\">{}</pre>\n      </section>\n      <section>\n        <h2>Analytics</h2>\n        <p>Privacy-friendly DAU uses one-way hashed user ids; no message content is stored. Events and funnel steps are aggregated in local tables.</p>\n        <div id=\"analytics\" class=\"analytics-grid\"><p>Refresh stats to load analytics.</p></div>\n      </section>\n      <section>\n        <h2>Segmented broadcast</h2>\n        <p>Segment examples: <code>all</code>, <code>users</code>, <code>admins</code>, <code>subscribers</code>, <code>tag:vip</code>. Messages are paced by the bot transport and sent in resumable slices.</p>\n        <div class=\"row\">\n          <label>Segment <input id=\"segment\" value=\"all\" /></label>\n          <label>Offset <input id=\"offset\" type=\"number\" min=\"0\" value=\"0\" /></label>\n          <label>Limit <input id=\"limit\" type=\"number\" min=\"1\" max=\"100\" value=\"25\" /></label>\n        </div>\n        <label>Message <textarea id=\"message\" rows=\"3\" maxlength=\"4096\" placeholder=\"Short announcement...\"></textarea></label>\n        <div class=\"row\">\n          <button id=\"broadcast\" type=\"button\">Send broadcast slice</button>\n        </div>\n      </section>\n    </main>\n    <script>\n      (() => {\n        const tokenInput = document.getElementById(\"token\");\n        const statusEl = document.getElementById(\"status\");\n        const statsEl = document.getElementById(\"stats\");\n        const messageEl = document.getElementById(\"message\");\n        const segmentEl = document.getElementById(\"segment\");\n        const offsetEl = document.getElementById(\"offset\");\n        const limitEl = document.getElementById(\"limit\");\n        const analyticsEl = document.getElementById(\"analytics\");\n        const restoreFileEl = document.getElementById(\"restoreFile\");\n        const headers = (json) => {\n          const headers = { Authorization: \"Bearer \" + tokenInput.value.trim() };\n          if (json) headers[\"Content-Type\"] = \"application/json\";\n          return headers;\n        };\n        const show = (text) => { statusEl.textContent = text; };\n        function metric(label, value, detail) {\n          const box = document.createElement(\"div\");\n          box.className = \"metric\";\n          const caption = document.createElement(\"span\");\n          caption.textContent = label;\n          const strong = document.createElement(\"strong\");\n          strong.textContent = String(value);\n          box.appendChild(caption);\n          box.appendChild(strong);\n          if (detail) {\n            const small = document.createElement(\"small\");\n            small.textContent = detail;\n            box.appendChild(small);\n          }\n          return box;\n        }\n        function renderAnalytics(analytics) {\n          analyticsEl.textContent = \"\";\n          if (!analytics) {\n            const empty = document.createElement(\"p\");\n            empty.textContent = \"No analytics data yet.\";\n            analyticsEl.appendChild(empty);\n            return;\n          }\n          analyticsEl.appendChild(metric(\"DAU today\", analytics.dau ?? 0, \"hashed active users\"));\n          analyticsEl.appendChild(metric(\"Error rate\", (analytics.errorRate ?? 0) + \"%\", \"errors / updates\"));\n          const events = analytics.events || {};\n          for (const [name, count] of Object.entries(events).sort((a, b) => b[1] - a[1]).slice(0, 8)) {\n            analyticsEl.appendChild(metric(\"Event: \" + name, count));\n          }\n          const funnel = Array.isArray(analytics.funnel) ? analytics.funnel : [];\n          for (const item of funnel) {\n            analyticsEl.appendChild(metric(item.order + \". \" + item.step, item.count, \"funnel step\"));\n          }\n        }\n        async function refresh() {\n          try {\n            const response = await fetch(\"/admin/api/stats\", { headers: headers(false) });\n            const payload = await response.json();\n            if (!response.ok) { show(\"Request failed: \" + (payload.error || response.status)); return; }\n            statsEl.textContent = JSON.stringify(payload, null, 2);\n            renderAnalytics(payload.analytics);\n            show(\"Stats updated.\");\n          } catch (error) { show(\"Could not reach the bot admin API.\"); }\n        }\n        async function backup() {\n          try {\n            const response = await fetch(\"/admin/api/backup\", { headers: headers(false) });\n            if (!response.ok) { show(\"Backup failed: \" + response.status); return; }\n            const blob = await response.blob();\n            const url = URL.createObjectURL(blob);\n            const link = document.createElement(\"a\");\n            link.href = url;\n            link.download = \"botforge-backup.json\";\n            link.click();\n            URL.revokeObjectURL(url);\n            show(\"Backup downloaded.\");\n          } catch (error) { show(\"Could not download backup.\"); }\n        }\n        async function restore() {\n          const file = restoreFileEl.files && restoreFileEl.files[0];\n          if (!file) { show(\"Choose a backup JSON file first.\"); return; }\n          try {\n            const raw = await file.text();\n            const response = await fetch(\"/admin/api/restore\", {\n              method: \"POST\",\n              headers: headers(true),\n              body: raw,\n            });\n            const payload = await response.json();\n            if (!response.ok) { show(\"Restore failed: \" + (payload.error || response.status)); return; }\n            show(\"Bot data restored.\");\n            await refresh();\n          } catch (error) { show(\"Could not restore the backup.\"); }\n        }\n        async function broadcast() {\n          const text = messageEl.value.trim();\n          if (!text) { show(\"Write a message first.\"); return; }\n          try {\n            const response = await fetch(\"/admin/api/broadcast\", {\n              method: \"POST\",\n              headers: headers(true),\n              body: JSON.stringify({\n                text,\n                segment: segmentEl.value.trim() || \"all\",\n                offset: Math.max(0, Number(offsetEl.value) || 0),\n                limit: Math.max(1, Math.min(100, Number(limitEl.value) || 25)),\n              }),\n            });\n            const payload = await response.json();\n            if (!response.ok) { show(\"Broadcast failed: \" + (payload.error || response.status)); return; }\n            show(\"Sent \" + payload.sent + \" of \" + payload.total + \" (failed: \" + payload.failed + \").\");\n            if (typeof payload.nextOffset === \"number\") offsetEl.value = String(payload.nextOffset);\n          } catch (error) { show(\"Could not send broadcast.\"); }\n        }\n        document.getElementById(\"refresh\").addEventListener(\"click\", refresh);\n        document.getElementById(\"backup\").addEventListener(\"click\", backup);\n        document.getElementById(\"restore\").addEventListener(\"click\", restore);\n        document.getElementById(\"broadcast\").addEventListener(\"click\", broadcast);\n      })();\n    </script>\n  </body>\n</html>\n";
let activeOpsHandler: ((request: HttpRequest, response: ServerResponse) => Promise<boolean>) | null = null;

function logStructured(level: "info" | "warn" | "error", event: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
  });
  response.end(body);
}

function adminTokenValid(): string {
  const token = (process.env["BOTFORGE_ADMIN_TOKEN"] ?? "").trim();
  if (token.length === 0 || token === "replace-me-with-a-long-random-token") return "";
  return token;
}

function adminAuthorized(request: HttpRequest): boolean {
  const expected = adminTokenValid();
  return expected.length > 0 && request.headers.authorization === `Bearer ${expected}`;
}

async function readJsonBody(request: HttpRequest): Promise<Record<string, unknown> | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 8192) {
        resolve(null);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        resolve(parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null);
      } catch {
        resolve(null);
      }
    });
    request.on("error", () => resolve(null));
  });
}

async function readRawBody(request: HttpRequest, maxBytes = 2_000_000): Promise<string | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        resolve(null);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", () => resolve(null));
  });
}

async function handleOpsRequest(
  request: HttpRequest,
  response: ServerResponse,
  logic: Logic,
  transportFor: (chatId: string) => Transport,
  startedAt: number,
): Promise<boolean> {
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;
  const method = request.method ?? "GET";
  if (method === "GET" && path === "/health") {
    sendJson(response, 200, {
      ok: true,
      service: "botforge-bot",
      uptimeSeconds: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
    });
    return true;
  }
  if (method === "GET" && path === "/admin") {
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "content-length": Buffer.byteLength(ADMIN_PANEL_HTML),
    });
    response.end(ADMIN_PANEL_HTML);
    return true;
  }
  const opsPaths = new Set(["/metrics", "/admin/api/stats", "/admin/api/backup", "/admin/api/broadcast", "/admin/api/restore"]);
  if (!opsPaths.has(path)) return false;
  if (!adminAuthorized(request)) {
    sendJson(response, 403, { ok: false, error: "forbidden" });
    return true;
  }
  const uptimeSeconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
  if (method === "GET" && path === "/metrics") {
    const stats = JSON.parse(logic.adminStatsJson()) as Record<string, number>;
    const lines = [
      "# HELP botforge_updates_total Handled updates",
      "# TYPE botforge_updates_total counter",
      `botforge_updates_total ${Number(stats["updates"] ?? 0)}`,
      `botforge_errors_total ${Number(stats["errors"] ?? 0)}`,
      `botforge_known_users ${Number(stats["users"] ?? 0)}`,
      `botforge_subscribers ${Number(stats["subscribers"] ?? 0)}`,
      `botforge_orders_total ${Number(stats["orders"] ?? 0)}`,
      `botforge_uptime_seconds ${uptimeSeconds}`,
      "",
    ];
    const body = lines.join("\n");
    response.writeHead(200, {
      "content-type": "text/plain; version=0.0.4; charset=utf-8",
      "content-length": Buffer.byteLength(body),
    });
    response.end(body);
    return true;
  }
  if (method === "GET" && path === "/admin/api/stats") {
    const stats = JSON.parse(logic.adminStatsJson()) as Record<string, unknown>;
    sendJson(response, 200, { ok: true, uptimeSeconds, ...stats });
    return true;
  }
  if ((method === "GET" || method === "POST") && path === "/admin/api/backup") {
    const body = logic.adminBackupJson();
    response.writeHead(200, {
      "content-type": "application/json; charset=utf-8",
      "content-length": Buffer.byteLength(body),
    });
    response.end(body);
    return true;
  }
  if (method === "POST" && path === "/admin/api/restore") {
    const raw = await readRawBody(request);
    if (raw === null || !logic.restoreBackupJson(raw)) {
      sendJson(response, 400, { ok: false, error: "invalid-backup" });
      return true;
    }
    sendJson(response, 200, { ok: true });
    return true;
  }
  if (method === "POST" && path === "/admin/api/broadcast") {
    const payload = await readJsonBody(request);
    if (!payload) {
      sendJson(response, 400, { ok: false, error: "invalid-json" });
      return true;
    }
    const text = typeof payload["text"] === "string" ? payload["text"].trim() : "";
    if (text.length === 0 || text.length > 4096) {
      sendJson(response, 400, { ok: false, error: "invalid-text" });
      return true;
    }
    const segment =
      typeof payload["segment"] === "string"
        ? payload["segment"].trim().toLowerCase() || "all"
        : "all";
    const offset = Math.max(0, Math.trunc(Number(payload["offset"]) || 0));
    const limit = Math.min(100, Math.max(1, Math.trunc(Number(payload["limit"]) || 25)));
    const total = logic.adminRecipientTotal(segment);
    const recipients = logic.adminRecipients(segment, offset, limit);
    let sent = 0;
    let failed = 0;
    for (const chatId of recipients) {
      try {
        await transportFor(chatId).sendMessage(text);
        sent += 1;
      } catch {
        failed += 1;
      }
    }
    logStructured("info", "admin.broadcast", { segment, total, sent, failed });
    sendJson(response, 200, {
      ok: true,
      segment,
      total,
      sent,
      failed,
      nextOffset: offset + recipients.length < total ? offset + recipients.length : null,
    });
    return true;
  }
  return true;
}

interface QueuedEvent {
  key: string;
  text: string;
  userId: number;
  userName: string;
  username: string;
  isAdmin: boolean;
  isButton: boolean;
  miniAppData?: string;
  chatId: number | string;
  messageId?: number;
}

interface RedisTarget {
  host: string;
  port: number;
  password: string;
  db: number;
}

type RedisReply = string | number | null | RedisReply[];

const UPDATE_QUEUE = "botforge:bot-2d_sprite_game:updates";
const SEEN_UPDATES = new Map<string, number>();
const SEEN_UPDATE_LIMIT = 4096;
const SEEN_UPDATE_TTL_MS = 86_400_000;

export function resolveTransport(configured: string, envValue?: string): "polling" | "webhook" {
  const raw = envValue !== undefined ? envValue : (process.env["BOTFORGE_TRANSPORT"] ?? "");
  const override = raw.trim().toLowerCase();
  if (override === "polling" || override === "webhook") return override;
  return configured === "webhook" ? "webhook" : "polling";
}

export function isDuplicateUpdate(key: string): boolean {
  if (!key) return false;
  const now = Date.now();
  const seenAt = SEEN_UPDATES.get(key);
  if (seenAt !== undefined && now - seenAt < SEEN_UPDATE_TTL_MS) return true;
  SEEN_UPDATES.set(key, now);
  if (SEEN_UPDATES.size > SEEN_UPDATE_LIMIT) {
    const stale = [...SEEN_UPDATES.entries()]
      .sort((a, b) => a[1] - b[1])
      .slice(0, SEEN_UPDATES.size - SEEN_UPDATE_LIMIT);
    for (const [staleKey] of stale) SEEN_UPDATES.delete(staleKey);
  }
  return false;
}

function redisTarget(): RedisTarget | null {
  const raw = (process.env["BOTFORGE_REDIS_URL"] ?? "").trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "redis:") return null;
    return {
      host: parsed.hostname || "127.0.0.1",
      port: Number(parsed.port || "6379") || 6379,
      password: decodeURIComponent(parsed.password || ""),
      db: Number((parsed.pathname || "/0").replace(/^\/+/, "")) || 0,
    };
  } catch {
    return null;
  }
}

export function respEncode(parts: string[]): Buffer {
  let out = `*${parts.length}\r\n`;
  for (const part of parts) {
    const data = Buffer.from(part, "utf8");
    out += `$${data.length}\r\n`;
    out += `${part}\r\n`;
  }
  return Buffer.from(out, "utf8");
}

function readRespLine(buffer: Buffer, offset: number): { line: string; next: number } | null {
  const end = buffer.indexOf("\r\n", offset);
  if (end < 0) return null;
  return { line: buffer.toString("utf8", offset, end), next: end + 2 };
}

export function parseResp(buffer: Buffer, offset = 0): { value: RedisReply; next: number } | null {
  if (offset >= buffer.length) return null;
  const kind = String.fromCharCode(buffer[offset]!);
  const lineInfo = readRespLine(buffer, offset + 1);
  if (!lineInfo) return null;
  const { line, next } = lineInfo;
  if (kind === "+") return { value: line, next };
  if (kind === ":") return { value: Number(line), next };
  if (kind === "-") throw new Error("redis-error");
  if (kind === "$") {
    const length = Number(line);
    if (length < 0) return { value: null, next };
    if (next + length + 2 > buffer.length) return null;
    return { value: buffer.toString("utf8", next, next + length), next: next + length + 2 };
  }
  if (kind === "*") {
    const count = Number(line);
    if (count < 0) return { value: null, next };
    let cursor = next;
    const items: RedisReply[] = [];
    for (let index = 0; index < count; index += 1) {
      const item = parseResp(buffer, cursor);
      if (!item) return null;
      items.push(item.value);
      cursor = item.next;
    }
    return { value: items, next: cursor };
  }
  throw new Error("redis-protocol");
}

type RedisResult = { ok: true; reply: RedisReply } | { ok: false; disabled: boolean; error?: string };

async function redisCommand(parts: string[]): Promise<RedisResult> {
  const target = redisTarget();
  if (!target) return { ok: false, disabled: true };
  const commands: string[][] = [];
  if (target.password) commands.push(["AUTH", target.password]);
  if (target.db > 0) commands.push(["SELECT", String(target.db)]);
  commands.push(parts);
  const payload = Buffer.from(commands.map((command) => respEncode(command).toString("utf8")).join(""), "utf8");
  return await new Promise<RedisResult>((resolve) => {
    const socket = createConnection({ host: target.host, port: target.port });
    let buffer = Buffer.alloc(0);
    let done = false;
    const finish = (result: RedisResult) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(result);
    };
    const timer = setTimeout(() => finish({ ok: false, disabled: false, error: "timeout" }), 2000);
    socket.on("connect", () => socket.write(payload));
    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      try {
        let offset = 0;
        let last: RedisReply = null;
        for (let index = 0; index < commands.length; index += 1) {
          const parsed = parseResp(buffer, offset);
          if (!parsed) return;
          last = parsed.value;
          offset = parsed.next;
        }
        finish({ ok: true, reply: last });
      } catch {
        finish({ ok: false, disabled: false, error: "protocol" });
      }
    });
    socket.on("error", () => finish({ ok: false, disabled: false, error: "network" }));
  });
}

async function queueEnqueue(event: QueuedEvent): Promise<boolean> {
  const seenKey = `${UPDATE_QUEUE}:seen:${event.key}`;
  const claim = await redisCommand(["SET", seenKey, "1", "NX", "EX", "86400"]);
  if (!claim.ok) return false;
  const isNew = typeof claim.reply === "string" && claim.reply.toUpperCase() === "OK";
  if (!isNew) return true;
  const maxDepthRaw = Number((process.env["BOTFORGE_QUEUE_MAX"] ?? "10000").trim());
  const maxDepth = Number.isFinite(maxDepthRaw) && maxDepthRaw >= 1 ? Math.trunc(maxDepthRaw) : 10000;
  const depthResult = await redisCommand(["LLEN", UPDATE_QUEUE]);
  const depth = depthResult.ok && typeof depthResult.reply === "number" ? depthResult.reply : 0;
  if (!depthResult.ok || depth >= maxDepth) {
    await redisCommand(["DEL", seenKey]);
    if (depthResult.ok && depth >= maxDepth) {
      logStructured("warn", "queue.backpressure", { depth, maxDepth });
    }
    return false;
  }
  const push = await redisCommand(["RPUSH", UPDATE_QUEUE, JSON.stringify(event)]);
  if (!push.ok) {
    await redisCommand(["DEL", seenKey]);
    return false;
  }
  return true;
}

async function queuePop(): Promise<string | null> {
  const result = await redisCommand(["LPOP", UPDATE_QUEUE]);
  if (!result.ok) return null;
  return typeof result.reply === "string" ? result.reply : null;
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

  const opsStartedAt = Date.now();
  activeOpsHandler = (request, response) =>
    handleOpsRequest(request, response, logic, (chatId) => createTransport(chatId), opsStartedAt);
  void activeOpsHandler;
    {
    const opsPort = Number((process.env["BOTFORGE_ADMIN_PORT"] ?? process.env["PORT"] ?? "").trim());
    if (Number.isFinite(opsPort) && opsPort > 0) {
      const opsHost = (process.env["BOTFORGE_ADMIN_HOST"] ?? "127.0.0.1").trim() || "127.0.0.1";
      const opsServer = createServer((request, response) => {
        void handleOpsRequest(request, response, logic, (chatId) => createTransport(chatId), opsStartedAt)
          .then((handled) => {
            if (!handled) sendJson(response, 404, { ok: false, error: "not-found" });
          })
          .catch((error: unknown) => {
            logic.recordError(error instanceof Error ? error.message : "unknown");
            logStructured("error", "admin.request_failed");
            sendJson(response, 500, { ok: false, error: "internal" });
          });
      });
      opsServer.listen(opsPort, opsHost, () => logStructured("info", "admin.listening", { host: opsHost, port: opsPort }));
    }
  }


  const processQueuedEvent = async (event: QueuedEvent): Promise<void> => {
    const user: User = {
      id: event.userId,
      name: event.userName,
      username: event.username,
      isAdmin: event.isAdmin,
    };
    try {
      await logic.handleMessage(
        event.text,
        user,
        createTransport(event.chatId, event.messageId),
        {
          isButton: event.isButton,
          ...(event.miniAppData !== undefined ? { miniAppData: event.miniAppData } : {}),
        },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      logic.recordError(message);
      logStructured("error", "handler.failed", { event: event.isButton ? "callback" : "message" });
    }
  };

  const dispatchQueuedEvent = async (event: QueuedEvent): Promise<void> => {
    if (redisTarget()) {
      try {
        if (await queueEnqueue(event)) return;
      } catch {
        logStructured("warn", "queue.enqueue_failed");
      }
    }
    await processQueuedEvent(event);
  };

  if (redisTarget()) {
    const workers = Math.min(32, Math.max(1, Math.trunc(Number(process.env["BOTFORGE_WORKERS"]) || 1)));
    for (let index = 0; index < workers; index += 1) {
      void (async () => {
        while (true) {
          try {
            const raw = await queuePop();
            if (!raw) {
              await sleep(150);
              continue;
            }
            const event = JSON.parse(raw) as QueuedEvent;
            await processQueuedEvent(event);
          } catch (error) {
            logStructured("warn", "queue.worker_failed", {
              error: error instanceof Error ? error.message : "unknown",
            });
            await sleep(500);
          }
        }
      })();
    }
    logStructured("info", "queue.worker_started", { backend: "redis", workers });
  }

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
    if (isDuplicateUpdate(`message:${message.chat.id}:${message.message_id}`)) {
      logStructured("info", "update.duplicate", { kind: "message" });
      return;
    }
    const user = buildUser(sender);
    await dispatchQueuedEvent({
      key: `message:${message.chat.id}:${message.message_id}`,
      text: trigger,
      userId: user.id,
      userName: user.name,
      username: user.username,
      isAdmin: user.isAdmin,
      isButton: false,
      ...(miniAppData !== undefined ? { miniAppData } : {}),
      chatId: message.chat.id,
      messageId: message.message_id,
    });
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
    if (isDuplicateUpdate(`callback:${query.id}`)) {
      logStructured("info", "update.duplicate", { kind: "callback" });
      return;
    }
    const user = buildUser(from);
    await dispatchQueuedEvent({
      key: `callback:${query.id}`,
      text: data,
      userId: user.id,
      userName: user.name,
      username: user.username,
      isAdmin: user.isAdmin,
      isButton: true,
      chatId,
      ...(messageId !== undefined ? { messageId } : {}),
    });
  });

  bot.on("message_reaction", async (ctx): Promise<void> => {
    const reaction = ctx.messageReaction;
    const from = reaction.user;
    const emoji = reaction.new_reaction
      .map((item) => ("emoji" in item ? item.emoji : undefined))
      .find((value) => value !== undefined);
    if (!from || !emoji) return;
    if (isDuplicateUpdate(`reaction:${reaction.chat.id}:${reaction.message_id}:${emoji}`)) {
      logStructured("info", "update.duplicate", { kind: "reaction" });
      return;
    }
    const user = buildUser(from);
    await dispatchQueuedEvent({
      key: `reaction:${reaction.chat.id}:${reaction.message_id}:${emoji}`,
      text: `[reaction] ${emoji}`,
      userId: user.id,
      userName: user.name,
      username: user.username,
      isAdmin: user.isAdmin,
      isButton: false,
      chatId: reaction.chat.id,
      messageId: reaction.message_id,
    });
  });

  bot.on("poll_answer", async (ctx): Promise<void> => {
    const answer = ctx.pollAnswer;
    const from = answer.user;
    if (!from) return;
    if (isDuplicateUpdate(`poll:${answer.poll_id}:${from.id}`)) {
      logStructured("info", "update.duplicate", { kind: "poll" });
      return;
    }
    const user = buildUser(from);
    await dispatchQueuedEvent({
      key: `poll:${answer.poll_id}:${user.id}`,
      text: "[poll]",
      userId: user.id,
      userName: user.name,
      username: user.username,
      isAdmin: user.isAdmin,
      isButton: false,
      chatId: user.id,
    });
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
  const configuredTransport = "polling";
  const transport = resolveTransport(configuredTransport);
  if (transport === "webhook") {
    try {
      const baseUrl = requireEnv(
        "WEBHOOK_BASE_URL",
        "https://example.com",
        "Missing WEBHOOK_BASE_URL. Set it in .env to run webhook mode.",
      );
      const path = (process.env["WEBHOOK_PATH"] ?? "/telegram").trim() || "/telegram";
      const secret = (process.env["WEBHOOK_SECRET"] ?? "").trim();
      const port = Number(process.env["PORT"] ?? "8080");
      if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error("Invalid PORT");
      const callback = webhookCallback(bot, "http", secret ? { secretToken: secret } : undefined);
      const server = createServer((request, response) => {
        void (async () => {
          if (activeOpsHandler && (await activeOpsHandler(request, response))) return;
          await callback(request, response);
        })().catch((error: unknown) => {
          logStructured("error", "webhook.request_failed", { error: error instanceof Error ? error.message : "unknown" });
          if (!response.headersSent) sendJson(response, 500, { ok: false, error: "internal" });
        });
      });
      await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(port, "0.0.0.0", resolve); });
      try {
        await bot.api.setWebhook(`${baseUrl.replace(/\/+$/, "")}${path}`, secret ? { secret_token: secret } : undefined);
      } catch (error) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
        throw error;
      }
      logStructured("info", "webhook.listening", { port });
      await new Promise<void>((resolve) => {
        let stopping = false;
        const shutdown = () => {
          if (stopping) return;
          stopping = true;
          logStructured("info", "bot.shutdown", { transport: "webhook" });
          server.close(() => resolve());
        };
        process.once("SIGINT", shutdown);
        process.once("SIGTERM", shutdown);
      });
      await bot.stop().catch(() => undefined);
      return;
    } catch (error: unknown) {
      logStructured("warn", "transport.failover", { from_transport: "webhook", to_transport: "polling", reason: error instanceof Error ? error.message : "unknown" });
    }
  }
  await new Promise<void>((resolve) => {
    let stopping = false;
    const shutdown = () => {
      if (stopping) return;
      stopping = true;
      logStructured("info", "bot.shutdown", { transport: "polling" });
      void bot.stop().catch(() => undefined).finally(() => resolve());
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
    logStructured("info", "bot.starting", { transport: "polling" });
    void bot.start().catch((error: unknown) => {
      logStructured("error", "polling.failed", { reason: error instanceof Error ? error.message : "unknown" });
      resolve();
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main().catch((error: unknown) => {
    logStructured("error", "bot.fatal", { error: error instanceof Error ? error.message : "unknown" });
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
