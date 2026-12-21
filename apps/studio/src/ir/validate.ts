import { getBlockDefinition } from "@botforge/blocks";
import { invoke } from "@tauri-apps/api/core";

import { IrError, migrateIrObject } from "./migrate";
import type {
  BlockSchema,
  Diagnostic,
  DiagnosticSeverity,
  IrBlock,
  ProjectIr,
  SchemaField,
  ValidationReport,
} from "./types";
import { IR_VERSION } from "./types";

function buildSchema(type: string): BlockSchema | undefined {
  const definition = getBlockDefinition(type);
  if (!definition) {
    return undefined;
  }

  const inputs = (definition.parts ?? [])
    .filter((part) => part.kind === "input-value")
    .map((part) => ({ name: part.name, socket: part.socket }));

  const statements = (definition.statementInputs ?? []).map((input) => input.name);

  const fields: SchemaField[] = [];
  for (const part of definition.parts ?? []) {
    if (part.kind === "field-text") {
      fields.push({ name: part.name, kind: "text", maxLen: part.maxLength ?? 120 });
    } else if (part.kind === "field-number") {
      fields.push({
        name: part.name,
        kind: "number",
        min: part.min ?? -1_000_000,
        max: part.max ?? 1_000_000,
      });
    } else if (part.kind === "field-dropdown") {
      fields.push({
        name: part.name,
        kind: "dropdown",
        options: part.options.map((option) => option.value),
      });
    }
  }

  return {
    type,
    output: definition.output,
    previousStatement: definition.previousStatement ?? false,
    nextStatement: definition.nextStatement ?? false,
    inputs,
    statements,
    fields,
    isEvent: definition.category === "events",
  };
}

function makeDiagnostic(
  code: string,
  severity: DiagnosticSeverity,
  details: Partial<Omit<Diagnostic, "code" | "severity">> = {},
): Diagnostic {
  return { code, severity, ...details };
}

function valueKind(value: unknown): string {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "list";
  }
  switch (typeof value) {
    case "boolean":
      return "boolean";
    case "number":
      return "number";
    case "string":
      return "text";
    case "object":
      return "object";
    default:
      return "undefined";
  }
}

function validateFields(block: IrBlock, schema: BlockSchema, diagnostics: Diagnostic[]) {
  const fields = block.fields ?? {};

  for (const field of schema.fields) {
    if (!Object.prototype.hasOwnProperty.call(fields, field.name)) {
      diagnostics.push(
        makeDiagnostic("ir.field_missing", "error", { blockId: block.id, field: field.name }),
      );
      continue;
    }

    const value = fields[field.name];

    if (field.kind === "text") {
      if (typeof value !== "string") {
        diagnostics.push(
          makeDiagnostic("ir.field_not_text", "error", {
            blockId: block.id,
            field: field.name,
            expected: "text",
            found: valueKind(value),
          }),
        );
        continue;
      }
      if (value.trim().length === 0) {
        diagnostics.push(
          makeDiagnostic("ir.field_empty", "error", {
            blockId: block.id,
            field: field.name,
            expected: "text",
          }),
        );
        continue;
      }
      const maxLen = field.maxLen ?? 120;
      const length = Array.from(value).length;
      if (length > maxLen) {
        diagnostics.push(
          makeDiagnostic("ir.field_too_long", "error", {
            blockId: block.id,
            field: field.name,
            expected: String(maxLen),
            found: String(length),
          }),
        );
      }
      if (field.name === "command" && !value.startsWith("/")) {
        diagnostics.push(
          makeDiagnostic("ir.field_invalid_command", "error", {
            blockId: block.id,
            field: field.name,
            expected: "/",
            found: value,
          }),
        );
      }
    } else if (field.kind === "number") {
      let number: number;
      if (typeof value === "number") {
        number = value;
      } else if (typeof value === "string" && value.trim().length > 0) {
        number = Number(value.trim());
      } else {
        number = Number.NaN;
      }
      if (!Number.isFinite(number)) {
        diagnostics.push(
          makeDiagnostic("ir.field_not_number", "error", {
            blockId: block.id,
            field: field.name,
            expected: "number",
            found: valueKind(value),
          }),
        );
        continue;
      }
      const min = field.min ?? -1_000_000;
      const max = field.max ?? 1_000_000;
      if (number < min || number > max) {
        diagnostics.push(
          makeDiagnostic("ir.field_out_of_range", "error", {
            blockId: block.id,
            field: field.name,
            expected: `${min}..${max}`,
            found: String(number),
          }),
        );
      }
    } else {
      const options = field.options ?? [];
      if (typeof value !== "string") {
        diagnostics.push(
          makeDiagnostic("ir.field_invalid_option", "error", {
            blockId: block.id,
            field: field.name,
            expected: options.join(" / "),
            found: valueKind(value),
          }),
        );
      } else if (!options.includes(value)) {
        diagnostics.push(
          makeDiagnostic("ir.field_invalid_option", "error", {
            blockId: block.id,
            field: field.name,
            expected: options.join(" / "),
            found: value,
          }),
        );
      }
    }
  }

  const defined = new Set(schema.fields.map((field) => field.name));
  for (const fieldName of Object.keys(fields).sort()) {
    if (!defined.has(fieldName)) {
      diagnostics.push(
        makeDiagnostic("ir.unexpected_field", "error", {
          blockId: block.id,
          field: fieldName,
        }),
      );
    }
  }
}

