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
    if (!isButton && !isMiniApp && command === "/daily") {
      await this.run_b_daily_reward(transport);
    }
    if (!isButton && !isMiniApp && command === "/mission") {
      await this.run_b_mission_reward(transport);
    }
    if (!isButton && !isMiniApp && command === "/shop") {
      await this.run_b_send_shop(transport);
    }
    if (!isMiniApp && isButton && text.trim().toLowerCase() === "apple (10)") {
      await this.run_b_buy_apple(transport);
    }
    if (!isMiniApp && isButton && text.trim().toLowerCase() === "potion (25)") {
      await this.run_b_buy_potion(transport);
    }
    if (!isButton && !isMiniApp && command === "/use") {
      await this.run_b_use_apple(transport);
    }
    if (!isButton && !isMiniApp && command === "/bag") {
      await this.run_b_send_bag(transport);
    }
    if (!isButton && !isMiniApp && command === "/pay") {
      await this.run_b_set_paid(transport);
    }
    if (!isButton && !isMiniApp && command === "/status") {
      await this.run_b_send_status(transport);
    }
    if (!isButton && !isMiniApp && command === "/sales") {
      await this.run_b_send_sales(transport);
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
      project: "Shop store",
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

  private async run_b_daily_reward(transport: Transport): Promise<void> {
    void transport;
    this.database.dailyReward(String(this.currentUser.id), this.value_b_daily_amount());
    await this.run_b_send_daily(transport);
  }

  private value_b_daily_amount(): number {
    return 100;
  }

  private async run_b_send_daily(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_daily_text());
  }

  private value_b_daily_text(): string {
    return "Daily 100 coins added (once per day).";
  }

  private async run_b_mission_reward(transport: Transport): Promise<void> {
    void transport;
    this.database.rewardOnce(String(this.currentUser.id), "shop_mission_1", this.value_b_mission_amount());
    await this.run_b_send_mission(transport);
  }

  private value_b_mission_amount(): number {
    return 20;
  }

  private async run_b_send_mission(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_mission_text());
  }

  private value_b_mission_text(): string {
    return "Mission reward: 20 coins (once).";
  }

  private async run_b_send_shop(transport: Transport): Promise<void> {
    void transport;
    const buttons: Button[] = [
      { text: "Apple (10)", payload: "Apple (10)" },
      { text: "Potion (25)", payload: "Potion (25)" },
    ];
    await transport.sendMessage(this.value_b_shop_text(), { buttons });
  }

  private value_b_shop_text(): string {
    return "Choose an item:";
  }

  private async run_b_buy_apple(transport: Transport): Promise<void> {
    void transport;
    this.lastPurchaseOk = this.database.buy(String(this.currentUser.id), "Apple", this.value_b_apple_price());
    await this.run_b_apple_ok_if(transport);
  }

  private value_b_apple_price(): number {
    return 10;
  }

  private async run_b_apple_ok_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_apple_ok()) {
      await this.run_b_send_apple_receipt(transport);
    }
    await this.run_b_apple_fail_if(transport);
  }

  private value_b_apple_ok(): boolean {
    return this.lastPurchaseOk;
  }

  private async run_b_send_apple_receipt(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_apple_receipt());
  }

  private value_b_apple_receipt(): string {
    return this.database.lastReceipt(String(this.currentUser.id));
  }

  private async run_b_apple_fail_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_apple_not_ok()) {
      await this.run_b_send_apple_fail(transport);
    }
  }

  private value_b_apple_not_ok(): boolean {
    return !(this.value_b_apple_ok_2());
  }

  private value_b_apple_ok_2(): boolean {
    return this.lastPurchaseOk;
  }

  private async run_b_send_apple_fail(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_apple_fail());
  }

  private value_b_apple_fail(): string {
    return "Not enough coins for Apple.";
  }

  private async run_b_buy_potion(transport: Transport): Promise<void> {
    void transport;
    this.lastPurchaseOk = this.database.buy(String(this.currentUser.id), "Potion", this.value_b_potion_price());
    await this.run_b_potion_ok_if(transport);
  }

  private value_b_potion_price(): number {
    return 25;
  }

  private async run_b_potion_ok_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_potion_ok()) {
      await this.run_b_send_potion_receipt(transport);
    }
    await this.run_b_potion_fail_if(transport);
  }

  private value_b_potion_ok(): boolean {
    return this.lastPurchaseOk;
  }

  private async run_b_send_potion_receipt(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_potion_receipt());
  }

  private value_b_potion_receipt(): string {
    return this.database.lastReceipt(String(this.currentUser.id));
  }

  private async run_b_potion_fail_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_potion_not_ok()) {
      await this.run_b_send_potion_fail(transport);
    }
  }

  private value_b_potion_not_ok(): boolean {
    return !(this.value_b_potion_ok_2());
  }

  private value_b_potion_ok_2(): boolean {
    return this.lastPurchaseOk;
  }

  private async run_b_send_potion_fail(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_potion_fail());
  }

  private value_b_potion_fail(): string {
    return "Not enough coins for Potion.";
  }

  private async run_b_use_apple(transport: Transport): Promise<void> {
    void transport;
    this.database.inventoryRemove(String(this.currentUser.id), this.value_b_use_item(), this.value_b_use_quantity());
    await this.run_b_send_use(transport);
  }

  private value_b_use_item(): string {
    return "Apple";
  }

  private value_b_use_quantity(): number {
    return 1;
  }

  private async run_b_send_use(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_use_text());
  }

  private value_b_use_text(): string {
    return "Used one Apple from your bag.";
  }

  private async run_b_send_bag(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_bag_text());
  }

  private value_b_bag_text(): string {
    return String(this.value_b_bag_label()) + String(this.value_b_bag_count_text());
  }

  private value_b_bag_label(): string {
    return "Apples in bag: ";
  }

  private value_b_bag_count_text(): string {
    return String(this.value_b_bag_count());
  }

  private value_b_bag_count(): number {
    return this.database.inventoryCount(String(this.currentUser.id), this.value_b_bag_item());
  }

  private value_b_bag_item(): string {
    return "Apple";
  }

  private async run_b_set_paid(transport: Transport): Promise<void> {
    void transport;
    this.database.setPaymentStatus(String(this.currentUser.id), "paid");
    await this.run_b_send_pay(transport);
  }

  private async run_b_send_pay(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_pay_text());
  }

  private value_b_pay_text(): string {
    return "Payment status updated to paid.";
  }

  private async run_b_send_status(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_status_text());
  }

  private value_b_status_text(): string {
    return String(this.value_b_status_label()) + String(this.value_b_status_value_text());
  }

  private value_b_status_label(): string {
    return "Payment: ";
  }

  private value_b_status_value_text(): string {
    return this.database.lastPaymentStatus(String(this.currentUser.id));
  }

  private async run_b_send_sales(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_sales_text());
  }

  private value_b_sales_text(): string {
    return this.database.salesReport();
  }

}
