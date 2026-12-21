import type { SocketType } from "@botforge/blocks";

export const IR_VERSION = 1;

export type IrFieldValue = string | number | boolean;

export interface IrBlock {
  id: string;
  type: string;
  fields?: Record<string, IrFieldValue>;
  inputs?: Record<string, string>;
  statements?: Record<string, string>;
  next?: string;
}

export type DatabaseEngine = "sqlite" | "postgres" | "mysql";
export type DatabaseColumnType = "text" | "integer" | "real" | "boolean" | "datetime";

export interface ColumnReference {
  table: string;
  column: string;
}

export interface DatabaseColumn {
  id: string;
  name: string;
  type: DatabaseColumnType;
  primaryKey?: boolean;
  unique?: boolean;
  references?: ColumnReference;
}

export interface DatabaseTable {
  id: string;
  name: string;
  columns: DatabaseColumn[];
}

export interface DatabaseRelation {
  id: string;
  kind: "one_to_many" | "many_to_many";
  fromTable: string;
  toTable: string;
  junctionTable?: string;
}

export type MigrationOp =
  | { kind: "create_table"; table: DatabaseTable }
  | { kind: "add_column"; table_name: string; column: DatabaseColumn }
  | { kind: "rename_column"; table_name: string; from: string; to: string }
  | { kind: "rename_table"; from: string; to: string }
  | { kind: "drop_column"; table_name: string; column_name: string }
  | { kind: "drop_table"; table_name: string };

export interface DatabaseMigration {
  id: string;
  version: number;
  createdAt: string;
  description: string;
  ops: MigrationOp[];
  rollback?: MigrationOp[];
  rollbackSafe?: boolean;
}

export interface ProjectDatabase {
  engine: DatabaseEngine;
  schemaVersion: number;
  tables: DatabaseTable[];
  relations: DatabaseRelation[];
  migrations: DatabaseMigration[];
  sampleData: Record<string, Array<Record<string, string>>>;
}

export interface ProjectMiniApp {
  id: string;
  enabled: boolean;
  title: string;
  heading: string;
  accentColor: string;
  durationSeconds: number;
  pointsPerTap: number;
  openButton: string;
  submitLabel: string;
  leaderboardSize: number;
}

export interface ProjectIr {
  irVersion: number;
  projectId: string;
  name: string;
  database?: ProjectDatabase;
  miniApp?: ProjectMiniApp;
  blocks: IrBlock[];
}

export type DiagnosticSeverity = "error" | "warning";

export interface Diagnostic {
  code: string;
  severity: DiagnosticSeverity;
  blockId?: string;
  input?: string;
  field?: string;
  expected?: string;
  found?: string;
}

export interface ValidationReport {
  valid: boolean;
  diagnostics: Diagnostic[];
}

export interface SchemaInput {
  name: string;
  socket: SocketType;
}

export interface SchemaField {
  name: string;
  kind: "text" | "number" | "dropdown";
  maxLen?: number;
  min?: number;
  max?: number;
  options?: readonly string[];
}

export interface BlockSchema {
  type: string;
  output?: SocketType;
  previousStatement: boolean;
  nextStatement: boolean;
  inputs: readonly SchemaInput[];
  statements: readonly string[];
  fields: readonly SchemaField[];
  isEvent: boolean;
}
