import type { IncomingMessage, Transport, User } from "./runtime.js"

// Bot logic generated from BotForge Studio IR. Edit it freely.
export class Logic {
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
    if (!isButton && !isMiniApp && command === "/read") {
      await this.run_b_read_send(transport);
    }
    if (!isButton && !isMiniApp && command === "/make") {
      await this.run_b_make_send(transport);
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
      project: "JSON automation",
      variables: this.variables,
      tables: this.tables,
      users: Array.from(this.knownUsers.values()),
      recentErrors: this.recentErrors,
      database: null,
    });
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
