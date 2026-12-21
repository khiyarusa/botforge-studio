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
    if (!isButton && !isMiniApp && command === "/read") {
      await this.run_b_read_send(transport);
    }
    if (!isButton && !isMiniApp && command === "/make") {
      await this.run_b_make_send(transport);
    }
  }

  private async run_b_read_send(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_read_text());
  }

  private value_b_read_text(): string {
    return String(this.value_b_read_prefix()) + String(this.value_b_read_value());
  }

  private value_b_read_prefix(): string {
    return "Name: ";
  }

  private value_b_read_value(): string {
    const jsonText = this.value_b_read_json();
    const jsonPath = String(this.value_b_read_path());
    try {
      let current: unknown = JSON.parse(jsonText);
      for (const part of jsonPath.split(".").filter((item) => item.length > 0)) {
        if (Array.isArray(current)) {
          const index = Number(part);
          current = Number.isInteger(index) ? current[index] : undefined;
        } else if (current !== null && typeof current === "object") {
          current = (current as Record<string, unknown>)[part];
        } else {
          current = undefined;
        }
        if (current === undefined || current === null) {
          break;
        }
      }
      if (current === undefined || current === null) {
        return "";
      }
      return typeof current === "string" ? current : JSON.stringify(current);
    } catch {
      return "";
    }
  }

  private value_b_read_json(): string {
    return JSON.stringify({ [String(this.value_b_read_key())]: String(this.value_b_read_name()) });
  }

  private value_b_read_key(): string {
    return "name";
  }

  private value_b_read_name(): string {
    return "Mina";
  }

  private value_b_read_path(): string {
    return "name";
  }

  private async run_b_make_send(transport: Transport): Promise<void> {
    void transport;
    await transport.sendMessage(this.value_b_make_json_value());
  }

  private value_b_make_json_value(): string {
    return JSON.stringify({ [String(this.value_b_make_key())]: String(this.value_b_make_value()) });
  }

  private value_b_make_key(): string {
    return "reply";
  }

  private value_b_make_value(): string {
    return "Hello from blocks";
  }

}
