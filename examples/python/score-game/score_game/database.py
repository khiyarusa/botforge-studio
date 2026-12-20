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
        "id": "0001_mig_1",
        "description": "Create players table",
        "sql": "CREATE TABLE IF NOT EXISTS \"players\" (\n    \"id\" TEXT PRIMARY KEY,\n    \"name\" TEXT,\n    \"score\" REAL\n);\n",
    },
    {
        "id": "0002_mig_2",
        "description": "Add player note column",
        "sql": "ALTER TABLE \"players\" ADD COLUMN \"note\" TEXT;\n",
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


