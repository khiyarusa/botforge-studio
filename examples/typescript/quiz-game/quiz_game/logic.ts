import type { Button, IncomingMessage, Transport, User } from "./runtime.js"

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
