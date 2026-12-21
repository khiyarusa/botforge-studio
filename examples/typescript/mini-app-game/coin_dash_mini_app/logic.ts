import type { IncomingMessage, Transport, User } from "./runtime.js"

// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
  private miniAppScore = 0;
  variables: Record<string, number> = {};
  tables: Record<string, string> = {};
  private updatesCount = 0;
  private errorsCount = 0;
  private recentErrors: string[] = [];
  private knownUsers = new Map<number, User>();
  private currentUser: User = { id: 0, name: "", username: "", isAdmin: false };
  private incoming: IncomingMessage = { id: "", text: "", sender: this.currentUser };
  private messageCounter = 0;
  static validateMiniAppData(raw: string): number {
    if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) {
      return 0;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        return 0;
      }
      const record = parsed as Record<string, unknown>;
      if (record["v"] !== 1 || record["game"] !== "tap") {
        return 0;
      }
      const score = record["score"];
      const duration = record["duration"];
      if (
        typeof score !== "number" ||
        !Number.isInteger(score) ||
        score < 0 ||
        score > 100000
      ) {
        return 0;
      }
      if (
        typeof duration !== "number" ||
        !Number.isInteger(duration) ||
        duration < 5 ||
        duration > 120
      ) {
        return 0;
      }
      return score;
    } catch {
      return 0;
    }
  }


  async handleMessage(
    text: string,
    user: User,
    transport: Transport,
    options: { isButton?: boolean; miniAppData?: string } = {},
  ): Promise<void> {
    const isButton = options.isButton === true;
    const isMiniApp = typeof options.miniAppData === "string";
    this.miniAppScore = isMiniApp ? Logic.validateMiniAppData(options.miniAppData ?? "") : 0;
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
    if (!isButton && !isMiniApp && command === "/play") {
      await this.run_b_send_mini_app(transport);
    }
    if (!isButton && isMiniApp) {
      await this.run_b_send_score(transport);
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
    });
  }

  adminBackupJson(): string {
    return JSON.stringify({
      project: "Coin dash mini app",
      variables: this.variables,
      tables: this.tables,
      users: Array.from(this.knownUsers.values()),
      recentErrors: this.recentErrors,
      database: null,
    });
  }


  private async run_b_send_mini_app(transport: Transport): Promise<void> {
    void transport;
    const miniAppText = this.value_b_play_intro();
    const miniAppUrl = String(this.value_b_play_url());
    if (!/^https:\/\/[^\s]{1,2040}$/i.test(miniAppUrl)) {
      console.error("Mini app URL must be a public HTTPS address; message skipped.");
    } else {
      await transport.sendMiniApp(miniAppText, miniAppUrl, "Play Coin dash");
    }
  }

  private value_b_play_intro(): string {
    return "Tap the coin inside Telegram and send your score!";
  }

  private value_b_play_url(): string {
    return "https://example.com/botforge-miniapp/index.html";
  }

  private async run_b_send_score(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_score_text());
  }

  private value_b_score_text(): string {
    return String(this.value_b_score_prefix()) + String(this.value_b_score_value());
  }

  private value_b_score_prefix(): string {
    return "Score received: ";
  }

  private value_b_score_value(): string {
    return String(this.value_b_score_number());
  }

  private value_b_score_number(): number {
    return this.miniAppScore;
  }

}
