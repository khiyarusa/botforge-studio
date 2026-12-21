import { DatabaseSync } from "node:sqlite";

// Local database layer generated from the database designer. Migrations are safe and idempotent.
export interface Migration {
  id: string;
  description: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  { id: "0000_data_items", description: "Core data store for data blocks", sql: "CREATE TABLE IF NOT EXISTS \"data_items\" (\n    \"key\" TEXT PRIMARY KEY,\n    \"value\" TEXT NOT NULL DEFAULT '',\n    \"number\" REAL NOT NULL DEFAULT 0\n);\n" },
  { id: "0000_stage09_economy", description: "Core game economy and shop tables", sql: "CREATE TABLE IF NOT EXISTS \"wallets\" (\n    \"user_id\" TEXT PRIMARY KEY,\n    \"coins\" REAL NOT NULL DEFAULT 0,\n    \"xp\" REAL NOT NULL DEFAULT 0,\n    \"lives\" REAL NOT NULL DEFAULT 3\n);\nCREATE TABLE IF NOT EXISTS \"inventory\" (\n    \"user_id\" TEXT NOT NULL,\n    \"item\" TEXT NOT NULL,\n    \"quantity\" REAL NOT NULL DEFAULT 0,\n    PRIMARY KEY (\"user_id\", \"item\")\n);\nCREATE TABLE IF NOT EXISTS \"reward_claims\" (\n    \"user_id\" TEXT NOT NULL,\n    \"claim\" TEXT NOT NULL,\n    \"claimed_at\" TEXT NOT NULL,\n    PRIMARY KEY (\"user_id\", \"claim\")\n);\nCREATE TABLE IF NOT EXISTS \"orders\" (\n    \"id\" INTEGER PRIMARY KEY AUTOINCREMENT,\n    \"user_id\" TEXT NOT NULL,\n    \"item\" TEXT NOT NULL,\n    \"price\" REAL NOT NULL,\n    \"status\" TEXT NOT NULL DEFAULT 'paid',\n    \"created_at\" TEXT NOT NULL\n);\n" },
];

export class Database {
  private readonly connection: DatabaseSync;

  constructor(path = process.env["BOTFORGE_DB_PATH"] ?? "botforge.db", autoMigrate = true) {
    this.connection = new DatabaseSync(path);
    if (autoMigrate) this.migrate();
  }

  migrate(): void {
    this.migrateUntil(MIGRATIONS.length);
  }

  migrateUntil(scriptCount: number): void {
    this.connection.exec(
      "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)",
    );
    for (const migration of MIGRATIONS.slice(0, scriptCount)) {
      const applied = this.connection
        .prepare("SELECT 1 AS found FROM schema_migrations WHERE id = ?")
        .get(migration.id);
      if (applied) continue;
      this.connection.exec(migration.sql);
      this.connection
        .prepare("INSERT INTO schema_migrations (id, applied_at) VALUES (?, datetime('now'))")
        .run(migration.id);
    }
  }

  set(key: string, value: string, number: number): void {
    this.connection
      .prepare(
        "INSERT INTO data_items (key, value, number) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, number = excluded.number",
      )
      .run(key, value, number);
  }

  update(key: string, value: string, number: number): void {
    this.connection
      .prepare("UPDATE data_items SET value = ?, number = ? WHERE key = ?")
      .run(value, number, key);
  }

  get(key: string): string {
    const row = this.connection
      .prepare("SELECT value FROM data_items WHERE key = ?")
      .get(key) as { value?: string } | undefined;
    return row?.value ?? "";
  }

  delete(key: string): void {
    this.connection.prepare("DELETE FROM data_items WHERE key = ?").run(key);
  }

  clear(): void {
    this.connection.exec("DELETE FROM data_items");
  }

  count(): number {
    const row = this.connection
      .prepare("SELECT COUNT(*) AS total FROM data_items")
      .get() as { total?: number } | undefined;
    return Number(row?.total ?? 0);
  }

