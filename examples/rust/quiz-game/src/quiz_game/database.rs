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
    ("0000_stage09_economy", "Core game economy and shop tables", r##"CREATE TABLE IF NOT EXISTS "wallets" (
    "user_id" TEXT PRIMARY KEY,
    "coins" REAL NOT NULL DEFAULT 0,
    "xp" REAL NOT NULL DEFAULT 0,
    "lives" REAL NOT NULL DEFAULT 3
);
CREATE TABLE IF NOT EXISTS "inventory" (
    "user_id" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "quantity" REAL NOT NULL DEFAULT 0,
    PRIMARY KEY ("user_id", "item")
);
CREATE TABLE IF NOT EXISTS "reward_claims" (
    "user_id" TEXT NOT NULL,
    "claim" TEXT NOT NULL,
    "claimed_at" TEXT NOT NULL,
    PRIMARY KEY ("user_id", "claim")
);
CREATE TABLE IF NOT EXISTS "orders" (
    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
    "user_id" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'paid',
    "created_at" TEXT NOT NULL
);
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

    fn format_number(value: f64) -> String {
        if value.fract() == 0.0 {
            format!("{}", value as i64)
        } else {
            format!("{value}")
        }
    }

    fn ensure_wallet(&self, user_id: &str) -> BotResult<()> {
        self.connection
            .execute(
                "INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?1, 0, 0, 3)",
                params![user_id],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn coins(&self, user_id: &str) -> f64 {
        let _ = self.ensure_wallet(user_id);
        self.connection
            .query_row(
                "SELECT coins FROM wallets WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or(0.0)
    }

    pub fn xp(&self, user_id: &str) -> f64 {
        let _ = self.ensure_wallet(user_id);
        self.connection
            .query_row(
                "SELECT xp FROM wallets WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or(0.0)
    }

    pub fn level(&self, user_id: &str) -> f64 {
        1.0 + (self.xp(user_id) / 100.0).floor()
    }

    pub fn lives(&self, user_id: &str) -> f64 {
        let _ = self.ensure_wallet(user_id);
        self.connection
            .query_row(
                "SELECT lives FROM wallets WHERE user_id = ?1",
                params![user_id],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or(3.0)
    }

    pub fn set_lives(&self, user_id: &str, lives: f64) -> BotResult<()> {
        self.ensure_wallet(user_id)?;
        self.connection
            .execute(
                "UPDATE wallets SET lives = ?1 WHERE user_id = ?2",
                params![lives, user_id],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn add_xp(&self, user_id: &str, amount: f64) -> BotResult<()> {
        self.ensure_wallet(user_id)?;
        self.connection
            .execute(
                "UPDATE wallets SET xp = xp + ?1 WHERE user_id = ?2",
                params![amount, user_id],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn reward_once(&self, user_id: &str, claim: &str, amount: f64) -> BotResult<bool> {
        let result = (|| -> BotResult<bool> {
            self.connection
                .execute_batch("BEGIN IMMEDIATE")
                .map_err(|error| BotError::Database(error.to_string()))?;
            let inserted = self
                .connection
                .execute(
                    "INSERT OR IGNORE INTO reward_claims (user_id, claim, claimed_at) VALUES (?1, ?2, datetime('now'))",
                    params![user_id, claim],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            if inserted == 0 {
                self.connection
                    .execute_batch("ROLLBACK")
                    .map_err(|error| BotError::Database(error.to_string()))?;
                return Ok(false);
            }
            self.ensure_wallet(user_id)?;
            self.connection
                .execute(
                    "UPDATE wallets SET coins = coins + ?1 WHERE user_id = ?2",
                    params![amount, user_id],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.connection
                .execute_batch("COMMIT")
                .map_err(|error| BotError::Database(error.to_string()))?;
            Ok(true)
        })();
        if result.is_err() {
            let _ = self.connection.execute_batch("ROLLBACK");
        }
        result
    }

    pub fn daily_reward(&self, user_id: &str, amount: f64) -> BotResult<bool> {
        let today: String = self
            .connection
            .query_row("SELECT date('now')", [], |row| row.get(0))
            .map_err(|error| BotError::Database(error.to_string()))?;
        self.reward_once(user_id, &format!("daily:{today}"), amount)
    }

    pub fn buy(&self, user_id: &str, item: &str, price: f64) -> BotResult<bool> {
        let result = (|| -> BotResult<bool> {
            self.connection
                .execute_batch("BEGIN IMMEDIATE")
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.ensure_wallet(user_id)?;
            let changed = self
                .connection
                .execute(
                    "UPDATE wallets SET coins = coins - ?1 WHERE user_id = ?2 AND coins >= ?3",
                    params![price, user_id, price],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            if price < 0.0 || changed == 0 {
                self.connection
                    .execute_batch("ROLLBACK")
                    .map_err(|error| BotError::Database(error.to_string()))?;
                return Ok(false);
            }
            self.connection
                .execute(
                    "INSERT INTO inventory (user_id, item, quantity) VALUES (?1, ?2, 1) ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + 1",
                    params![user_id, item],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.connection
                .execute(
                    "INSERT INTO orders (user_id, item, price, status, created_at) VALUES (?1, ?2, ?3, 'paid', datetime('now'))",
                    params![user_id, item, price],
                )
                .map_err(|error| BotError::Database(error.to_string()))?;
            self.connection
                .execute_batch("COMMIT")
                .map_err(|error| BotError::Database(error.to_string()))?;
            Ok(true)
        })();
        if result.is_err() {
            let _ = self.connection.execute_batch("ROLLBACK");
        }
        result
    }

    pub fn inventory_add(&self, user_id: &str, item: &str, quantity: f64) -> BotResult<()> {
        if quantity <= 0.0 {
            return Ok(());
        }
        self.connection
            .execute(
                "INSERT INTO inventory (user_id, item, quantity) VALUES (?1, ?2, ?3) ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + excluded.quantity",
                params![user_id, item, quantity],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }

    pub fn inventory_remove(&self, user_id: &str, item: &str, quantity: f64) -> BotResult<bool> {
        if quantity <= 0.0 {
            return Ok(false);
        }
        let changed = self
            .connection
            .execute(
                "UPDATE inventory SET quantity = quantity - ?1 WHERE user_id = ?2 AND item = ?3 AND quantity >= ?4",
                params![quantity, user_id, item, quantity],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(changed > 0)
    }

    pub fn inventory_count(&self, user_id: &str, item: &str) -> f64 {
        self.connection
            .query_row(
                "SELECT quantity FROM inventory WHERE user_id = ?1 AND item = ?2",
                params![user_id, item],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or(0.0)
    }

    pub fn sales_report(&self) -> String {
        let row: (i64, f64, i64) = self
            .connection
            .query_row(
                "SELECT COUNT(*), COALESCE(SUM(price), 0), COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) FROM orders",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap_or((0, 0.0, 0));
        format!(
            "orders={}, revenue={}, paid={}",
            row.0,
            Self::format_number(row.1),
            row.2
        )
    }

    pub fn admin_summary(&self) -> (i64, f64, i64) {
        self.connection
            .query_row(
                "SELECT COUNT(*), COALESCE(SUM(price), 0), COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) FROM orders",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap_or((0, 0.0, 0))
    }

    pub fn backup_snapshot(&self) -> serde_json::Value {
        let mut snapshot = serde_json::Map::new();
        let Ok(mut tables_stmt) = self.connection.prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
        ) else {
            return serde_json::Value::Object(snapshot);
        };
        let names: Vec<String> = tables_stmt
            .query_map([], |row| row.get(0))
            .ok()
            .map(|rows| rows.filter_map(Result::ok).collect())
            .unwrap_or_default();
        for name in names {
            let quoted = name.replace('"', "\"\"");
            let Ok(mut columns_stmt) = self
                .connection
                .prepare(&format!("PRAGMA table_info(\"{quoted}\")"))
            else {
                continue;
            };
            let columns: Vec<String> = columns_stmt
                .query_map([], |row| row.get(1))
                .ok()
                .map(|rows| rows.filter_map(Result::ok).collect())
                .unwrap_or_default();
            if columns.is_empty() {
                continue;
            }
            let select_cols = columns
                .iter()
                .map(|column| format!("\"{}\"", column.replace('"', "\"\"")))
                .collect::<Vec<_>>()
                .join(", ");
            let Ok(mut rows_stmt) = self
                .connection
                .prepare(&format!("SELECT {select_cols} FROM \"{quoted}\""))
            else {
                continue;
            };
            let mut rows_json = Vec::new();
            if let Ok(mut rows) = rows_stmt.query([]) {
                while let Ok(Some(row)) = rows.next() {
                    let mut object = serde_json::Map::new();
                    for (index, column) in columns.iter().enumerate() {
                        let value = match row.get_ref(index) {
                            Ok(rusqlite::types::ValueRef::Null) => serde_json::Value::Null,
                            Ok(rusqlite::types::ValueRef::Integer(value)) => serde_json::json!(value),
                            Ok(rusqlite::types::ValueRef::Real(value)) => serde_json::json!(value),
                            Ok(rusqlite::types::ValueRef::Text(value)) => {
                                serde_json::json!(String::from_utf8_lossy(value))
                            }
                            Ok(rusqlite::types::ValueRef::Blob(value)) => {
                                serde_json::json!(format!("blob:{}", value.len()))
                            }
                            Err(_) => serde_json::Value::Null,
                        };
                        object.insert(column.clone(), value);
                    }
                    rows_json.push(serde_json::Value::Object(object));
                }
            }
            snapshot.insert(name, serde_json::Value::Array(rows_json));
        }
        serde_json::Value::Object(snapshot)
    }

    pub fn last_receipt(&self, user_id: &str) -> String {
        let row: Option<(i64, String, f64)> = self
            .connection
            .query_row(
                "SELECT id, item, price FROM orders WHERE user_id = ?1 ORDER BY id DESC LIMIT 1",
                params![user_id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .optional()
            .ok()
            .flatten();
        match row {
            Some((id, item, price)) => format!(
                "Order #{id}: {item} x1 = {} coins",
                Self::format_number(price)
            ),
            None => String::new(),
        }
    }

    pub fn last_payment_status(&self, user_id: &str) -> String {
        self.connection
            .query_row(
                "SELECT status FROM orders WHERE user_id = ?1 ORDER BY id DESC LIMIT 1",
                params![user_id],
                |row| row.get(0),
            )
            .optional()
            .ok()
            .flatten()
            .unwrap_or_else(|| "none".to_string())
    }

    pub fn set_payment_status(&self, user_id: &str, status: &str) -> BotResult<()> {
        self.connection
            .execute(
                "UPDATE orders SET status = ?1 WHERE id = (SELECT MAX(id) FROM orders WHERE user_id = ?2)",
                params![status, user_id],
            )
            .map_err(|error| BotError::Database(error.to_string()))?;
        Ok(())
    }
}

