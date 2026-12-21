import type { IncomingMessage, Transport, User } from "./runtime.js"

// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
  private sceneBackground = "#fff8f2";
  private sprites: Record<string, { x: number; y: number; width: number; height: number }> = {};
  private sceneScore = 0;
  variables: Record<string, number> = {};
  tables: Record<string, string> = {};
  private updatesCount = 0;
  private errorsCount = 0;
  private recentErrors: string[] = [];
  private knownUsers = new Map<number, User>();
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
    if (!isButton && !isMiniApp && command === "/play") {
      await this.run_b_scene_bg(transport);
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
      project: "2D sprite game",
      variables: this.variables,
      tables: this.tables,
      users: Array.from(this.knownUsers.values()),
      recentErrors: this.recentErrors,
      database: null,
    });
  }


  private async run_b_scene_bg(transport: Transport): Promise<void> {
    void transport;
    this.sceneBackground = "#10162a";
    await this.run_b_create_hero(transport);
  }

  private async run_b_create_hero(transport: Transport): Promise<void> {
    void transport;
    this.sprites["hero"] = { x: this.value_b_hero_x(), y: this.value_b_hero_y(), width: 10, height: 10 };
    await this.run_b_create_coin(transport);
  }

  private value_b_hero_x(): number {
    return 0;
  }

  private value_b_hero_y(): number {
    return 0;
  }

  private async run_b_create_coin(transport: Transport): Promise<void> {
    void transport;
    this.sprites["coin"] = { x: this.value_b_coin_x(), y: this.value_b_coin_y(), width: 10, height: 10 };
    await this.run_b_move_hero(transport);
  }

  private value_b_coin_x(): number {
    return 8;
  }

  private value_b_coin_y(): number {
    return 0;
  }

  private async run_b_move_hero(transport: Transport): Promise<void> {
    void transport;
    const sprite = this.sprites["hero"] ?? { x: 0, y: 0, width: 16, height: 16 };
    sprite.x += this.value_b_move_dx();
    sprite.y += this.value_b_move_dy();
    this.sprites["hero"] = sprite;
    await this.run_b_touch_if(transport);
  }

  private value_b_move_dx(): number {
    return 10;
  }

  private value_b_move_dy(): number {
    return 0;
  }

  private async run_b_touch_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_touch_cond()) {
      await this.run_b_add_score(transport);
    }
    await this.run_b_status_send(transport);
  }

  private value_b_touch_cond(): boolean {
    const first = this.sprites["hero"];
    const second = this.sprites["coin"];
    return Boolean(first && second && first.x < second.x + second.width && first.x + first.width > second.x && first.y < second.y + second.height && first.y + first.height > second.y);
  }

  private async run_b_add_score(transport: Transport): Promise<void> {
    void transport;
    this.sceneScore += this.value_b_score_points();
    await this.run_b_score_send(transport);
  }

  private value_b_score_points(): number {
    return 1;
  }

  private async run_b_score_send(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_score_text());
  }

  private value_b_score_text(): string {
    return String(this.value_b_score_prefix()) + String(this.value_b_score_number());
  }

  private value_b_score_prefix(): string {
    return "Score: ";
  }

  private value_b_score_number(): string {
    return String(this.value_b_score_value());
  }

  private value_b_score_value(): number {
    return this.sceneScore;
  }

  private async run_b_status_send(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_status_text());
  }

  private value_b_status_text(): string {
    return String(this.value_b_status_prefix()) + String(this.value_b_status_number());
  }

  private value_b_status_prefix(): string {
    return "Hero x: ";
  }

  private value_b_status_number(): string {
    return String(this.value_b_hero_pos());
  }

  private value_b_hero_pos(): number {
    return this.sprites["hero"]?.x ?? 0;
  }

}
