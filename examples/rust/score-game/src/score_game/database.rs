// Local SQLite database layer generated from the database designer. Migrations are safe and idempotent.
use rusqlite::{params, Connection, OptionalExtension};
use crate::{BotError, BotResult};

pub const MIGRATIONS: &[(&str, &str, &str)] = &[
    ("0000_data_items", "Core data store for data blocks", r##"CREATE TABLE IF NOT EXISTS "data_items" (
    "key" TEXT PRIMARY KEY,
    "value" TEXT NOT NULL DEFAULT '',
    "number" REAL NOT NULL DEFAULT 0
);
"##),
    ("0001_mig_1", "Create players table", r##"CREATE TABLE IF NOT EXISTS "players" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT,
    "score" REAL
);
"##),
    ("0002_mig_2", "Add player note column", r##"ALTER TABLE "players" ADD COLUMN "note" TEXT;
"##),
];

pub struct Database {
    connection: Connection,
}

impl Database {
    pub fn open(path: &str) -> BotResult<Self> {
        let connection = if path == ":memory:" {
            Connection::open_in_memory()
        } else {
            if let Some(parent) = std::path::Path::new(path).parent() {
                if !parent.as_os_str().is_empty() {
                    std::fs::create_dir_all(parent)
                        .map_err(|error| BotError::Database(error.to_string()))?;
                }
            }
            Connection::open(path)
        }
        .map_err(|error| BotError::Database(error.to_string()))?;
        let database = Self { connection };
        database.migrate()?;
        Ok(database)
    }

    pub fn open_unmigrated(path: &str) -> BotResult<Self> {
        let connection = if path == ":memory:" {
            Connection::open_in_memory()
        } else {
            Connection::open(path)
        }
        .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(Self { connection })
    }

    pub fn migrate(&self) -> BotResult<()> {
        self.migrate_until(MIGRATIONS.len())
    }

    pub fn migrate_until(&self, script_count: usize) -> BotResult<()> {
        self.connection
            .execute_batch(
                "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)",
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        for (id, _description, sql) in MIGRATIONS.iter().take(script_count) {
            let exists: i64 = self
                .connection
                .query_row(
                    "SELECT COUNT(*) FROM schema_migrations WHERE id = ?1",
                    params![id],
                    |row| row.get(0),
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            if exists > 0 {
                continue;
            }
            self.connection
                .execute_batch(sql)
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.connection
                .execute(
                    "INSERT INTO schema_migrations (id, applied_at) VALUES (?1, datetime('now'))",
                    params![id],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
        }
        Ok(())
    }

    pub fn set(&self, key: &str, value: &str, number: f64) -> BotResult<()> {
        self.connection
            .execute(
                "INSERT INTO data_items (key, value, number) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET value = excluded.value, number = excluded.number",
                params![key, value, number],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn update(&self, key: &str, value: &str, number: f64) -> BotResult<()> {
        self.connection
            .execute(
                "UPDATE data_items SET value = ?1, number = ?2 WHERE key = ?3",
                params![value, number, key],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn get(&self, key: &str) -> String {
        self.connection
            .query_row(
                "SELECT value FROM data_items WHERE key = ?1",
                params![key],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or_default()
    }

    pub fn delete(&self, key: &str) -> BotResult<()> {
        self.connection
            .execute("DELETE FROM data_items WHERE key = ?1", params![key])
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn clear(&self) -> BotResult<()> {
        self.connection
            .execute("DELETE FROM data_items", [])
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn count(&self) -> i64 {
        self.connection
            .query_row("SELECT COUNT(*) FROM data_items", [], |row| row.get(0))
            .unwrap_or(0)
    }

    pub fn sort(&self, direction: &str) -> Vec<String> {
        let order = if direction == "asc" { "ASC" } else { "DESC" };
        let sql = format!("SELECT key FROM data_items ORDER BY number {order}, key ASC");
        let Ok(mut statement) = self.connection.prepare(&sql) else {
            return Vec::new();
        };
        let Ok(rows) = statement.query_map([], |row| row.get::<_, String>(0)) else {
            return Vec::new();
        };
        rows.filter_map(Result::ok).collect()
    }

    pub fn rank(&self, key: &str) -> i64 {
        let number: Option<f64> = self
            .connection
            .query_row(
                "SELECT number FROM data_items WHERE key = ?1",
                params![key],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten();
        let Some(number) = number else {
            return 0;
        };
        let better: i64 = self
            .connection
            .query_row(
                "SELECT COUNT(*) FROM data_items WHERE number > ?1",
                params![number],
                |row| row.get(0),
            )
            .unwrap_or(0);
        better + 1
    }

    pub fn execute_batch(&self, sql: &str) -> BotResult<()> {
        self.connection
            .execute_batch(sql)
            .map_err(|error| BotError::Database(error.to_string()))
    }

    pub fn fetch_text(&self, sql: &str) -> Option<String> {
        self.connection
            .query_row(sql, [], |row| row.get::<_, String>(0))
            .optional()
            .ok()
            .flatten()
    }

    pub fn column_names(&self, table: &str) -> Vec<String> {
        let sql = format!("PRAGMA table_info('{}')", table.replace('\'', "''"));
        let Ok(mut statement) = self.connection.prepare(&sql) else {
            return Vec::new();
        };
        let Ok(rows) = statement.query_map([], |row| row.get::<_, String>(1)) else {
            return Vec::new();
        };
        rows.filter_map(Result::ok).collect()
    }
}

