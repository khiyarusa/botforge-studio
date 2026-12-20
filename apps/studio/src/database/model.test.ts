import { describe, expect, it } from "vitest";

import {
  addManyToManyRelation,
  addOneToManyRelation,
  applySchemaChange,
  createDraftColumn,
  createDraftTable,
  emptyDatabase,
  normalizeProjectDatabase,
  parseDatabaseBackup,
  serializeDatabaseBackup,
  validateDatabase,
} from "./model";

function databaseWithTables() {
  const first = createDraftTable([], "players");
  first.columns[0]!.name = "id";
  first.columns[1]!.name = "name";
  const second = createDraftTable([first], "matches");
  const result = applySchemaChange(
    emptyDatabase(),
    { tables: [first, second] },
    "Create tables",
    "2026-12-20T00:00:00.000Z",
  );
  return { database: result.database, first, second };
}

describe("database designer model (stage 08)", () => {
  it("creates versioned migrations for schema changes without losing rows", () => {
    const { database, first } = databaseWithTables();
    expect(database.schemaVersion).toBe(1);
    expect(database.migrations).toHaveLength(1);
    expect(database.migrations[0]?.ops.map((op) => op.kind)).toEqual([
      "create_table",
      "create_table",
    ]);

    const withExtra = database.tables.map((table) =>
      table.id === first.id
        ? {
            ...table,
            columns: [...table.columns, createDraftColumn(table.columns)],
          }
        : table,
    );
    const changed = applySchemaChange(
      database,
      { tables: withExtra },
      "Add a column",
      "2026-12-20T00:01:00.000Z",
    );
    expect(changed.database.schemaVersion).toBe(2);
    expect(changed.migration?.ops).toEqual([
      {
        kind: "add_column",
        table_name: "players",
        column: expect.objectContaining({ name: "column_3" }),
      },
    ]);

    const renamed = applySchemaChange(
      changed.database,
      {
        tables: changed.database.tables.map((table) =>
          table.id === first.id ? { ...table, name: "game_players" } : table,
        ),
      },
      "Rename table",
    );
    expect(renamed.migration?.ops).toEqual([
      { kind: "rename_table", from: "players", to: "game_players" },
    ]);
    expect(renamed.database.tables.find((table) => table.id === first.id)?.columns).toHaveLength(3);
  });

  it("adds simple one-to-many and many-to-many relationships", () => {
    const { database, first, second } = databaseWithTables();
    const one = addOneToManyRelation(database, first.id, second.id);
    const child = one.database.tables.find((table) => table.id === second.id);
    expect(child?.columns.some((column) => column.references?.table === "players")).toBe(true);
    expect(one.database.relations.map((relation) => relation.kind)).toContain("one_to_many");

    const many = addManyToManyRelation(one.database, first.id, second.id);
    expect(many.database.relations.map((relation) => relation.kind)).toContain("many_to_many");
    const junction = many.database.tables.find((table) => table.name.includes("players_matches"));
    expect(junction).toBeDefined();
    expect(junction?.columns.map((column) => column.name)).toEqual([
      "id",
      "players_id",
      "matches_id",
    ]);
    expect(many.database.migrations.at(-1)?.ops.some((op) => op.kind === "create_table")).toBe(
      true,
    );
  });

  it("validates names, references and dangerous drop migrations", () => {
    const { database, first } = databaseWithTables();
    expect(validateDatabase(database)).toEqual([]);

    const broken = applySchemaChange(
      database,
      {
        tables: [
          {
            ...first,
            name: "Bad Name",
            columns: [
              { id: "c1", name: "id", type: "text", primaryKey: true },
              {
                id: "c2",
                name: "other",
                type: "text",
                references: { table: "missing", column: "id" },
              },
              { id: "c3", name: "id", type: "text" },
            ],
          },
          database.tables[1]!,
        ],
      },
      "Broken",
    );
    const codes = validateDatabase(broken.database).map((issue) => issue.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        "db.invalid_identifier",
        "db.duplicate_column",
        "db.invalid_reference",
      ]),
    );

    const dropped = applySchemaChange(database, { tables: [first] }, "Drop matches");
    expect(dropped.migration?.ops).toEqual([{ kind: "drop_table", table_name: "matches" }]);
    expect(dropped.database.sampleData.matches).toBeUndefined();
  });

  it("round-trips the database backup and rejects invalid backups", () => {
    const { database, first } = databaseWithTables();
    const withSample = applySchemaChange(
      database,
      {
        tables: database.tables,
        sampleData: { players: [{ id: "p1", name: "Mina" }] },
      },
      "Sample only",
    ).database;
    const raw = serializeDatabaseBackup(withSample);
    const restored = parseDatabaseBackup(raw);
    expect(restored).toEqual(withSample);
    expect(parseDatabaseBackup("{ nope")).toBeNull();
    expect(normalizeProjectDatabase(withSample).tables[0]?.id).toBe(first.id);
  });
});
