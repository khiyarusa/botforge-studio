import type { IncomingMessage, Transport, User } from "./runtime.js"

// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
  private apiOk = false;
  private apiStatus = 0;
  private apiResponse = "";
  private apiError = "";
  private rssLatest = "";
  private lastExternalAt = 0;
  variables: Record<string, number> = {};
  tables: Record<string, string> = {};
  private updatesCount = 0;
  private errorsCount = 0;
  private recentErrors: string[] = [];
  private knownUsers = new Map<number, User>();
  private currentUser: User = { id: 0, name: "", username: "", isAdmin: false };
  private aiCalls = 0;
  private incoming: IncomingMessage = { id: "", text: "", sender: this.currentUser };
  private messageCounter = 0;
  private setExternalResult(ok: boolean, status: number, response: string, error: string): void {
    this.apiOk = ok;
    this.apiStatus = status;
    this.apiResponse = response;
    this.apiError = error;
  }

  private async externalHttp(
    method: string,
    url: string,
    body = "",
    headersText = "",
    bearerEnv = "none",
  ): Promise<{ ok: boolean; status: number; response: string; error: string }> {
    if ((process.env["BOTFORGE_OFFLINE"] ?? "").trim() === "1") {
      return {
        ok: false,
        status: 0,
        response: "",
        error: "Offline mode is on. Turn off BOTFORGE_OFFLINE in .env to call external services.",
      };
    }
    const minInterval = Number(process.env["BOTFORGE_EXTERNAL_MIN_INTERVAL"] ?? "0.25");
    const interval = Number.isFinite(minInterval) ? Math.max(0, minInterval) : 0.25;
    const now = Date.now();
    if (this.lastExternalAt > 0 && now - this.lastExternalAt < interval * 1000) {
      await new Promise((resolve) =>
        setTimeout(resolve, interval * 1000 - (now - this.lastExternalAt)),
      );
    }
    this.lastExternalAt = Date.now();
    const headers: Record<string, string> = {};
    for (const rawLine of headersText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.toLowerCase() === "none") continue;
      const index = line.indexOf(":");
      if (index <= 0) continue;
      headers[line.slice(0, index).trim()] = line.slice(index + 1).trim();
    }
    const authEnv = bearerEnv.trim();
    if (authEnv && authEnv.toLowerCase() !== "none") {
      const token = (process.env[authEnv] ?? "").trim();
      if (!token || token.startsWith("replace-me")) {
        return { ok: false, status: 0, response: "", error: `Missing API key. Set ${authEnv} in .env.` };
      }
      headers["Authorization"] = `Bearer ${token}`;
    }
    const normalizedMethod = method.toUpperCase();
    const hasBody = normalizedMethod !== "GET" && normalizedMethod !== "HEAD" && body.length > 0;
    if (
      hasBody &&
      !Object.keys(headers).some((name) => name.toLowerCase() === "content-type")
    ) {
      headers["Content-Type"] = "application/json";
    }
    let lastStatus = 0;
    const lastError = "Could not reach the service. Check your internet connection and the URL.";
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(url, {
          method: normalizedMethod,
          headers,
          ...(hasBody ? { body } : {}),
          signal: controller.signal,
        });
        lastStatus = response.status;
        const text = (await response.text()).slice(0, 50000);
        if (response.status >= 200 && response.status < 300) {
          return { ok: true, status: response.status, response: text, error: "" };
        }
        if ((lastStatus === 429 || lastStatus >= 500) && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        if (lastStatus === 401 || lastStatus === 403) {
          const keyName = authEnv && authEnv.toLowerCase() !== "none" ? authEnv : "API_KEY";
          return {
            ok: false,
            status: lastStatus,
            response: "",
            error: `The service rejected the key. Check ${keyName} in .env.`,
          };
        }
        if (lastStatus === 404) {
          return { ok: false, status: lastStatus, response: "", error: "The service address was not found. Check the URL." };
        }
        if (lastStatus === 429) {
          return { ok: false, status: lastStatus, response: "", error: "The service is busy right now. Please try again shortly." };
        }
        if (lastStatus >= 500) {
          return { ok: false, status: lastStatus, response: "", error: "The service is temporarily unavailable. Please try again shortly." };
        }
        return { ok: false, status: lastStatus, response: "", error: `The service returned status ${lastStatus}.` };
      } catch {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        return { ok: false, status: lastStatus, response: "", error: lastError };
      } finally {
        clearTimeout(timer);
      }
    }
    return { ok: false, status: lastStatus, response: "", error: lastError };
  }

  private async apiCall(
    method: string,
    url: string,
    body = "",
    headers = "",
    authEnv = "none",
  ): Promise<void> {
    const result = await this.externalHttp(method.toUpperCase(), url, body, headers, authEnv);
    this.setExternalResult(result.ok, result.status, result.response, result.error);
  }

  private async aiCall(kind: string, text: string, model: string, option = ""): Promise<string> {
    const firstLabel = option.split(",")[0]?.trim() ?? "";
    let fallback = "";
    let prompt = text;
    if (kind === "chat") {
      fallback = "";
      prompt = text;
    } else if (kind === "summarize") {
      fallback = text;
      prompt = `Summarize in at most ${option} words. Reply with only the summary:\n${text}`;
    } else if (kind === "translate") {
      fallback = text;
      prompt = `Translate to ${option}. Reply with only the translation:\n${text}`;
    } else {
      fallback = firstLabel || "unknown";
      prompt = `Classify into one of these labels: ${option}. Reply with only the label:\n${text}`;
    }
    const maxCalls = Math.max(
      1,
      Number.parseInt(process.env["BOTFORGE_AI_MAX_CALLS"] ?? "40", 10) || 40,
    );
    if (this.aiCalls >= maxCalls) {
      this.setExternalResult(false, 0, fallback, "AI call cap reached. Try again later.");
      return fallback;
    }
    this.aiCalls += 1;
    const apiKey = (process.env["BOTFORGE_AI_API_KEY"] ?? "").trim();
    if (!apiKey || apiKey.startsWith("replace-me")) {
      this.setExternalResult(
        false,
        0,
        fallback,
        "AI is not configured. Add BOTFORGE_AI_API_KEY to .env.",
      );
      return fallback;
    }
    const baseUrl = (
      (process.env["BOTFORGE_AI_BASE_URL"] ?? "").trim() || "https://api.openai.com/v1"
    ).replace(/\/+$/, "");
    const payload = JSON.stringify({
      model: model || "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are a helpful assistant for a Telegram bot." },
        { role: "user", content: prompt },
      ],
      temperature: 0,
    });
    const result = await this.externalHttp(
      "POST",
      `${baseUrl}/chat/completions`,
      payload,
      "Accept: application/json",
      "BOTFORGE_AI_API_KEY",
    );
    if (!result.ok) {
      this.setExternalResult(false, result.status, fallback, result.error);
      return fallback;
    }
    try {
      const parsed = JSON.parse(result.response) as {
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      const content = parsed.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        throw new Error("Unexpected AI response");
      }
      const trimmed = content.trim();
      this.setExternalResult(true, result.status, trimmed, "");
      return trimmed;
    } catch {
      this.setExternalResult(
        false,
        result.status,
        fallback,
        "AI returned an unexpected answer. Try again.",
      );
      return fallback;
    }
  }

  private async aiRagAnswer(question: string, maxChunks: string, model: string): Promise<string> {
    const tokens = question
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((token) => token.length >= 2);
    const rows = Object.entries(this.tables)
      .filter(([key]) => key.startsWith("rag:") || key.startsWith("doc:"))
      .map(([key, value]) => {
        const haystack = `${key} ${value}`.toLowerCase();
        const score = tokens.filter((token) => haystack.includes(token)).length;
        return { key, value, score };
      })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
    const limit = Math.max(1, Math.min(10, Number.parseInt(maxChunks || "3", 10) || 3));
    const selected = rows.slice(0, limit);
    const context = selected.map((row) => row.value).join(" | ");
    const fallback = selected[0]?.value ?? "I could not find that yet.";
    if (!context) {
      this.setExternalResult(true, 200, fallback, "");
      return fallback;
    }
    const result = await this.aiCall(
      "chat",
      `Answer using only this bot data. If missing, say you do not know.\nData: ${context}\nQuestion: ${question}`,
      model,
    );
    if (!this.apiOk) {
      this.setExternalResult(false, this.apiStatus, fallback, this.apiError);
      return fallback;
    }
    return result;
  }

  private async aiModerate(text: string, blockedWords: string): Promise<void> {
    const words = blockedWords
      .split(",")
      .map((word) => word.trim().toLowerCase())
      .filter(Boolean);
    const blocked = words.some((word) => text.toLowerCase().includes(word));
    this.setExternalResult(
      !blocked,
      blocked ? 400 : 200,
      blocked ? "block" : "allow",
      blocked ? "Message blocked by moderation." : "",
    );
  }

  private async aiIntent(text: string, intents: string): Promise<void> {
    const labels = intents
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    const keywords: Record<string, string[]> = {
      greeting: ["hi", "hello", "hey", "salam", "سلام", "درود"],
      help: ["help", "support", "how", "کمک", "راهنما"],
      buy: ["buy", "price", "order", "cart", "خرید", "قیمت", "سفارش"],
      bye: ["bye", "goodbye", "خداحافظ"],
    };
    const lowered = text.toLowerCase();
    let matched = "other";
    for (const intent of labels) {
      if ((keywords[intent] ?? [intent]).some((keyword) => lowered.includes(keyword))) {
        matched = intent;
        break;
      }
    }
    this.setExternalResult(true, 200, matched, "");
  }

  private memorySave(key: string, value: string): void {
    this.tables[`memory:${this.currentUser.id}:${(key || "note").trim().toLowerCase()}`] = value;
  }

  private async sendEmail(to: string, subject: string, bodyText: string): Promise<void> {
    const apiKey = (process.env["BOTFORGE_EMAIL_API_KEY"] ?? "").trim();
    if (!apiKey || apiKey.startsWith("replace-me")) {
      this.setExternalResult(
        false,
        0,
        "",
        "Email is not configured. Add BOTFORGE_EMAIL_API_KEY to .env.",
      );
      return;
    }
    const sender = (process.env["BOTFORGE_EMAIL_FROM"] ?? "").trim() || "bot@example.com";
    const apiUrl =
      (process.env["BOTFORGE_EMAIL_API_URL"] ?? "").trim() || "https://api.resend.com/emails";
    const payload = JSON.stringify({ from: sender, to, subject, text: bodyText });
    const result = await this.externalHttp(
      "POST",
      apiUrl,
      payload,
      "Accept: application/json",
      "BOTFORGE_EMAIL_API_KEY",
    );
    this.setExternalResult(result.ok, result.status, result.response, result.error);
  }

  private async rssFetch(url: string): Promise<void> {
    const result = await this.externalHttp(
      "GET",
      url,
      "",
      "Accept: application/rss+xml, application/xml, text/xml",
      "none",
    );
    this.setExternalResult(result.ok, result.status, result.response, result.error);
    if (!result.ok) {
      this.rssLatest = "";
      return;
    }
    const match = result.response.match(
      /<(?:item|entry)[^>]*>[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>/i,
    );
    if (!match?.[1]) {
      this.rssLatest = "";
      return;
    }
    this.rssLatest = match[1]
      .trim()
      .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1")
      .replace(/<[^>]+>/g, "")
      .trim();
  }


  async handleMessage(
    text: string,
    user: User,
    transport: Transport,
    options: { isButton?: boolean; miniAppData?: string } = {},
  ): Promise<void> {
    const isButton = options.isButton === true;
    const isMiniApp = typeof options.miniAppData === "string";
    this.messageCounter += 1;
    this.updatesCount += 1;
    if (user.id !== 0) {
      this.knownUsers.set(user.id, { ...user });
      if (this.knownUsers.size > 5000) {
        const oldest = this.knownUsers.keys().next().value;
        if (oldest !== undefined) this.knownUsers.delete(oldest);
      }
    }
    this.currentUser = user;
    this.incoming = {
      id: `msg-${this.messageCounter}`,
      text,
      sender: user,
    };
    const stripped = text.trim();
    const command = stripped.length > 0 ? (stripped.split(/\s+/)[0] ?? "") : "";
    if (!isButton && !isMiniApp && command === "/start") {
      await this.run_b_start_send(transport);
    }
    if (!isButton && !isMiniApp && command === "/weather") {
      await this.run_b_weather_get(transport);
    }
    if (!isButton && !isMiniApp && command === "/notify") {
      await this.run_b_notify_advanced(transport);
    }
    if (!isButton && !isMiniApp && command === "/news") {
      await this.run_b_news_fetch(transport);
    }
    if (!isButton && !isMiniApp && command === "/subscribe") {
      await this.run_b_subscribe_email(transport);
    }
  }

  recordError(message: string): void {
    this.errorsCount += 1;
    const clean = String(message ?? "").replace(/\d{5,}:[A-Za-z0-9_-]{10,}/g, "[redacted]").slice(0, 240);
    if (clean.length > 0) {
      this.recentErrors.push(clean);
      if (this.recentErrors.length > 10) this.recentErrors.splice(0, this.recentErrors.length - 10);
    }
  }

  private adminRecipientList(segment: string): string[] {
    const ids = new Set<string>();
    const normalized = String(segment ?? "").trim().toLowerCase();
    const addKnown = (adminsOnly: boolean) => {
      for (const user of this.knownUsers.values()) {
        if (!adminsOnly || user.isAdmin) ids.add(String(user.id));
      }
    };
    const addSubscribers = (prefix: string) => {
      for (const key of Object.keys(this.tables)) {
        if (key.startsWith(prefix)) ids.add(key.slice(prefix.length));
      }
    };
    if (normalized === "" || normalized === "all") { addKnown(false); addSubscribers("subscriber:"); }
    else if (normalized === "users") addKnown(false);
    else if (normalized === "admins") addKnown(true);
    else if (normalized === "subscribers") addSubscribers("subscriber:");
    else if (normalized.startsWith("tag:")) addSubscribers(`segment:${normalized.slice(4)}:`);
    return Array.from(ids).sort();
  }

  adminRecipientTotal(segment: string): number { return this.adminRecipientList(segment).length; }

  adminRecipients(segment: string, offset = 0, limit = 25): string[] {
    const safeOffset = Math.max(0, Math.trunc(Number(offset) || 0));
    const safeLimit = Math.min(100, Math.max(1, Math.trunc(Number(limit) || 25)));
    return this.adminRecipientList(segment).slice(safeOffset, safeOffset + safeLimit);
  }

  private analyticsHash(value: string): string {
    let hashed = 2166136261;
    for (const byte of new TextEncoder().encode(String(value))) {
      hashed = Math.imul(hashed ^ byte, 16777619) >>> 0;
    }
    return hashed.toString(16).padStart(8, "0");
  }

  private analyticsDay(): number {
    return Math.floor(Date.now() / 86_400_000);
  }

  private analyticsSummary(): {
    dau: number;
    events: Record<string, number>;
    funnel: Array<{ order: number; step: string; count: number }>;
    errorRate: number;
  } {
    const day = this.analyticsDay();
    const prefix = `analytics:dau:${day}:`;
    const dau = Object.keys(this.tables).filter((key) => key.startsWith(prefix)).length;
    const events: Record<string, number> = {};
    const funnel: Array<{ order: number; step: string; count: number }> = [];
    for (const [key, value] of Object.entries(this.tables)) {
      if (key.startsWith("analytics:event:")) {
        const parsed = Number(value);
        events[key.slice("analytics:event:".length)] = Number.isFinite(parsed) ? parsed : 0;
      } else if (key.startsWith("analytics:funnel:")) {
        const rest = key.slice("analytics:funnel:".length);
        const separator = rest.indexOf(":");
        if (separator > 0) {
          const order = Number(rest.slice(0, separator));
          const parsed = Number(value);
          funnel.push({
            order: Number.isFinite(order) ? order : 0,
            step: rest.slice(separator + 1),
            count: Number.isFinite(parsed) ? parsed : 0,
          });
        }
      }
    }
    funnel.sort((a, b) => a.order - b.order || a.step.localeCompare(b.step));
    const errorRate =
      this.updatesCount > 0
        ? Math.round((this.errorsCount / this.updatesCount) * 10_000) / 100
        : 0;
    return { dau, events, funnel, errorRate };
  }

  adminStatsJson(): string {
    const summary = { orders: 0, revenue: 0, paid: 0 };
    return JSON.stringify({
      updates: this.updatesCount,
      errors: this.errorsCount,
      users: this.knownUsers.size,
      subscribers: Object.keys(this.tables).filter((key) => key.startsWith("subscriber:")).length,
      orders: summary.orders,
      revenue: summary.revenue,
      paid: summary.paid,
      lastErrors: this.recentErrors.slice(-5),
      analytics: this.analyticsSummary(),
    });
  }

  adminBackupJson(): string {
    return JSON.stringify({
      project: "API hub",
      variables: this.variables,
      tables: this.tables,
      users: Array.from(this.knownUsers.values()),
      recentErrors: this.recentErrors,
      database: null,
    });
  }


  restoreBackupJson(raw: string): boolean {
    if (typeof raw !== "string" || raw.length > 2_000_000) return false;
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return false;
    }
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) return false;
    const record = payload as Record<string, unknown>;
    const variables = record["variables"];
    const tables = record["tables"];
    if (variables === null || typeof variables !== "object" || Array.isArray(variables)) return false;
    if (tables === null || typeof tables !== "object" || Array.isArray(tables)) return false;
    const nextVariables: Record<string, number> = {};
    for (const [key, value] of Object.entries(variables as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        nextVariables[key.slice(0, 80)] = value;
      }
    }
    const nextTables: Record<string, string> = {};
    for (const [key, value] of Object.entries(tables as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        nextTables[key.slice(0, 120)] = String(value);
      }
    }
    this.variables = nextVariables;
    this.tables = nextTables;
    return true;
  }

  private async run_b_start_send(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_start_text());
  }

  private value_b_start_text(): string {
    return "Service hub ready. Try /weather, /notify, /news or /subscribe.";
  }

  private async run_b_weather_get(transport: Transport): Promise<void> {
    void transport;
    await this.apiCall("GET", this.value_b_weather_url());
    await this.run_b_weather_ok_if(transport);
  }

  private value_b_weather_url(): string {
    return "https://api.open-meteo.com/v1/forecast?latitude=35.6892&longitude=51.3890&current_weather=true";
  }

  private value_b_weather_fail_prefix(): string {
    return "Weather service is unavailable. ";
  }

  private async run_b_weather_ok_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_weather_ok()) {
      await this.run_b_weather_send_ok(transport);
    }
    await this.run_b_weather_fail_if(transport);
  }

  private value_b_weather_ok(): boolean {
    return this.apiOk;
  }

  private async run_b_weather_send_ok(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_weather_reply());
  }

  private value_b_weather_reply(): string {
    return this.apiResponse;
  }

  private async run_b_weather_fail_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_weather_fail_not()) {
      await this.run_b_weather_send_fail(transport);
    }
  }

  private value_b_weather_fail_not(): boolean {
    return !(this.value_b_weather_ok_2());
  }

  private value_b_weather_ok_2(): boolean {
    return this.apiOk;
  }

  private async run_b_weather_send_fail(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_weather_fail_text());
  }

  private value_b_weather_fail_text(): string {
    return String(this.value_b_weather_fail_prefix()) + String(this.value_b_weather_error());
  }

  private value_b_weather_error(): string {
    return this.apiError;
  }

  private value_b_notify_in(): IncomingMessage {
    return this.incoming;
  }

  private value_b_notify_body(): string {
    const message = this.value_b_notify_in();
    return message.text;
  }

  private async run_b_notify_advanced(transport: Transport): Promise<void> {
    void transport;
    await this.apiCall("POST", this.value_b_notify_url(), this.value_b_notify_body(), "Content-Type: application/json", "WEBHOOK_SECRET");
    await this.run_b_notify_ok_if(transport);
  }

  private value_b_notify_url(): string {
    return "https://example.com/webhook";
  }

  private value_b_notify_fail_prefix(): string {
    return "Webhook could not be sent. ";
  }

  private async run_b_notify_ok_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_notify_ok()) {
      await this.run_b_notify_send_ok(transport);
    }
    await this.run_b_notify_fail_if(transport);
  }

  private value_b_notify_ok(): boolean {
    return this.apiOk;
  }

  private async run_b_notify_send_ok(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_notify_reply());
  }

  private value_b_notify_reply(): string {
    return this.apiResponse;
  }

  private async run_b_notify_fail_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_notify_fail_not()) {
      await this.run_b_notify_send_fail(transport);
    }
  }

  private value_b_notify_fail_not(): boolean {
    return !(this.value_b_notify_ok_2());
  }

  private value_b_notify_ok_2(): boolean {
    return this.apiOk;
  }

  private async run_b_notify_send_fail(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_notify_fail_text());
  }

  private value_b_notify_fail_text(): string {
    return String(this.value_b_notify_fail_prefix()) + String(this.value_b_notify_error());
  }

  private value_b_notify_error(): string {
    return this.apiError;
  }

  private async run_b_news_fetch(transport: Transport): Promise<void> {
    void transport;
    await this.rssFetch(this.value_b_news_url());
    await this.run_b_news_ok_if(transport);
  }

  private value_b_news_url(): string {
    return "https://feeds.bbci.co.uk/news/rss.xml";
  }

  private async run_b_news_ok_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_news_ok()) {
      await this.run_b_news_send_ok(transport);
    }
    await this.run_b_news_fail_if(transport);
  }

  private value_b_news_ok(): boolean {
    return this.apiOk;
  }

  private async run_b_news_send_ok(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_news_title());
  }

  private value_b_news_title(): string {
    return this.rssLatest;
  }

  private async run_b_news_fail_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_news_fail_not()) {
      await this.run_b_news_send_fail(transport);
    }
  }

  private value_b_news_fail_not(): boolean {
    return !(this.value_b_news_ok_2());
  }

  private value_b_news_ok_2(): boolean {
    return this.apiOk;
  }

  private async run_b_news_send_fail(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_news_fail_text());
  }

  private value_b_news_fail_text(): string {
    return String(this.value_b_news_fail_prefix()) + String(this.value_b_news_error());
  }

  private value_b_news_fail_prefix(): string {
    return "News feed is unavailable. ";
  }

  private value_b_news_error(): string {
    return this.apiError;
  }

  private value_b_subscribe_in(): IncomingMessage {
    return this.incoming;
  }

  private value_b_subscribe_body(): string {
    const message = this.value_b_subscribe_in();
    return message.text;
  }

  private async run_b_subscribe_email(transport: Transport): Promise<void> {
    void transport;
    await this.sendEmail(this.value_b_subscribe_to(), this.value_b_subscribe_subject(), this.value_b_subscribe_body());
    await this.run_b_subscribe_ok_if(transport);
  }

  private value_b_subscribe_to(): string {
    return "admin@example.com";
  }

  private value_b_subscribe_subject(): string {
    return "New subscriber";
  }

  private async run_b_subscribe_ok_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_subscribe_ok()) {
      await this.run_b_subscribe_send_ok(transport);
    }
    await this.run_b_subscribe_fail_if(transport);
  }

  private value_b_subscribe_ok(): boolean {
    return this.apiOk;
  }

  private async run_b_subscribe_send_ok(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_subscribe_ok_text());
  }

  private value_b_subscribe_ok_text(): string {
    return "Email sent.";
  }

  private async run_b_subscribe_fail_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_subscribe_fail_not()) {
      await this.run_b_subscribe_send_fail(transport);
    }
  }

  private value_b_subscribe_fail_not(): boolean {
    return !(this.value_b_subscribe_ok_2());
  }

  private value_b_subscribe_ok_2(): boolean {
    return this.apiOk;
  }

  private async run_b_subscribe_send_fail(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_subscribe_fail_text());
  }

  private value_b_subscribe_fail_text(): string {
    return String(this.value_b_subscribe_fail_prefix()) + String(this.value_b_subscribe_error());
  }

  private value_b_subscribe_fail_prefix(): string {
    return "Email could not be sent. ";
  }

  private value_b_subscribe_error(): string {
    return this.apiError;
  }

}