function isEnvName(value: string): boolean {
  return /^[A-Z_][A-Z0-9_]*$/.test(value);
}

function validateSecrets(block: IrBlock, diagnostics: Diagnostic[]) {
  const fields = block.fields ?? {};
  for (const fieldName of ["auth_env", "webhook_env"]) {
    const rawEnv = fields[fieldName];
    if (typeof rawEnv === "string") {
      const trimmed = rawEnv.trim();
      if (trimmed !== "none" && !isEnvName(trimmed)) {
        diagnostics.push(
          makeDiagnostic("ir.invalid_env_name", "error", {
            blockId: block.id,
            field: fieldName,
            expected: "ENV_VAR_NAME or none",
            found: trimmed,
          }),
        );
      }
    }
  }
  const headers = fields.headers;
  if (typeof headers === "string") {
    const lower = headers.toLowerCase();
    const secretHeader = [
      "authorization:",
      "x-api-key:",
      "api-key:",
      "x-auth-token:",
      "token:",
      "secret:",
      "bearer ",
    ].some((needle) => lower.includes(needle));
    if (secretHeader) {
      diagnostics.push(
        makeDiagnostic("ir.secret_in_block", "error", {
          blockId: block.id,
          field: "headers",
          expected: "share the env variable name in auth_env instead",
        }),
      );
    }
  }
}

function validateConnections(
  block: IrBlock,
  schema: BlockSchema,
  byId: Map<string, IrBlock>,
  diagnostics: Diagnostic[],
) {
  const inputs = block.inputs ?? {};
  const schemaInputs = new Map(schema.inputs.map((input) => [input.name, input]));

  for (const input of schema.inputs) {
    const targetId = inputs[input.name];
    if (targetId === undefined) {
      diagnostics.push(
        makeDiagnostic("ir.missing_input", "error", {
          blockId: block.id,
          input: input.name,
          expected: input.socket,
        }),
      );
      continue;
    }

    const target = byId.get(targetId);
    if (!target) {
      diagnostics.push(
        makeDiagnostic("ir.missing_block", "error", {
          blockId: block.id,
          input: input.name,
          expected: "block",
          found: targetId,
        }),
      );
      continue;
    }

    const targetSchema = buildSchema(target.type);
    if (!targetSchema) {
      continue;
    }

    if (!targetSchema.output) {
      diagnostics.push(
        makeDiagnostic("ir.wrong_input_type", "error", {
          blockId: block.id,
          input: input.name,
          expected: input.socket,
          found: "none",
        }),
      );
    } else if (targetSchema.output !== input.socket) {
      diagnostics.push(
        makeDiagnostic("ir.wrong_input_type", "error", {
          blockId: block.id,
          input: input.name,
          expected: input.socket,
          found: targetSchema.output,
        }),
      );
    }
  }

  for (const inputName of Object.keys(inputs).sort()) {
    if (!schemaInputs.has(inputName)) {
      diagnostics.push(
        makeDiagnostic("ir.unexpected_input", "error", {
          blockId: block.id,
          input: inputName,
        }),
      );
    }
  }

  const statements = block.statements ?? {};
  for (const statementName of Object.keys(statements).sort()) {
    const targetId = statements[statementName];
    if (targetId === undefined) {
      continue;
    }
    if (!schema.statements.includes(statementName)) {
      diagnostics.push(
        makeDiagnostic("ir.unexpected_statement", "error", {
          blockId: block.id,
          input: statementName,
        }),
      );
      continue;
    }

    const target = byId.get(targetId);
    if (!target) {
      diagnostics.push(
        makeDiagnostic("ir.missing_block", "error", {
          blockId: block.id,
          input: statementName,
          expected: "block",
          found: targetId,
        }),
      );
      continue;
    }

    const targetSchema = buildSchema(target.type);
    if (targetSchema && !targetSchema.previousStatement) {
      diagnostics.push(
        makeDiagnostic("ir.invalid_statement_target", "error", {
          blockId: block.id,
          input: statementName,
          expected: "statement",
          found: target.type,
        }),
      );
    }
  }

  if (block.next !== undefined) {
    if (!schema.nextStatement) {
      diagnostics.push(
        makeDiagnostic("ir.next_not_allowed", "error", {
          blockId: block.id,
          found: block.next,
        }),
      );
    } else {
      const target = byId.get(block.next);
      if (!target) {
        diagnostics.push(
          makeDiagnostic("ir.missing_block", "error", {
            blockId: block.id,
            expected: "block",
            found: block.next,
          }),
        );
      } else {
        const targetSchema = buildSchema(target.type);
        if (targetSchema && !targetSchema.previousStatement) {
          diagnostics.push(
            makeDiagnostic("ir.invalid_next_target", "error", {
              blockId: block.id,
              expected: "statement",
              found: target.type,
            }),
          );
        }
      }
    }
  }
}

