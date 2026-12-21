import os
import sqlite3

# Local database layer generated from the database designer. Migrations are safe and idempotent.
MIGRATIONS = [
    {
        "id": "0000_data_items",
        "description": "Core data store for data blocks",
        "sql": "CREATE TABLE IF NOT EXISTS \"data_items\" (\n    \"key\" TEXT PRIMARY KEY,\n    \"value\" TEXT NOT NULL DEFAULT '',\n    \"number\" REAL NOT NULL DEFAULT 0\n);\n",
    },
    {
        "id": "0000_stage09_economy",
        "description": "Core game economy and shop tables",
        "sql": "CREATE TABLE IF NOT EXISTS \"wallets\" (\n    \"user_id\" TEXT PRIMARY KEY,\n    \"coins\" REAL NOT NULL DEFAULT 0,\n    \"xp\" REAL NOT NULL DEFAULT 0,\n    \"lives\" REAL NOT NULL DEFAULT 3\n);\nCREATE TABLE IF NOT EXISTS \"inventory\" (\n    \"user_id\" TEXT NOT NULL,\n    \"item\" TEXT NOT NULL,\n    \"quantity\" REAL NOT NULL DEFAULT 0,\n    PRIMARY KEY (\"user_id\", \"item\")\n);\nCREATE TABLE IF NOT EXISTS \"reward_claims\" (\n    \"user_id\" TEXT NOT NULL,\n    \"claim\" TEXT NOT NULL,\n    \"claimed_at\" TEXT NOT NULL,\n    PRIMARY KEY (\"user_id\", \"claim\")\n);\nCREATE TABLE IF NOT EXISTS \"orders\" (\n    \"id\" INTEGER PRIMARY KEY AUTOINCREMENT,\n    \"user_id\" TEXT NOT NULL,\n    \"item\" TEXT NOT NULL,\n    \"price\" REAL NOT NULL,\n    \"status\" TEXT NOT NULL DEFAULT 'paid',\n    \"created_at\" TEXT NOT NULL\n);\n",
    },
]


