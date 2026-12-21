import type { IncomingMessage, Transport, User } from "./runtime.js"

// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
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
    if (!isButton && !isMiniApp && command === "/start") {
      await this.run_b_send_1(transport);
    }
  }

  private async run_b_send_1(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_txt_1());
  }

  private value_b_txt_1(): string {
    return "Hello!";
  }

}