function outgoing(block: IrBlock): string[] {
  const result: string[] = [];
  const inputs = block.inputs ?? {};
  for (const key of Object.keys(inputs).sort()) {
    const target = inputs[key];
    if (target !== undefined) {
      result.push(target);
    }
  }
  const statements = block.statements ?? {};
  for (const key of Object.keys(statements).sort()) {
    const target = statements[key];
    if (target !== undefined) {
      result.push(target);
    }
  }
  if (block.next !== undefined) {
    result.push(block.next);
  }
  return result;
}

function detectCycles(blocks: IrBlock[], byId: Map<string, IrBlock>, diagnostics: Diagnostic[]) {
  const state = new Map<string, number>();
  const reported = new Set<string>();

  function visit(id: string) {
    state.set(id, 1);
    const block = byId.get(id);
    if (block) {
      for (const target of outgoing(block)) {
        if (!byId.has(target)) {
          continue;
        }
        const targetState = state.get(target) ?? 0;
        if (targetState === 1) {
          if (!reported.has(target)) {
            reported.add(target);
            diagnostics.push(makeDiagnostic("ir.cycle", "error", { blockId: target }));
          }
        } else if (targetState === 0) {
          visit(target);
        }
      }
    }
    state.set(id, 2);
  }

  for (const block of blocks) {
    if ((state.get(block.id) ?? 0) === 0) {
      visit(block.id);
    }
  }
}