class Database:
    def __init__(self, path: str = "botforge.db", auto_migrate: bool = True) -> None:
        if path != ":memory:":
            parent = os.path.dirname(path)
            if parent:
                os.makedirs(parent, exist_ok=True)
        self.path = path
        self._connection = sqlite3.connect(path, check_same_thread=False)
        self._connection.row_factory = sqlite3.Row
        if auto_migrate:
            self.migrate()

    def migrate(self) -> None:
        self.migrate_until(len(MIGRATIONS))

    def migrate_until(self, script_count: int) -> None:
        cursor = self._connection.cursor()
        cursor.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
        )
        for migration in MIGRATIONS[:script_count]:
            cursor.execute("SELECT 1 FROM schema_migrations WHERE id = ?", (migration["id"],))
            if cursor.fetchone() is not None:
                continue
            cursor.executescript(migration["sql"])
            cursor.execute(
                "INSERT INTO schema_migrations (id, applied_at) VALUES (?, datetime('now'))",
                (migration["id"],),
            )
        self._connection.commit()

    def set(self, key: str, value: str, number: int | float) -> None:
        self._connection.execute(
            "INSERT INTO data_items (key, value, number) VALUES (?, ?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value, number = excluded.number",
            (key, value, float(number)),
        )
        self._connection.commit()

    def update(self, key: str, value: str, number: int | float) -> None:
        self._connection.execute(
            "UPDATE data_items SET value = ?, number = ? WHERE key = ?",
            (value, float(number), key),
        )
        self._connection.commit()

    def get(self, key: str) -> str:
        row = self._connection.execute("SELECT value FROM data_items WHERE key = ?", (key,)).fetchone()
        return str(row["value"]) if row is not None else ""

    def delete(self, key: str) -> None:
        self._connection.execute("DELETE FROM data_items WHERE key = ?", (key,))
        self._connection.commit()

    def clear(self) -> None:
        self._connection.execute("DELETE FROM data_items")
        self._connection.commit()

    def count(self) -> int:
        row = self._connection.execute("SELECT COUNT(*) AS total FROM data_items").fetchone()
        return int(row["total"]) if row is not None else 0

    def sort(self, direction: str = "desc") -> list[str]:
        order = "ASC" if direction == "asc" else "DESC"
        rows = self._connection.execute(
            f"SELECT key FROM data_items ORDER BY number {order}, key ASC"
        ).fetchall()
        return [str(row["key"]) for row in rows]

    def rank(self, key: str) -> int:
        row = self._connection.execute("SELECT number FROM data_items WHERE key = ?", (key,)).fetchone()
        if row is None:
            return 0
        better = self._connection.execute(
            "SELECT COUNT(*) AS total FROM data_items WHERE number > ?", (row["number"],)
        ).fetchone()
        return int(better["total"]) + 1 if better is not None else 1

    def execute_raw(self, sql: str, params: tuple = ()) -> None:
        self._connection.execute(sql, params)
        self._connection.commit()

    def fetch_one_raw(self, sql: str, params: tuple = ()) -> dict | None:
        row = self._connection.execute(sql, params).fetchone()
        return dict(row) if row is not None else None

    def table_columns(self, table: str) -> list[str]:
        rows = self._connection.execute(f"PRAGMA table_info('{table}')").fetchall()
        return [str(row["name"]) for row in rows]

    @staticmethod
    def _format_number(value: float) -> str:
        return f"{value:g}"

    def _ensure_wallet(self, user_id: str) -> None:
        self._connection.execute(
            "INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?, 0, 0, 3)",
            (user_id,),
        )
        self._connection.commit()

    def coins(self, user_id: str) -> float:
        self._ensure_wallet(user_id)
        row = self._connection.execute("SELECT coins FROM wallets WHERE user_id = ?", (user_id,)).fetchone()
        return float(row["coins"]) if row is not None else 0.0

    def xp(self, user_id: str) -> float:
        self._ensure_wallet(user_id)
        row = self._connection.execute("SELECT xp FROM wallets WHERE user_id = ?", (user_id,)).fetchone()
        return float(row["xp"]) if row is not None else 0.0

    def level(self, user_id: str) -> float:
        return float(1 + int(self.xp(user_id) // 100))

    def lives(self, user_id: str) -> float:
        self._ensure_wallet(user_id)
        row = self._connection.execute("SELECT lives FROM wallets WHERE user_id = ?", (user_id,)).fetchone()
        return float(row["lives"]) if row is not None else 3.0

    def set_lives(self, user_id: str, lives: float) -> None:
        self._ensure_wallet(user_id)
        self._connection.execute("UPDATE wallets SET lives = ? WHERE user_id = ?", (float(lives), user_id))
        self._connection.commit()

    def add_xp(self, user_id: str, amount: float) -> None:
        self._ensure_wallet(user_id)
        self._connection.execute("UPDATE wallets SET xp = xp + ? WHERE user_id = ?", (float(amount), user_id))
        self._connection.commit()

    def reward_once(self, user_id: str, claim: str, amount: float) -> bool:
        cursor = self._connection.cursor()
        cursor.execute("BEGIN IMMEDIATE")
        try:
            result = cursor.execute(
                "INSERT OR IGNORE INTO reward_claims (user_id, claim, claimed_at) VALUES (?, ?, datetime('now'))",
                (user_id, claim),
            )
            if result.rowcount == 0:
                self._connection.rollback()
                return False
            cursor.execute(
                "INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?, 0, 0, 3)",
                (user_id,),
            )
            cursor.execute(
                "UPDATE wallets SET coins = coins + ? WHERE user_id = ?",
                (float(amount), user_id),
            )
            self._connection.commit()
            return True
        except Exception:
            self._connection.rollback()
            raise

    def daily_reward(self, user_id: str, amount: float) -> bool:
        row = self._connection.execute("SELECT date('now') AS today").fetchone()
        today = str(row["today"]) if row is not None else ""
        return self.reward_once(user_id, f"daily:{today}", amount)

    def buy(self, user_id: str, item: str, price: float) -> bool:
        cursor = self._connection.cursor()
        cursor.execute("BEGIN IMMEDIATE")
        try:
            cursor.execute(
                "INSERT OR IGNORE INTO wallets (user_id, coins, xp, lives) VALUES (?, 0, 0, 3)",
                (user_id,),
            )
            result = cursor.execute(
                "UPDATE wallets SET coins = coins - ? WHERE user_id = ? AND coins >= ?",
                (float(price), user_id, float(price)),
            )
            if price < 0 or result.rowcount == 0:
                self._connection.rollback()
                return False
            cursor.execute(
                "INSERT INTO inventory (user_id, item, quantity) VALUES (?, ?, 1) "
                "ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + 1",
                (user_id, item),
            )
            cursor.execute(
                "INSERT INTO orders (user_id, item, price, status, created_at) "
                "VALUES (?, ?, ?, 'paid', datetime('now'))",
                (user_id, item, float(price)),
            )
            self._connection.commit()
            return True
        except Exception:
            self._connection.rollback()
            raise

    def inventory_add(self, user_id: str, item: str, quantity: float) -> None:
        if quantity <= 0:
            return
        self._connection.execute(
            "INSERT INTO inventory (user_id, item, quantity) VALUES (?, ?, ?) "
            "ON CONFLICT(user_id, item) DO UPDATE SET quantity = quantity + excluded.quantity",
            (user_id, item, float(quantity)),
        )
        self._connection.commit()

    def inventory_remove(self, user_id: str, item: str, quantity: float) -> bool:
        if quantity <= 0:
            return False
        cursor = self._connection.execute(
            "UPDATE inventory SET quantity = quantity - ? "
            "WHERE user_id = ? AND item = ? AND quantity >= ?",
            (float(quantity), user_id, item, float(quantity)),
        )
        self._connection.commit()
        return cursor.rowcount > 0

    def inventory_count(self, user_id: str, item: str) -> float:
        row = self._connection.execute(
            "SELECT quantity FROM inventory WHERE user_id = ? AND item = ?",
            (user_id, item),
        ).fetchone()
        return float(row["quantity"]) if row is not None else 0.0

    def sales_report(self) -> str:
        row = self._connection.execute(
            "SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS revenue, "
            "COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid FROM orders"
        ).fetchone()
        if row is None:
            return "orders=0, revenue=0, paid=0"
        return f"orders={int(row['orders'])}, revenue={self._format_number(float(row['revenue']))}, paid={int(row['paid'])}"

    def admin_summary(self) -> dict:
        try:
            row = self._connection.execute(
                "SELECT COUNT(*) AS orders, COALESCE(SUM(price), 0) AS revenue, "
                "COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid FROM orders"
            ).fetchone()
            if row is None:
                return {"orders": 0, "revenue": 0.0, "paid": 0}
            return {"orders": int(row["orders"]), "revenue": float(row["revenue"]), "paid": int(row["paid"])}
        except Exception:
            return {"orders": 0, "revenue": 0.0, "paid": 0}

    def backup_snapshot(self) -> dict:
        snapshot: dict = {}
        try:
            tables = self._connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
            ).fetchall()
            for table in tables:
                name = str(table["name"])
                quoted = name.replace('"', '""')
                rows = self._connection.execute(f'SELECT * FROM "{quoted}"').fetchall()
                snapshot[name] = [dict(row) for row in rows]
        except Exception:
            return {}
        return snapshot

    def last_receipt(self, user_id: str) -> str:
        row = self._connection.execute(
            "SELECT id, item, price FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1",
            (user_id,),
        ).fetchone()
        if row is None:
            return ""
        return f"Order #{int(row['id'])}: {row['item']} x1 = {self._format_number(float(row['price']))} coins"

    def last_payment_status(self, user_id: str) -> str:
        row = self._connection.execute(
            "SELECT status FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 1",
            (user_id,),
        ).fetchone()
        return str(row["status"]) if row is not None else "none"

    def set_payment_status(self, user_id: str, status: str) -> None:
        self._connection.execute(
            "UPDATE orders SET status = ? WHERE id = (SELECT MAX(id) FROM orders WHERE user_id = ?)",
            (status, user_id),
        )
        self._connection.commit()


