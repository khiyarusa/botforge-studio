CREATE TABLE IF NOT EXISTS "data_items" (
    "key" TEXT PRIMARY KEY,
    "value" TEXT NOT NULL DEFAULT '',
    "number" REAL NOT NULL DEFAULT 0
);