  sort(direction = "desc"): string[] {
    const order = direction === "asc" ? "ASC" : "DESC";
    const rows = this.connection
      .prepare(`SELECT key FROM data_items ORDER BY number ${order}, key ASC`)
      .all() as Array<{ key: string }>;
    return rows.map((row) => row.key);
  }

  rank(key: string): number {
    const row = this.connection
      .prepare("SELECT number FROM data_items WHERE key = ?")
      .get(key) as { number?: number } | undefined;
    if (!row) return 0;
    const better = this.connection
      .prepare("SELECT COUNT(*) AS total FROM data_items WHERE number > ?")
      .get(row.number ?? 0) as { total?: number } | undefined;
    return Number(better?.total ?? 0) + 1;
  }

  executeRaw(sql: string): void {
    this.connection.exec(sql);
  }

  fetchOneRaw(sql: string): Record<string, unknown> | undefined {
    return this.connection.prepare(sql).get() as Record<string, unknown> | undefined;
  }

  tableColumns(table: string): string[] {
    const rows = this.connection
      .prepare(`PRAGMA table_info('${table.replaceAll("'", "''")}')`)
      .all() as Array<{ name: string }>;
    return rows.map((row) => row.name);
  }

  private formatNumber(value: number): string {
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
  }

  private ensureWallet(userId: string): void {
    this.connection
      .prepare("INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?, 0, 0, 3)")
      .run(userId);
  }

  coins(userId: string): number {
    this.ensureWallet(userId);
    const row = this.connection
      .prepare("SELECT coins FROM wallets WHERE user_id = ?")
      .get(userId) as { coins?: number } | undefined;
    return Number(row?.coins ?? 0);
  }

  xp(userId: string): number {
    this.ensureWallet(userId);
    const row = this.connection
      .prepare("SELECT xp FROM wallets WHERE user_id = ?")
      .get(userId) as { xp?: number } | undefined;
    return Number(row?.xp ?? 0);
  }

  level(userId: string): number {
    return 1 + Math.floor(this.xp(userId) / 100);
  }

  lives(userId: string): number {
    this.ensureWallet(userId);
    const row = this.connection
      .prepare("SELECT lives FROM wallets WHERE user_id = ?")
      .get(userId) as { lives?: number } | undefined;
    return Number(row?.lives ?? 3);
  }

  setLives(userId: string, lives: number): void {
    this.ensureWallet(userId);
    this.connection
      .prepare("UPDATE wallets SET lives = ? WHERE user_id = ?")
      .run(lives, userId);
  }

  addXp(userId: string, amount: number): void {
    this.ensureWallet(userId);
    this.connection
      .prepare("UPDATE wallets SET xp = xp + ? WHERE user_id = ?")
      .run(amount, userId);
  }

  rewardOnce(userId: string, claim: string, amount: number): boolean {
    this.connection.exec("BEGIN IMMEDIATE");
    try {
      const result = this.connection
        .prepare(
          "INSERT OR IGNORE INTO reward_claims (user_id, claim, claimed_at) VALUES (?, ?, datetime('now'))",
        )
        .run(userId, claim);
      if (Number(result.changes) === 0) {
        this.connection.exec("ROLLBACK");
        return false;
      }
      this.ensureWallet(userId);
      this.connection
        .prepare("UPDATE wallets SET coins = coins + ? WHERE user_id = ?")
        .run(amount, userId);
      this.connection.exec("COMMIT");
      return true;
    } catch (error) {
      this.connection.exec("ROLLBACK");
      throw error;
    }
  }

  dailyReward(userId: string, amount: number): boolean {
    const row = this.connection
      .prepare("SELECT date('now') AS today")
      .get() as { today?: string } | undefined;
    return this.rewardOnce(userId, `daily:${row?.today ?? ""}`, amount);
  }

