import type { DatabaseEngine, DatabaseRelation, DatabaseTable, ProjectDatabase } from "../ir/types";
import { validateDatabase } from "../database/model";

export interface RelationNode {
  id: string;
  name: string;
  x: number;
  y: number;
  columns: string[];
}

export interface RelationEdge {
  id: string;
  from: string;
  to: string;
  kind: DatabaseRelation["kind"];
  label: string;
}

export function layoutRelationGraph(database: ProjectDatabase): {
  nodes: RelationNode[];
  edges: RelationEdge[];
} {
  const nodes: RelationNode[] = database.tables.map((table, index) => ({
    id: table.id,
    name: table.name,
    x: 40 + (index % 3) * 220,
    y: 40 + Math.floor(index / 3) * 160,
    columns: table.columns.map((column) => column.name),
  }));
  const byName = new Map(database.tables.map((table) => [table.name, table.id]));
  const edges: RelationEdge[] = database.relations.map((relation) => ({
    id: relation.id,
    from: byName.get(relation.fromTable) ?? relation.fromTable,
    to: byName.get(relation.toTable) ?? relation.toTable,
    kind: relation.kind,
    label:
      relation.kind === "one_to_many"
        ? `${relation.fromTable} → ${relation.toTable}`
        : `${relation.fromTable} ↔ ${relation.toTable}`,
  }));
  return { nodes, edges };
}

function quoteIdentifier(name: string, engine: DatabaseEngine): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error(`invalid identifier: ${name}`);
  }
  if (engine === "mysql") return `\`${name}\``;
  return `"${name}"`;
}

export interface SafeQuery {
  sql: string;
  params: string[];
}

/**
 * Builds a parameterized read query. User values never touch the SQL string,
 * so quotes, comments and SQL keywords stay harmless data.
 */
export function buildSafeQuery(
  database: ProjectDatabase,
  tableName: string,
  filters: ReadonlyArray<{ column: string; value: string }>,
  limit = 20,
  engine: DatabaseEngine = database.engine,
): SafeQuery {
  const table = database.tables.find((item) => item.name === tableName);
  if (!table) throw new Error(`unknown table: ${tableName}`);
  const columns = new Set(table.columns.map((column) => column.name));
  const params: string[] = [];
  const where: string[] = [];
  for (const filter of filters) {
    if (!columns.has(filter.column)) throw new Error(`unknown column: ${filter.column}`);
    params.push(filter.value);
    if (engine === "postgres")
      where.push(`${quoteIdentifier(filter.column, engine)} = $${params.length}`);
    else if (engine === "mysql") where.push(`${quoteIdentifier(filter.column, engine)} = ?`);
    else where.push(`${quoteIdentifier(filter.column, engine)} = ?`);
  }
  const safeLimit = Math.min(100, Math.max(1, Math.trunc(limit)));
  const sql = `SELECT * FROM ${quoteIdentifier(table.name, engine)}${
    where.length > 0 ? ` WHERE ${where.join(" AND ")}` : ""
  } LIMIT ${safeLimit}`;
  return { sql, params };
}

export interface DataLossPreview {
  warnings: Array<{ en: string; fa: string }>;
  destructive: boolean;
}

export function previewMigrationDataLoss(
  database: ProjectDatabase,
  ops: ReadonlyArray<{
    kind: string;
    table_name?: string;
    column_name?: string;
    table?: DatabaseTable;
  }>,
): DataLossPreview {
  const warnings: DataLossPreview["warnings"] = [];
  let destructive = false;
  for (const op of ops) {
    if (op.kind === "drop_table" && op.table_name) {
      destructive = true;
      const rows = database.sampleData[op.table_name]?.length ?? 0;
      warnings.push({
        en: `Dropping table ${op.table_name} deletes ${rows} sample rows.`,
        fa: `حذف جدول ${op.table_name} تعداد ${rows} ردیف نمونه را پاک می‌کند.`,
      });
    } else if (op.kind === "drop_column" && op.table_name && op.column_name) {
      destructive = true;
      const rows = database.sampleData[op.table_name]?.length ?? 0;
      warnings.push({
        en: `Dropping column ${op.table_name}.${op.column_name} deletes its values in ${rows} rows.`,
        fa: `حذف ستون ${op.table_name}.${op.column_name} مقدارهایش را در ${rows} ردیف پاک می‌کند.`,
      });
    } else if (op.kind === "rename_column" && op.table_name) {
      warnings.push({
        en: `Column rename in ${op.table_name} keeps the data.`,
        fa: `تغییر نام ستون در ${op.table_name} داده‌ها را نگه می‌دارد.`,
      });
    }
  }
  return { warnings, destructive };
}

export function validateSeedData(
  database: ProjectDatabase,
  tableName: string,
  row: Record<string, string>,
): { ok: boolean; errors: Array<{ en: string; fa: string }> } {
  const table = database.tables.find((item) => item.name === tableName);
  if (!table) {
    return { ok: false, errors: [{ en: "Pick a table first.", fa: "اول یک جدول انتخاب کن." }] };
  }
  const columns = new Map(table.columns.map((column) => [column.name, column]));
  const errors: Array<{ en: string; fa: string }> = [];
  for (const key of Object.keys(row)) {
    const column = columns.get(key);
    if (!column) {
      errors.push({ en: `Unknown column ${key}.`, fa: `ستون ناشناس ${key}.` });
      continue;
    }
    if (column.type === "integer" || column.type === "real") {
      if (row[key]!.trim().length > 0 && !Number.isFinite(Number(row[key]))) {
        errors.push({ en: `${key} needs a number.`, fa: `${key} به عدد نیاز دارد.` });
      }
    }
    if (
      column.type === "boolean" &&
      !["", "true", "false", "0", "1"].includes(row[key]!.trim().toLowerCase())
    ) {
      errors.push({ en: `${key} needs true or false.`, fa: `${key} به true یا false نیاز دارد.` });
    }
  }
  return { ok: errors.length === 0, errors };
}

export function checkDatabaseIntegrity(database: ProjectDatabase): string[] {
  return validateDatabase(database).map((issue) =>
    issue.detail ? `${issue.code}:${issue.detail}` : issue.code,
  );
}
