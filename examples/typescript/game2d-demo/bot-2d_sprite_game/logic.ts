import type { IncomingMessage, Transport, User } from "./runtime.js"

// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
  private sceneBackground = "#fff8f2";
  private sprites: Record<string, { x: number; y: number; width: number; height: number }> = {};
  private sceneScore = 0;
  variables: Record<string, number> = {};
  tables: Record<string, string> = {};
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
      await this.run_b_scene_bg(transport);
    }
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
