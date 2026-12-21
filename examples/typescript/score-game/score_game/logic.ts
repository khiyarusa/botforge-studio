import type { IncomingMessage, Transport, User } from "./runtime.js"

import { Database } from "./database.js";
// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
  private database: Database;
  private lastPurchaseOk = false;
  variables: Record<string, number> = {};
  tables: Record<string, string> = {};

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
    this.currentUser = user;
    this.incoming = {
      id: `msg-${this.messageCounter}`,
      text,
      sender: user,
    };
    const stripped = text.trim();
    const command = stripped.length > 0 ? (stripped.split(/\s+/)[0] ?? "") : "";
    if (!isButton && !isMiniApp && command === "/play") {
      await this.run_b_db_set(transport);
    }
    if (!isMiniApp && isButton && text.trim().toLowerCase() === "add 5") {
      await this.run_b_db_update(transport);
    }
    if (!isMiniApp && isButton && text.trim().toLowerCase() === "show rank") {
      await this.run_b_rank_if(transport);
    }
    if (!isButton && !isMiniApp && command === "/status") {
      await this.run_b_status_if(transport);
    }
    if (!isButton && !isMiniApp && command === "/leaders") {
      await this.run_b_sort_if(transport);
    }
    if (!isButton && !isMiniApp && command === "/remove") {
      await this.run_b_db_delete(transport);
    }
  }

  private async run_b_db_set(transport: Transport): Promise<void> {
    void transport;
    this.database.set(this.value_b_play_key(), this.value_b_play_name(), this.value_b_play_number());
    await this.run_b_send_play(transport);
  }

  private value_b_play_key(): string {
    return String(this.currentUser.id);
  }

  private value_b_play_name(): string {
    return (this.value_b_play_user()).name;
  }

  private value_b_play_user(): User {
    return this.currentUser;
  }

  private value_b_play_number(): number {
    return 10;
  }

  private async run_b_send_play(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_play_text());
  }

  private value_b_play_text(): string {
    return "Score saved as 10!";
  }

  private async run_b_db_update(transport: Transport): Promise<void> {
    void transport;
    this.database.update(this.value_b_add_key(), this.value_b_add_name(), this.value_b_add_number());
    await this.run_b_send_add(transport);
  }

  private value_b_add_key(): string {
    return String(this.currentUser.id);
  }

  private value_b_add_name(): string {
    return (this.value_b_add_user()).name;
  }

  private value_b_add_user(): User {
    return this.currentUser;
  }

  private value_b_add_number(): number {
    return 15;
  }

  private async run_b_send_add(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_add_text());
  }

  private value_b_add_text(): string {
    return "Score updated to 15!";
  }

  private async run_b_rank_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_rank_compare()) {
      await this.run_b_rank_send(transport);
    }
  }

  private value_b_rank_compare(): boolean {
    return (this.value_b_rank_value()) === (this.value_b_rank_one());
  }

  private value_b_rank_value(): number {
    return this.database.rank(this.value_b_rank_key());
  }

  private value_b_rank_key(): string {
    return String(this.currentUser.id);
  }

  private value_b_rank_one(): number {
    return 1;
  }

  private async run_b_rank_send(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_rank_text());
  }

  private value_b_rank_text(): string {
    return "You are number 1!";
  }

  private async run_b_status_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_status_compare()) {
      await this.run_b_status_send(transport);
    }
  }

  private value_b_status_compare(): boolean {
    return (this.value_b_status_count()) > (this.value_b_status_zero());
  }

  private value_b_status_count(): number {
    return this.database.count();
  }

  private value_b_status_zero(): number {
    return 0;
  }

  private async run_b_status_send(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_status_text());
  }

  private value_b_status_text(): string {
    return "Scores are saved.";
  }

  private async run_b_sort_if(transport: Transport): Promise<void> {
    void transport;
    if (this.value_b_sort_compare()) {
      await this.run_b_sort_send(transport);
    }
  }

  private value_b_sort_compare(): boolean {
    return (this.value_b_sort_length()) > (this.value_b_sort_zero());
  }

  private value_b_sort_length(): number {
    return (this.value_b_sort_keys()).length;
  }

  private value_b_sort_keys(): string[] {
    return this.database.sort("desc");
  }

  private value_b_sort_zero(): number {
    return 0;
  }

  private async run_b_sort_send(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_sort_text());
  }

  private value_b_sort_text(): string {
    return "Leaderboard is ready.";
  }

  private async run_b_db_delete(transport: Transport): Promise<void> {
    void transport;
    this.database.delete(this.value_b_remove_key());
    await this.run_b_send_remove(transport);
  }

  private value_b_remove_key(): string {
    return String(this.currentUser.id);
  }

  private async run_b_send_remove(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_remove_text());
  }

  private value_b_remove_text(): string {
    return "Score removed.";
  }

}
