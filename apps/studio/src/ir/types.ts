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

export interface ProjectIr {
  irVersion: number;
  projectId: string;
  name: string;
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
