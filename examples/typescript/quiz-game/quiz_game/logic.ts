import type { Button, IncomingMessage, Transport, User } from "./runtime.js"

import { Database } from "./database.js";
// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
  private database: Database;
  private lastPurchaseOk = false;
  variables: Record<string, number> = {};
  tables: Record<string, string> = {};
  private updatesCount = 0;
  private errorsCount = 0;
  private recentErrors: string[] = [];
  private knownUsers = new Map<number, User>();

  constructor(databasePath?: string) {
    this.database = new Database(
      databasePath ?? process.env["BOTFORGE_DB_PATH"] ?? "botforge.db",
    );
  }
  private currentUser: User = { id: 0, name: "", username: "", isAdmin: false };
  private incoming: IncomingMessage = { id: "", text: "", sender: this.currentUser };
  private messageCounter = 0;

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
      await this.run_b_send_question(transport);
    }
    if (!isButton && !isMiniApp && command === "/quiz") {
      await this.run_b_send_question2(transport);
    }
    if (!isMiniApp && isButton && text.trim().toLowerCase() === "4") {
      await this.run_b_reward_once(transport);
    }
    if (!isMiniApp && isButton && text.trim().toLowerCase() === "5") {
      await this.run_b_send_wrong(transport);
    }
    if (!isButton && !isMiniApp && command === "/daily") {
      await this.run_b_daily_reward(transport);
    }
    if (!isButton && !isMiniApp && command === "/hit") {
      await this.run_b_lose_life(transport);
    }
    if (!isButton && !isMiniApp && command === "/restore") {
      await this.run_b_restore_lives(transport);
    }
    if (!isButton && !isMiniApp && command === "/status") {
      await this.run_b_send_status(transport);
    }
    if (!isButton && !isMiniApp && command === "/rank") {
      await this.run_b_save_score(transport);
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
    const summary = this.database.adminSummary();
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
      project: "Quiz game",
      variables: this.variables,
      tables: this.tables,
      users: Array.from(this.knownUsers.values()),
      recentErrors: this.recentErrors,
      database: this.database.backupSnapshot(),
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

  private async run_b_send_question(transport: Transport): Promise<void> {
    void transport;
    const buttons: Button[] = [
      { text: "4", payload: "4" },
      { text: "5", payload: "5" },
    ];
    await transport.sendMessage(this.value_b_question_text(), { buttons });
  }

  private value_b_question_text(): string {
    return "Quick quiz: What is 2 + 2?";
  }

  private async run_b_send_question2(transport: Transport): Promise<void> {
    void transport;
    const buttons: Button[] = [
      { text: "4", payload: "4" },
      { text: "5", payload: "5" },
    ];
    await transport.sendMessage(this.value_b_question2_text(), { buttons });
  }

  private value_b_question2_text(): string {
    return "Another quiz: 2 + 2 = ?";
  }

  private async run_b_reward_once(transport: Transport): Promise<void> {
    void transport;
    this.database.rewardOnce(String(this.currentUser.id), "quiz_plus", this.value_b_reward_amount());
    await this.run_b_add_xp(transport);
  }

  private value_b_reward_amount(): number {
    return 10;
  }

  private async run_b_add_xp(transport: Transport): Promise<void> {
    void transport;
    this.database.addXp(String(this.currentUser.id), this.value_b_xp_amount());
    await this.run_b_send_right(transport);
  }

  private value_b_xp_amount(): number {
    return 50;
  }

  private async run_b_send_right(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_right_text());
  }

  private value_b_right_text(): string {
    return "Correct! You earned 10 coins and 50 XP.";
  }

  private async run_b_send_wrong(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_wrong_text());
  }

  private value_b_wrong_text(): string {
    return "Not quite. Try /quiz again!";
  }

  private async run_b_daily_reward(transport: Transport): Promise<void> {
    void transport;
    this.database.dailyReward(String(this.currentUser.id), this.value_b_daily_amount());
    await this.run_b_send_daily(transport);
  }

  private value_b_daily_amount(): number {
    return 20;
  }

  private async run_b_send_daily(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_daily_text());
  }

  private value_b_daily_text(): string {
    return "Daily 20 coins added (once per day).";
  }

  private async run_b_lose_life(transport: Transport): Promise<void> {
    void transport;
    this.database.setLives(String(this.currentUser.id), this.value_b_life_sum());
    await this.run_b_send_hit(transport);
  }

  private value_b_life_sum(): number {
    return (this.value_b_lives_now()) + (this.value_b_minus_one());
  }

  private value_b_lives_now(): number {
    return this.database.lives(String(this.currentUser.id));
  }

  private value_b_minus_one(): number {
    return -1;
  }

  private async run_b_send_hit(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_hit_text());
  }

  private value_b_hit_text(): string {
    return String(this.value_b_lives_label()) + String(this.value_b_lives_text());
  }

  private value_b_lives_label(): string {
    return "Lives left: ";
  }

  private value_b_lives_text(): string {
    return String(this.value_b_lives_after());
  }

  private value_b_lives_after(): number {
    return this.database.lives(String(this.currentUser.id));
  }

  private async run_b_restore_lives(transport: Transport): Promise<void> {
    void transport;
    this.database.setLives(String(this.currentUser.id), this.value_b_three_lives());
  }

  private value_b_three_lives(): number {
    return 3;
  }

  private async run_b_send_status(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_status_text());
  }

  private value_b_status_text(): string {
    return String(this.value_b_coins_label()) + String(this.value_b_coins_text());
  }

  private value_b_coins_label(): string {
    return "Coins: ";
  }

  private value_b_coins_text(): string {
    return String(this.value_b_coins_now());
  }

  private value_b_coins_now(): number {
    return this.database.coins(String(this.currentUser.id));
  }

  private async run_b_save_score(transport: Transport): Promise<void> {
    void transport;
    this.database.set(this.value_b_rank_key(), this.value_b_rank_name(), this.value_b_rank_xp());
    await this.run_b_send_rank(transport);
  }

  private value_b_rank_key(): string {
    return String(this.currentUser.id);
  }

  private value_b_rank_name(): string {
    return (this.value_b_rank_user()).name;
  }

  private value_b_rank_user(): User {
    return this.currentUser;
  }

  private value_b_rank_xp(): number {
    return this.database.xp(String(this.currentUser.id));
  }

  private async run_b_send_rank(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_rank_text());
  }

  private value_b_rank_text(): string {
    return String(this.value_b_rank_label()) + String(this.value_b_rank_number_text());
  }

  private value_b_rank_label(): string {
    return "Your rank: ";
  }

  private value_b_rank_number_text(): string {
    return String(this.value_b_rank_value());
  }

  private value_b_rank_value(): number {
    return this.database.rank(this.value_b_rank_key_2());
  }

  private value_b_rank_key_2(): string {
    return String(this.currentUser.id);
  }

}