  buy(userId: string, item: string, price: number): boolean {
    this.connection.exec("BEGIN IMMEDIATE");
    try {
      this.ensureWallet(userId);
      const result = this.connection
        .prepare(
          "UPDATE wallets SET coins = coins - ? WHERE user_id = ? AND coins >= ?",
        )
        .run(price, userId, price);
      if (price < 0 || Number(result.changes) === 0) {
        this.connection.exec("ROLLBACK");
        return false;
      }
      this.connection
        .prepare(
          "INSERT INTO inventory (user_id, item, quantity) VALUES (?, ?, 1) ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + 1",
        )
        .run(userId, item);
      this.connection
        .prepare(
          "INSERT INTO orders (user_id, item, price, status, created_at) VALUES (?, ?, ?, 'paid', datetime('now'))",
        )
        .run(userId, item, price);
      this.connection.exec("COMMIT");
      return true;
    } catch (error) {
      this.connection.exec("ROLLBACK");
      throw error;
    }
  }

  inventoryAdd(userId: string, item: string, quantity: number): void {
    if (quantity <= 0) return;
    this.connection
      .prepare(
        "INSERT INTO inventory (user_id, item, quantity) VALUES (?, ?, ?) ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + excluded.quantity",
      )
      .run(userId, item, quantity);
  }

  inventoryRemove(userId: string, item: string, quantity: number): boolean {
    if (quantity <= 0) return false;
    const result = this.connection
      .prepare(
        "UPDATE inventory SET quantity = quantity - ? WHERE user_id = ? AND item = ? AND quantity >= ?",
      )
      .run(quantity, userId, item, quantity);
    return Number(result.changes) > 0;
  }

  inventoryCount(userId: string, item: string): number {
    const row = this.connection
      .prepare("SELECT quantity FROM inventory WHERE user_id = ? AND item = ?")
      .get(userId, item) as { quantity?: number } | undefined;
    return Number(row?.quantity ?? 0);
  }

  salesReport(): string {
    const row = this.connection
      .prepare(
        "SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS revenue, COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid FROM orders",
      )
      .get() as { orders?: number; revenue?: number; paid?: number } | undefined;
    const orders = Number(row?.orders ?? 0);
    const revenue = Number(row?.revenue ?? 0);
    const paid = Number(row?.paid ?? 0);
    return `orders=${orders}, revenue=${this.formatNumber(revenue)}, paid=${paid}`;
  }

  adminSummary(): { orders: number; revenue: number; paid: number } {
    try {
      const row = this.connection
        .prepare(
          "SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS revenue, COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid FROM orders",
        )
        .get() as { orders?: number; revenue?: number; paid?: number } | undefined;
      return {
        orders: Number(row?.orders ?? 0),
        revenue: Number(row?.revenue ?? 0),
        paid: Number(row?.paid ?? 0),
      };
    } catch {
      return { orders: 0, revenue: 0, paid: 0 };
    }
  }

  backupSnapshot(): Record<string, unknown> {
    const snapshot: Record<string, unknown> = {};
    try {
      const tables = this.connection
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
        )
        .all() as Array<{ name?: string }>;
      for (const table of tables) {
        if (!table.name) continue;
        const safeName = String(table.name).replaceAll('"', '""');
        snapshot[String(table.name)] = this.connection
          .prepare(`SELECT * FROM "${safeName}"`)
          .all() as unknown[];
      }
    } catch {
      return {};
    }
    return snapshot;
  }

  lastReceipt(userId: string): string {
    const row = this.connection
      .prepare("SELECT id, item, price FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1")
      .get(userId) as { id?: number; item?: string; price?: number } | undefined;
    if (!row) return "";
    return `Order #${Number(row.id ?? 0)}: ${row.item ?? ""} x1 = ${this.formatNumber(Number(row.price ?? 0))} coins`;
  }

  lastPaymentStatus(userId: string): string {
    const row = this.connection
      .prepare("SELECT status FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1")
      .get(userId) as { status?: string } | undefined;
    return row?.status ?? "none";
  }

  setPaymentStatus(userId: string, status: string): void {
    this.connection
      .prepare(
        "UPDATE orders SET status = ? WHERE id = (SELECT MAX(id) FROM orders WHERE user_id = ?)",
      )
      .run(status, userId);
  }
}

