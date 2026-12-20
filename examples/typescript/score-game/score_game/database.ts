import { DatabaseSync } from "node:sqlite";

// Local database layer generated from the database designer. Migrations are safe and idempotent.
export interface Migration {
  id: string;
  description: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  { id: "0000_data_items", description: "Core data store for data blocks", sql: "CREATE TABLE IF NOT EXISTS \"data_items\" (\n    \"key\" TEXT PRIMARY KEY,\n    \"value\" TEXT NOT NULL DEFAULT '',\n    \"number\" REAL NOT NULL DEFAULT 0\n);\n" },
  { id: "0001_mig_1", description: "Create players table", sql: "CREATE TABLE IF NOT EXISTS \"players\" (\n    \"id\" TEXT PRIMARY KEY,\n    \"name\" TEXT,\n    \"score\" REAL\n);\n" },
  { id: "0002_mig_2", description: "Add player note column", sql: "ALTER TABLE \"players\" ADD COLUMN \"note\" TEXT;\n" },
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
}

