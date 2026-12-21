import type {
  DatabaseColumn,
  DatabaseColumnType,
  DatabaseEngine,
  DatabaseMigration,
  DatabaseRelation,
  DatabaseTable,
  MigrationOp,
  ProjectDatabase,
} from "../ir/types";

export const DATABASE_ENGINES: readonly DatabaseEngine[] = ["sqlite", "postgres", "mysql"];
export const DATABASE_COLUMN_TYPES: readonly DatabaseColumnType[] = [
  "text",
  "integer",
  "real",
  "boolean",
  "datetime",
];

let idCounter = 0;

function makeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

export function emptyDatabase(): ProjectDatabase {
  return {
    engine: "sqlite",
    schemaVersion: 0,
    tables: [],
    relations: [],
    migrations: [],
    sampleData: {},
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeColumn(raw: unknown): DatabaseColumn {
  if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.name !== "string") {
    throw new Error("Invalid database column");
  }
  const type = raw.type;
  if (typeof type !== "string" || !(DATABASE_COLUMN_TYPES as readonly string[]).includes(type)) {
    throw new Error("Invalid database column type");
  }
  const column: DatabaseColumn = { id: raw.id, name: raw.name, type: type as DatabaseColumnType };
  if (raw.primaryKey === true) {
    column.primaryKey = true;
  }
  if (raw.unique === true) {
    column.unique = true;
  }
  if (isRecord(raw.references)) {
    const table = raw.references.table;
    const referencedColumn = raw.references.column;
    if (typeof table !== "string" || typeof referencedColumn !== "string") {
      throw new Error("Invalid column reference");
    }
    column.references = { table, column: referencedColumn };
  }
  return column;
}

function normalizeTable(raw: unknown): DatabaseTable {
  if (
    !isRecord(raw) ||
    typeof raw.id !== "string" ||
    typeof raw.name !== "string" ||
    !Array.isArray(raw.columns)
  ) {
    throw new Error("Invalid database table");
  }
  return {
    id: raw.id,
    name: raw.name,
    columns: raw.columns.map(normalizeColumn),
  };
}

function normalizeRelation(raw: unknown): DatabaseRelation {
  if (
    !isRecord(raw) ||
    typeof raw.id !== "string" ||
    typeof raw.fromTable !== "string" ||
    typeof raw.toTable !== "string" ||
    (raw.kind !== "one_to_many" && raw.kind !== "many_to_many")
  ) {
    throw new Error("Invalid database relation");
  }
  const relation: DatabaseRelation = {
    id: raw.id,
    kind: raw.kind,
    fromTable: raw.fromTable,
    toTable: raw.toTable,
  };
  if (typeof raw.junctionTable === "string") {
    relation.junctionTable = raw.junctionTable;
  }
  return relation;
}

function normalizeOp(raw: unknown): MigrationOp {
  if (!isRecord(raw) || typeof raw.kind !== "string") {
    throw new Error("Invalid migration op");
  }
  switch (raw.kind) {
    case "create_table":
      return { kind: "create_table", table: normalizeTable(raw.table) };
    case "add_column":
      if (typeof raw.table_name !== "string") {
        throw new Error("Invalid migration op");
      }
      return {
        kind: "add_column",
        table_name: raw.table_name,
        column: normalizeColumn(raw.column),
      };
    case "rename_column":
      if (
        typeof raw.table_name !== "string" ||
        typeof raw.from !== "string" ||
        typeof raw.to !== "string"
      ) {
        throw new Error("Invalid migration op");
      }
      return {
        kind: "rename_column",
        table_name: raw.table_name,
        from: raw.from,
        to: raw.to,
      };
    case "rename_table":
      if (typeof raw.from !== "string" || typeof raw.to !== "string") {
        throw new Error("Invalid migration op");
      }
      return { kind: "rename_table", from: raw.from, to: raw.to };
    case "drop_column":
      if (typeof raw.table_name !== "string" || typeof raw.column_name !== "string") {
        throw new Error("Invalid migration op");
      }
      return {
        kind: "drop_column",
        table_name: raw.table_name,
        column_name: raw.column_name,
      };
    case "drop_table":
      if (typeof raw.table_name !== "string") {
        throw new Error("Invalid migration op");
      }
      return { kind: "drop_table", table_name: raw.table_name };
    default:
      throw new Error("Unknown migration op");
  }
}

function normalizeMigration(raw: unknown): DatabaseMigration {
  if (
    !isRecord(raw) ||
    typeof raw.id !== "string" ||
    typeof raw.version !== "number" ||
    typeof raw.createdAt !== "string" ||
    typeof raw.description !== "string" ||
    !Array.isArray(raw.ops)
  ) {
    throw new Error("Invalid database migration");
  }
  const migration: DatabaseMigration = {
    id: raw.id,
    version: raw.version,
    createdAt: raw.createdAt,
    description: raw.description,
    ops: raw.ops.map(normalizeOp),
  };
  if (Array.isArray(raw.rollback)) {
    migration.rollback = raw.rollback.map(normalizeOp);
  }
  if (typeof raw.rollbackSafe === "boolean") {
    migration.rollbackSafe = raw.rollbackSafe;
  }
  return migration;
}

export function normalizeProjectDatabase(raw: unknown): ProjectDatabase {
  if (!isRecord(raw)) {
    throw new Error("Database must be an object");
  }
  const engine = raw.engine;
  if (typeof engine !== "string" || !(DATABASE_ENGINES as readonly string[]).includes(engine)) {
    throw new Error("Invalid database engine");
  }
  if (
    typeof raw.schemaVersion !== "number" ||
    !Number.isInteger(raw.schemaVersion) ||
    raw.schemaVersion < 0
  ) {
    throw new Error("Invalid database schema version");
  }
  if (
    !Array.isArray(raw.tables) ||
    !Array.isArray(raw.relations) ||
    !Array.isArray(raw.migrations)
  ) {
    throw new Error("Invalid database collections");
  }
  const sampleData: Record<string, Array<Record<string, string>>> = {};
  if (raw.sampleData !== undefined) {
    if (!isRecord(raw.sampleData)) {
      throw new Error("Invalid sample data");
    }
    for (const [tableName, rows] of Object.entries(raw.sampleData)) {
      if (!Array.isArray(rows)) {
        throw new Error("Invalid sample rows");
      }
      sampleData[tableName] = rows.map((row) => {
        if (!isRecord(row)) {
          throw new Error("Invalid sample row");
        }
        const normalized: Record<string, string> = {};
        for (const [key, value] of Object.entries(row)) {
          normalized[key] = typeof value === "string" ? value : String(value ?? "");
        }
        return normalized;
      });
    }
  }
  return {
    engine: engine as DatabaseEngine,
    schemaVersion: raw.schemaVersion,
    tables: raw.tables.map(normalizeTable),
    relations: raw.relations.map(normalizeRelation),
    migrations: raw.migrations.map(normalizeMigration),
    sampleData,
  };
}

export function cloneDatabase(database: ProjectDatabase): ProjectDatabase {
  return JSON.parse(JSON.stringify(database)) as ProjectDatabase;
}

export interface DatabaseIssue {
  code: string;
  detail?: string;
}

const IDENTIFIER = /^[a-z][a-z0-9_]*$/;

export function validateDatabase(database: ProjectDatabase): DatabaseIssue[] {
  const issues: DatabaseIssue[] = [];
  if (!DATABASE_ENGINES.includes(database.engine)) {
    issues.push({ code: "db.invalid_engine" });
  }
  const tableNames = new Set<string>();
  const tableByName = new Map(database.tables.map((table) => [table.name, table]));
  for (const table of database.tables) {
    if (!IDENTIFIER.test(table.name)) {
      issues.push({ code: "db.invalid_identifier", detail: table.name });
    }
    if (tableNames.has(table.name)) {
      issues.push({ code: "db.duplicate_table", detail: table.name });
    }
    tableNames.add(table.name);
    if (table.columns.length === 0) {
      issues.push({ code: "db.empty_columns", detail: table.name });
    }
    const columnNames = new Set<string>();
    let primaryKeys = 0;
    for (const column of table.columns) {
      if (!IDENTIFIER.test(column.name)) {
        issues.push({ code: "db.invalid_identifier", detail: column.name });
      }
      if (columnNames.has(column.name)) {
        issues.push({ code: "db.duplicate_column", detail: column.name });
      }
      columnNames.add(column.name);
      if (!DATABASE_COLUMN_TYPES.includes(column.type)) {
        issues.push({ code: "db.invalid_type", detail: column.name });
      }
      if (column.primaryKey) {
        primaryKeys += 1;
      }
      if (column.references) {
        const target = tableByName.get(column.references.table);
        if (!target || !target.columns.some((item) => item.name === column.references?.column)) {
          issues.push({ code: "db.invalid_reference", detail: column.name });
        }
      }
    }
    if (primaryKeys > 1) {
      issues.push({ code: "db.multiple_primary_keys", detail: table.name });
    }
  }
  for (const relation of database.relations) {
    if (
      !tableByName.has(relation.fromTable) ||
      !tableByName.has(relation.toTable) ||
      (relation.junctionTable !== undefined && !tableByName.has(relation.junctionTable))
    ) {
      issues.push({ code: "db.invalid_relation", detail: relation.id });
    }
  }
  return issues;
}

export function createDraftTable(existing: readonly DatabaseTable[], name?: string): DatabaseTable {
  const used = new Set(existing.map((table) => table.name));
  let index = existing.length + 1;
  let candidate = name?.trim() || `table_${index}`;
  while (used.has(candidate)) {
    index += 1;
    candidate = name?.trim() ? `${name.trim()}_${index}` : `table_${index}`;
  }
  return {
    id: makeId("table"),
    name: candidate,
    columns: [
      { id: makeId("col"), name: "id", type: "text", primaryKey: true },
      { id: makeId("col"), name: "name", type: "text" },
    ],
  };
}

export function createDraftColumn(existing: readonly DatabaseColumn[]): DatabaseColumn {
  const used = new Set(existing.map((column) => column.name));
  let index = existing.length + 1;
  let candidate = `column_${index}`;
  while (used.has(candidate)) {
    index += 1;
    candidate = `column_${index}`;
  }
  return { id: makeId("col"), name: candidate, type: "text" };
}

function cloneTable(table: DatabaseTable): DatabaseTable {
  return JSON.parse(JSON.stringify(table)) as DatabaseTable;
}

function cloneColumn(column: DatabaseColumn): DatabaseColumn {
  return JSON.parse(JSON.stringify(column)) as DatabaseColumn;
}

export function diffSchema(
  previousTables: readonly DatabaseTable[],
  nextTables: readonly DatabaseTable[],
): MigrationOp[] {
  const ops: MigrationOp[] = [];
  const oldById = new Map(previousTables.map((table) => [table.id, table]));
  const newById = new Map(nextTables.map((table) => [table.id, table]));
  for (const table of nextTables) {
    if (!oldById.has(table.id)) {
      ops.push({ kind: "create_table", table: cloneTable(table) });
    }
  }
  for (const table of previousTables) {
    if (!newById.has(table.id)) {
      ops.push({ kind: "drop_table", table_name: table.name });
    }
  }
  for (const table of nextTables) {
    const oldTable = oldById.get(table.id);
    if (!oldTable) {
      continue;
    }
    if (oldTable.name !== table.name) {
      ops.push({ kind: "rename_table", from: oldTable.name, to: table.name });
    }
    const oldColumns = new Map(oldTable.columns.map((column) => [column.id, column]));
    const newColumns = new Map(table.columns.map((column) => [column.id, column]));
    for (const column of table.columns) {
      const oldColumn = oldColumns.get(column.id);
      if (!oldColumn) {
        ops.push({ kind: "add_column", table_name: table.name, column: cloneColumn(column) });
      } else if (oldColumn.name !== column.name) {
        ops.push({
          kind: "rename_column",
          table_name: table.name,
          from: oldColumn.name,
          to: column.name,
        });
      }
    }
    for (const column of oldTable.columns) {
      if (!newColumns.has(column.id)) {
        ops.push({
          kind: "drop_column",
          table_name: table.name,
          column_name: column.name,
        });
      }
    }
  }
  return ops;
}

export function invertMigrationOps(ops: readonly MigrationOp[]): MigrationOp[] | null {
  const inverted: MigrationOp[] = [];
  for (const op of [...ops].reverse()) {
    switch (op.kind) {
      case "create_table":
        inverted.push({ kind: "drop_table", table_name: op.table.name });
        break;
      case "add_column":
        inverted.push({
          kind: "drop_column",
          table_name: op.table_name,
          column_name: op.column.name,
        });
        break;
      case "rename_column":
        inverted.push({
          kind: "rename_column",
          table_name: op.table_name,
          from: op.to,
          to: op.from,
        });
        break;
      case "rename_table":
        inverted.push({ kind: "rename_table", from: op.to, to: op.from });
        break;
      case "drop_column":
      case "drop_table":
        return null;
    }
  }
  return inverted;
}

export function migrationIsRollbackSafe(ops: readonly MigrationOp[]): boolean {
  return invertMigrationOps(ops) !== null;
}

export interface SchemaChangeResult {
  database: ProjectDatabase;
  migration?: DatabaseMigration;
}

export function applySchemaChange(
  current: ProjectDatabase,
  next: {
    tables: DatabaseTable[];
    relations?: DatabaseRelation[];
    engine?: DatabaseEngine;
    sampleData?: ProjectDatabase["sampleData"];
  },
  description: string,
  now = new Date().toISOString(),
): SchemaChangeResult {
  const base = cloneDatabase(current);
  base.engine = next.engine ?? base.engine;
  const nextTables = next.tables.map(cloneTable);
  const nextRelations = (next.relations ?? base.relations).map((relation) => ({ ...relation }));
  const nextSampleData = next.sampleData
    ? (JSON.parse(JSON.stringify(next.sampleData)) as ProjectDatabase["sampleData"])
    : base.sampleData;
  const ops = diffSchema(current.tables, nextTables);
  if (ops.length === 0) {
    base.tables = nextTables;
    base.relations = nextRelations;
    base.sampleData = nextSampleData;
    return { database: base };
  }
  const version = base.schemaVersion + 1;
  const rollback = invertMigrationOps(ops);
  const migration: DatabaseMigration = {
    id: `mig-${version}`,
    version,
    createdAt: now,
    description: description.trim() || "Update schema",
    ops,
    ...(rollback ? { rollback, rollbackSafe: true } : { rollbackSafe: false }),
  };
  base.schemaVersion = version;
  base.tables = nextTables;
  base.relations = nextRelations;
  base.migrations.push(migration);
  const migratedSampleData: ProjectDatabase["sampleData"] = JSON.parse(
    JSON.stringify(nextSampleData),
  ) as ProjectDatabase["sampleData"];
  for (const op of ops) {
    if (op.kind === "rename_table" && migratedSampleData[op.from]) {
      migratedSampleData[op.to] = (migratedSampleData[op.to] ?? []).concat(
        migratedSampleData[op.from] ?? [],
      );
      delete migratedSampleData[op.from];
    } else if (op.kind === "rename_column") {
      for (const rows of Object.values(migratedSampleData)) {
        for (const row of rows) {
          if (Object.prototype.hasOwnProperty.call(row, op.from)) {
            row[op.to] = row[op.from] ?? "";
            delete row[op.from];
          }
        }
      }
    }
  }
  base.sampleData = migratedSampleData;
  const validNames = new Set(nextTables.map((table) => table.name));
  for (const key of Object.keys(base.sampleData)) {
    if (!validNames.has(key)) {
      delete base.sampleData[key];
    }
  }
  return { database: base, migration };
}

function findPrimaryKey(table: DatabaseTable): DatabaseColumn | null {
  return table.columns.find((column) => column.primaryKey) ?? table.columns[0] ?? null;
}

export function addOneToManyRelation(
  current: ProjectDatabase,
  fromTableId: string,
  toTableId: string,
  now = new Date().toISOString(),
): SchemaChangeResult {
  const parent = current.tables.find((table) => table.id === fromTableId);
  const child = current.tables.find((table) => table.id === toTableId);
  if (!parent || !child) {
    return { database: current };
  }
  const primary = findPrimaryKey(parent);
  if (!primary) {
    return { database: current };
  }
  const baseName = `${parent.name}_id`;
  const columns = child.columns.map(cloneColumn);
  let columnName = baseName;
  let suffix = 2;
  while (columns.some((column) => column.name === columnName)) {
    columnName = `${baseName}_${suffix}`;
    suffix += 1;
  }
  columns.push({
    id: makeId("col"),
    name: columnName,
    type: primary.type,
    references: { table: parent.name, column: primary.name },
  });
  const tables = current.tables.map((table) =>
    table.id === child.id ? { ...table, columns } : cloneTable(table),
  );
  const relations: DatabaseRelation[] = [
    ...current.relations,
    {
      id: makeId("rel"),
      kind: "one_to_many",
      fromTable: parent.name,
      toTable: child.name,
    },
  ];
  return applySchemaChange(
    current,
    { tables, relations },
    `One-to-many: ${parent.name} → ${child.name}`,
    now,
  );
}

export function addManyToManyRelation(
  current: ProjectDatabase,
  firstTableId: string,
  secondTableId: string,
  now = new Date().toISOString(),
): SchemaChangeResult {
  const first = current.tables.find((table) => table.id === firstTableId);
  const second = current.tables.find((table) => table.id === secondTableId);
  if (!first || !second || first.id === second.id) {
    return { database: current };
  }
  const firstKey = findPrimaryKey(first);
  const secondKey = findPrimaryKey(second);
  if (!firstKey || !secondKey) {
    return { database: current };
  }
  const used = new Set(current.tables.map((table) => table.name));
  let junctionName = `${first.name}_${second.name}`;
  let suffix = 2;
  while (used.has(junctionName)) {
    junctionName = `${first.name}_${second.name}_${suffix}`;
    suffix += 1;
  }
  const junction: DatabaseTable = {
    id: makeId("table"),
    name: junctionName,
    columns: [
      { id: makeId("col"), name: "id", type: "text", primaryKey: true },
      {
        id: makeId("col"),
        name: `${first.name}_id`,
        type: firstKey.type,
        references: { table: first.name, column: firstKey.name },
      },
      {
        id: makeId("col"),
        name: `${second.name}_id`,
        type: secondKey.type,
        references: { table: second.name, column: secondKey.name },
      },
    ],
  };
  const tables = [...current.tables.map(cloneTable), junction];
  const relations: DatabaseRelation[] = [
    ...current.relations,
    {
      id: makeId("rel"),
      kind: "many_to_many",
      fromTable: first.name,
      toTable: second.name,
      junctionTable: junction.name,
    },
  ];
  return applySchemaChange(
    current,
    { tables, relations },
    `Many-to-many: ${first.name} ↔ ${second.name}`,
    now,
  );
}

export function sampleRows(
  database: ProjectDatabase,
  tableName: string,
): Array<Record<string, string>> {
  return database.sampleData[tableName] ?? [];
}

export function serializeDatabaseBackup(database: ProjectDatabase): string {
  return JSON.stringify(database, null, 2);
}

export function parseDatabaseBackup(raw: string): ProjectDatabase | null {
  try {
    return normalizeProjectDatabase(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}
