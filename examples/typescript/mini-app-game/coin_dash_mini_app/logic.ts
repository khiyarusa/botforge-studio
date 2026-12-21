import type { IncomingMessage, Transport, User } from "./runtime.js"

// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
  private miniAppScore = 0;
  variables: Record<string, number> = {};
  tables: Record<string, string> = {};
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