export function validateIr(ir: ProjectIr): ValidationReport {
  const diagnostics: Diagnostic[] = [];

  if (ir.irVersion !== IR_VERSION) {
    diagnostics.push(
      makeDiagnostic("ir.unsupported_version", "error", {
        expected: String(IR_VERSION),
        found: String(ir.irVersion),
      }),
    );
    return { valid: false, diagnostics };
  }

  if (ir.projectId.trim().length === 0) {
    diagnostics.push(
      makeDiagnostic("ir.invalid_project_field", "error", {
        field: "projectId",
        expected: "text",
      }),
    );
  }
  if (ir.name.trim().length === 0) {
    diagnostics.push(
      makeDiagnostic("ir.invalid_project_field", "error", { field: "name", expected: "text" }),
    );
  }

  if (ir.miniApp) {
    const mini = ir.miniApp;
    for (const [field, value, maxLen] of [
      ["title", mini.title, 120],
      ["heading", mini.heading, 200],
      ["openButton", mini.openButton, 40],
      ["submitLabel", mini.submitLabel, 40],
    ] as const) {
      if (value.trim().length === 0) {
        diagnostics.push(makeDiagnostic("ir.field_empty", "error", { field, expected: "text" }));
      } else if (Array.from(value).length > maxLen) {
        diagnostics.push(
          makeDiagnostic("ir.field_too_long", "error", {
            field,
            expected: String(maxLen),
            found: String(Array.from(value).length),
          }),
        );
      }
    }
    if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(mini.accentColor.trim())) {
      diagnostics.push(
        makeDiagnostic("ir.field_invalid_option", "error", {
          field: "accentColor",
          expected: "#RRGGBB",
          found: mini.accentColor,
        }),
      );
    }
    if (mini.durationSeconds < 5 || mini.durationSeconds > 120) {
      diagnostics.push(
        makeDiagnostic("ir.field_out_of_range", "error", {
          field: "durationSeconds",
          expected: "5..120",
          found: String(mini.durationSeconds),
        }),
      );
    }
    if (mini.pointsPerTap < 1 || mini.pointsPerTap > 100) {
      diagnostics.push(
        makeDiagnostic("ir.field_out_of_range", "error", {
          field: "pointsPerTap",
          expected: "1..100",
          found: String(mini.pointsPerTap),
        }),
      );
    }
    if (mini.leaderboardSize < 1 || mini.leaderboardSize > 20) {
      diagnostics.push(
        makeDiagnostic("ir.field_out_of_range", "error", {
          field: "leaderboardSize",
          expected: "1..20",
          found: String(mini.leaderboardSize),
        }),
      );
    }
  }

  const seenIds = new Set<string>();
  const uniqueBlocks: IrBlock[] = [];
  const byId = new Map<string, IrBlock>();

  for (const block of ir.blocks) {
    if (block.id.trim().length === 0) {
      diagnostics.push(makeDiagnostic("ir.empty_block_id", "error", { expected: "id" }));
      continue;
    }
    if (seenIds.has(block.id)) {
      diagnostics.push(
        makeDiagnostic("ir.duplicate_id", "error", {
          blockId: block.id,
          expected: "unique id",
        }),
      );
      continue;
    }
    seenIds.add(block.id);
    byId.set(block.id, block);
    uniqueBlocks.push(block);
  }

  for (const block of uniqueBlocks) {
    const schema = buildSchema(block.type);
    if (!schema) {
      diagnostics.push(
        makeDiagnostic("ir.unknown_type", "error", {
          blockId: block.id,
          found: block.type,
        }),
      );
      continue;
    }
    validateFields(block, schema, diagnostics);
    validateSecrets(block, diagnostics);
    validateConnections(block, schema, byId, diagnostics);
  }

  const parentCounts = new Map<string, number>();
  for (const block of uniqueBlocks) {
    for (const target of outgoing(block)) {
      if (byId.has(target)) {
        parentCounts.set(target, (parentCounts.get(target) ?? 0) + 1);
      }
    }
  }
  for (const target of [...parentCounts.keys()].sort()) {
    const count = parentCounts.get(target) ?? 0;
    if (count > 1) {
      diagnostics.push(
        makeDiagnostic("ir.multiple_parents", "error", {
          blockId: target,
          expected: "1",
          found: String(count),
        }),
      );
    }
  }

  detectCycles(uniqueBlocks, byId, diagnostics);

  const hasEvent = uniqueBlocks.some((block) => buildSchema(block.type)?.isEvent ?? false);
  if (!hasEvent) {
    diagnostics.push(makeDiagnostic("ir.missing_event", "warning"));
  }

  for (const block of uniqueBlocks) {
    const referenced = (parentCounts.get(block.id) ?? 0) > 0;
    if (!referenced) {
      const schema = buildSchema(block.type);
      if (schema && !schema.isEvent) {
        diagnostics.push(makeDiagnostic("ir.disconnected_stack", "warning", { blockId: block.id }));
      }
    }
  }

  return {
    valid: !diagnostics.some((diagnostic) => diagnostic.severity === "error"),
    diagnostics,
  };
}

export function validateIrJson(raw: string): ValidationReport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      valid: false,
      diagnostics: [makeDiagnostic("ir.invalid_json", "error")],
    };
  }

  let ir: ProjectIr;
  try {
    ir = migrateIrObject(parsed);
  } catch (error) {
    if (error instanceof IrError) {
      const diagnostic = makeDiagnostic(error.code, "error", {
        ...(error.expected !== undefined ? { expected: error.expected } : {}),
        ...(error.found !== undefined ? { found: error.found } : {}),
      });
      return { valid: false, diagnostics: [diagnostic] };
    }
    return { valid: false, diagnostics: [makeDiagnostic("ir.invalid_format", "error")] };
  }

  return validateIr(ir);
}

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Validates IR with the Rust core when running inside Tauri, and with the
 * fixture-parity TypeScript validator in a browser/dev environment.
 */
export async function validateIrWithCore(ir: ProjectIr): Promise<ValidationReport> {
  if (isTauriRuntime()) {
    try {
      const raw = await invoke<string>("validate_ir", { irJson: JSON.stringify(ir) });
      return JSON.parse(raw) as ValidationReport;
    } catch {
      return validateIr(ir);
    }
  }
  return validateIr(ir);
}
