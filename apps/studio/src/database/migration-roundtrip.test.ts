import { describe, expect, it } from "vitest";

import type { DatabaseTable, ProjectDatabase } from "../ir/types";
import { applySchemaChange, diffSchema, emptyDatabase, normalizeProjectDatabase } from "./model";
import {
  analyzeOps,
  describeOp,
  generateSeedSql,
  migrationHistory,
  previewPendingDiff,
  rollbackLastMigration,
} from "./migration-designer";

function table(id: string, name: string, columns: DatabaseTable["columns"]): DatabaseTable {
  return { id, name, columns };
}

const players = table("t1", "players", [
  { id: "c1", name: "id", type: "text", primaryKey: true },
  { id: "c2", name: "name", type: "text" },
]);

describe("stage 26 migration designer and SQLite/PostgreSQL/MySQL round-trips", () => {
  it("creates safe migrations with rollback ops, seed SQL and rollback round-trip", () => {
    const base = emptyDatabase();
    const created = applySchemaChange(
      base,
      { tables: [players], sampleData: { players: [{ id: "p1", name: "Mina" }] } },
      "Create players",
      "2026-12-21T10:00:00.000Z",
    );
    expect(created.migration?.ops).toHaveLength(1);
    expect(created.migration?.rollbackSafe).toBe(true);
    expect(created.migration?.rollback).toEqual([{ kind: "drop_table", table_name: "players" }]);
    expect(created.database.schemaVersion).toBe(1);

    const withColumn = applySchemaChange(
      created.database,
      {
        tables: [
          table("t1", "players", [
            ...players.columns,
            { id: "c3", name: "score", type: "integer" },
          ]),
        ],
      },
      "Add score",
      "2026-12-21T10:01:00.000Z",
    );
    expect(withColumn.migration?.rollback).toEqual([
      { kind: "drop_column", table_name: "players", column_name: "score" },
    ]);
    const rolledBack = rollbackLastMigration(withColumn.database);
    expect(rolledBack.rolledBack?.version).toBe(2);
    expect(rolledBack.database.schemaVersion).toBe(1);
    expect(rolledBack.database.tables[0]?.columns.map((column) => column.name)).toEqual([
      "id",
      "name",
    ]);
    expect(rolledBack.database.sampleData.players?.[0]?.name).toBe("Mina");

    const renamed = applySchemaChange(
      withColumn.database,
      {
        tables: [table("t1", "customers", withColumn.database.tables[0]!.columns)],
      },
      "Rename table",
      "2026-12-21T10:02:00.000Z",
    );
    const renameBack = rollbackLastMigration(renamed.database);
    expect(renameBack.database.tables[0]?.name).toBe("players");
    expect(renameBack.database.sampleData.players?.[0]?.name).toBe("Mina");
  });

  it("blocks unsafe rollback for destructive drops and explains pending diffs", () => {
    const created = applySchemaChange(emptyDatabase(), { tables: [players] }, "Create players");
    const dropped = applySchemaChange(created.database, { tables: [] }, "Drop players");
    expect(dropped.migration?.rollbackSafe).toBe(false);
    expect(rollbackLastMigration(dropped.database)).toEqual({
      database: dropped.database,
      reason: "unsafe",
    });
    const pendingOps = diffSchema(created.database.tables, dropped.database.tables);
    const pending = previewPendingDiff(
      created.database.tables,
      dropped.database.tables,
      pendingOps,
    );
    expect(pending.analysis.destructive).toBe(true);
    expect(pending.analysis.safe).toBe(false);
    expect(pending.changes).toEqual(["drop players"]);
    expect(analyzeOps(pendingOps).warnings[0]).toBe("db.rollbackUnsafeDropTable:players");
    expect(describeOp({ kind: "rename_column", table_name: "t", from: "a", to: "b" })).toBe(
      "rename t.a → b",
    );
    expect(rollbackLastMigration({ ...emptyDatabase(), migrations: [] })).toMatchObject({
      reason: "no-migration",
    });
    const history = migrationHistory(dropped.database);
    expect(history[0]).toMatchObject({ version: 2, safe: false, changes: ["drop players"] });
  });

  it("generates dialect-correct seed SQL and validates MySQL projects", () => {
    const database: ProjectDatabase = normalizeProjectDatabase({
      engine: "mysql",
      schemaVersion: 1,
      tables: [players],
      relations: [],
      migrations: [],
      sampleData: { players: [{ id: "p1", name: "O'Neil \\ Co" }] },
    });
    expect(database.engine).toBe("mysql");
    const sqlite = generateSeedSql(database, "sqlite");
    const postgres = generateSeedSql(database, "postgres");
    const mysql = generateSeedSql(database, "mysql");
    expect(sqlite).toContain('"players"');
    expect(postgres).toContain("'O''Neil \\ Co'");
    expect(mysql).toContain("`players`");
    expect(mysql).toContain("'O''Neil \\\\ Co'");
    expect(generateSeedSql({ ...database, sampleData: {} })).toBe("");
    const renamed = rollbackLastMigration({
      ...database,
      migrations: [
        {
          id: "mig-1",
          version: 1,
          createdAt: "now",
          description: "rename",
          ops: [{ kind: "rename_table", from: "players", to: "customers" }],
          rollback: [{ kind: "rename_table", from: "customers", to: "players" }],
          rollbackSafe: true,
        },
      ],
    });
    expect(renamed.database.tables[0]?.name).toBe("players");
  });
});
