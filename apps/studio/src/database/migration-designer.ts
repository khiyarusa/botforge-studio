import type {
  DatabaseEngine,
  DatabaseMigration,
  DatabaseTable,
  MigrationOp,
  ProjectDatabase,
} from "../ir/types";
import { cloneDatabase, invertMigrationOps } from "./model";

export interface MigrationAnalysis {
  ops: MigrationOp[];
  safe: boolean;
  destructive: boolean;
  counts: Record<string, number>;
  warnings: string[];
}

export function analyzeOps(ops: readonly MigrationOp[]): MigrationAnalysis {
  const counts: Record<string, number> = {};
  const warnings: string[] = [];
  let destructive = false;
  for (const op of ops) {
    counts[op.kind] = (counts[op.kind] ?? 0) + 1;
    if (op.kind === "drop_table" || op.kind === "drop_column") {
      destructive = true;
      warnings.push(
        op.kind === "drop_table"
          ? `db.rollbackUnsafeDropTable:${op.table_name}`
          : `db.rollbackUnsafeDropColumn:${op.table_name}.${op.column_name}`,
      );
    }
  }
  return { ops: [...ops], safe: invertMigrationOps(ops) !== null, destructive, counts, warnings };
}

export function describeOp(op: MigrationOp): string {
  switch (op.kind) {
    case "create_table":
      return `create ${op.table.name}`;
    case "add_column":
      return `add ${op.table_name}.${op.column.name}`;
    case "rename_column":
      return `rename ${op.table_name}.${op.from} → ${op.to}`;
    case "rename_table":
      return `rename ${op.from} → ${op.to}`;
    case "drop_column":
      return `drop ${op.table_name}.${op.column_name}`;
    case "drop_table":
      return `drop ${op.table_name}`;
  }
}

export function rollbackLastMigration(database: ProjectDatabase): {
  database: ProjectDatabase;
  rolledBack?: DatabaseMigration;
  reason?: "no-migration" | "unsafe";
} {
  const last = database.migrations[database.migrations.length - 1];
  if (!last) {
    return { database, reason: "no-migration" };
  }
  const rollback = last.rollback ?? invertMigrationOps(last.ops);
  if (!rollback) {
    return { database, reason: "unsafe" };
  }
  const next = cloneDatabase(database);
  next.migrations = next.migrations.slice(0, -1);
  next.schemaVersion = Math.max(0, next.schemaVersion - 1);
  for (const op of rollback) {
    switch (op.kind) {
      case "drop_table":
        next.tables = next.tables.filter((table) => table.name !== op.table_name);
        next.relations = next.relations.filter(
          (relation) =>
            relation.fromTable !== op.table_name &&
            relation.toTable !== op.table_name &&
            relation.junctionTable !== op.table_name,
        );
        delete next.sampleData[op.table_name];
        break;
      case "drop_column":
        next.tables = next.tables.map((table) =>
          table.name === op.table_name
            ? {
                ...table,
                columns: table.columns.filter((column) => column.name !== op.column_name),
              }
            : table,
        );
        break;
      case "rename_column":
        next.tables = next.tables.map((table) =>
          table.name === op.table_name
            ? {
                ...table,
                columns: table.columns.map((column) =>
                  column.name === op.from ? { ...column, name: op.to } : column,
                ),
              }
            : table,
        );
        break;
      case "rename_table": {
        next.tables = next.tables.map((table) =>
          table.name === op.from ? { ...table, name: op.to } : table,
        );
        next.tables = next.tables.map((table) => ({
          ...table,
          columns: table.columns.map((column) =>
            column.references?.table === op.from
              ? { ...column, references: { ...column.references, table: op.to } }
              : column,
          ),
        }));
        next.relations = next.relations.map((relation) => ({
          ...relation,
          fromTable: relation.fromTable === op.from ? op.to : relation.fromTable,
          toTable: relation.toTable === op.from ? op.to : relation.toTable,
          ...(relation.junctionTable === op.from ? { junctionTable: op.to } : {}),
        }));
        const movedRows = next.sampleData[op.from];
        if (movedRows) {
          next.sampleData[op.to] = movedRows;
          delete next.sampleData[op.from];
        }
        break;
      }
      case "create_table":
      case "add_column":
        break;
    }
  }
  return { database: next, rolledBack: last, ...(rollback ? {} : { reason: "unsafe" as const }) };
}

function sqlString(value: string, engine: DatabaseEngine): string {
  const escaped = value.replace(/'/g, "''");
  if (engine === "mysql") {
    return `'${escaped.replace(/\\/g, "\\\\")}'`;
  }
  return `'${escaped}'`;
}

function quoteIdentifier(identifier: string, engine: DatabaseEngine): string {
  if (engine === "mysql") {
    return `\`${identifier.replace(/`/g, "``")}\``;
  }
  return `"${identifier.replace(/"/g, '""')}"`;
}

export function generateSeedSql(database: ProjectDatabase, engine = database.engine): string {
  const statements: string[] = [];
  for (const table of database.tables) {
    const rows = database.sampleData[table.name] ?? [];
    if (rows.length === 0) {
      continue;
    }
    const validColumns = new Set(table.columns.map((column) => column.name));
    for (const row of rows) {
      const columns = Object.keys(row).filter((column) => validColumns.has(column));
      if (columns.length === 0) {
        continue;
      }
      const columnSql = columns.map((column) => quoteIdentifier(column, engine)).join(", ");
      const valuesSql = columns.map((column) => sqlString(row[column] ?? "", engine)).join(", ");
      statements.push(
        `INSERT INTO ${quoteIdentifier(table.name, engine)} (${columnSql}) VALUES (${valuesSql});`,
      );
    }
  }
  return statements.length > 0 ? `${statements.join("\n")}\n` : "";
}

export function migrationHistory(database: ProjectDatabase): Array<{
  version: number;
  description: string;
  safe: boolean;
  changes: string[];
}> {
  return [...database.migrations]
    .sort((a, b) => b.version - a.version)
    .map((migration) => ({
      version: migration.version,
      description: migration.description,
      safe: migration.rollbackSafe ?? invertMigrationOps(migration.ops) !== null,
      changes: migration.ops.map(describeOp),
    }));
}

export function previewPendingDiff(
  appliedTables: readonly DatabaseTable[],
  draftTables: readonly DatabaseTable[],
  ops: readonly MigrationOp[],
): { ops: MigrationOp[]; analysis: MigrationAnalysis; changes: string[] } {
  void appliedTables;
  void draftTables;
  return {
    ops: [...ops],
    analysis: analyzeOps(ops),
    changes: ops.map(describeOp),
  };
}
