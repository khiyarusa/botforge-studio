CREATE TABLE IF NOT EXISTS "wallets" (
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
