import { normalizeProjectDatabase } from "../database/model";
import { normalizeMiniApp } from "../miniapp/model";
import { IR_VERSION, type IrBlock, type IrFieldValue, type ProjectIr } from "./types";

export class IrError extends Error {
  readonly code: string;
  readonly expected?: string;
  readonly found?: string;

  constructor(code: string, details?: { expected?: string; found?: string; message?: string }) {
    super(details?.message ?? code);
    this.name = "IrError";
    this.code = code;
    this.expected = details?.expected;
    this.found = details?.found;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFieldValue(value: unknown): value is IrFieldValue {
  return (
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

function normalizeStringMap(value: unknown, label: string): Record<string, string> {
  if (value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    throw new IrError("ir.invalid_format", { message: `${label} must be an object` });
  }
  const result: Record<string, string> = {};
  for (const key of Object.keys(value).sort()) {
    const item = value[key];
    if (typeof item !== "string") {
      throw new IrError("ir.invalid_format", { message: `${label}.${key} must be a string` });
    }
    result[key] = item;
  }
  return result;
}

function normalizeFields(value: unknown): Record<string, IrFieldValue> {
  if (value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    throw new IrError("ir.invalid_format", { message: "fields must be an object" });
  }
  const result: Record<string, IrFieldValue> = {};
  for (const key of Object.keys(value).sort()) {
    const item = value[key];
    if (!isFieldValue(item)) {
      throw new IrError("ir.invalid_format", { message: `fields.${key} must be a scalar value` });
    }
    result[key] = item;
  }
  return result;
}

function normalizeBlock(raw: unknown): IrBlock {
  if (!isRecord(raw)) {
    throw new IrError("ir.invalid_format", { message: "block must be an object" });
  }
  const id = raw.id;
  const type = raw.type;
  if (typeof id !== "string" || typeof type !== "string") {
    throw new IrError("ir.invalid_format", { message: "block needs string id and type" });
  }

  const fields = normalizeFields(raw.fields);
  const inputs = normalizeStringMap(raw.inputs, "inputs");
  const statements = normalizeStringMap(raw.statements, "statements");
  let next: string | undefined;
  if (raw.next !== undefined && raw.next !== null) {
    if (typeof raw.next !== "string") {
      throw new IrError("ir.invalid_format", { message: "next must be a string" });
    }
    next = raw.next;
  }

  // Preserve unknown schema fields from newer/plugin-aware files instead of
  // silently dropping them. Known fields are normalized and sorted.
  const block: IrBlock = { ...raw, id, type };
  delete block.fields;
  delete block.inputs;
  delete block.statements;
  delete block.next;
  if (Object.keys(fields).length > 0) {
    block.fields = fields;
  }
  if (Object.keys(inputs).length > 0) {
    block.inputs = inputs;
  }
  if (Object.keys(statements).length > 0) {
    block.statements = statements;
  }
  if (next !== undefined) {
    block.next = next;
  }
  return block;
}

function migrateV0ToV1(record: Record<string, unknown>): Record<string, unknown> {
  const blocks = record.blocks;
  if (!Array.isArray(blocks)) {
    throw new IrError("ir.invalid_format", { message: "v0 blocks must be an array" });
  }

  const migratedBlocks = blocks.map((rawBlock) => {
    if (!isRecord(rawBlock)) {
      throw new IrError("ir.invalid_format", { message: "v0 block must be an object" });
    }
    const block: Record<string, unknown> = { ...rawBlock };
    const connections = block.connections;
    delete block.connections;
    if (isRecord(connections)) {
      if (connections.next !== undefined) {
        block.next = connections.next;
      }
      if (connections.inputs !== undefined) {
        block.inputs = connections.inputs;
      }
      if (connections.statements !== undefined) {
        block.statements = connections.statements;
      }
    }
    return block;
  });

  return {
    ...record,
    irVersion: IR_VERSION,
    blocks: migratedBlocks,
  };
}

export function migrateIrObject(value: unknown): ProjectIr {
  if (!isRecord(value)) {
    throw new IrError("ir.invalid_format", { message: "IR must be an object" });
  }

  const rawVersion = value.irVersion;
  if (typeof rawVersion !== "number" || !Number.isInteger(rawVersion) || rawVersion < 0) {
    throw new IrError("ir.invalid_version");
  }

  if (rawVersion > IR_VERSION) {
    throw new IrError("ir.unsupported_version", {
      expected: String(IR_VERSION),
      found: String(rawVersion),
    });
  }

  let record: Record<string, unknown> = value;
  if (rawVersion === 0) {
    record = migrateV0ToV1(value);
  } else if (rawVersion < IR_VERSION) {
    // v1-v4 are historical schemas; v5 only adds explicit version metadata and
    // keeps every existing block/database field byte-compatible.
    record = { ...value, irVersion: IR_VERSION };
  } else if (rawVersion !== IR_VERSION) {
    throw new IrError("ir.invalid_version");
  }

  const projectId = record.projectId;
  const name = record.name;
  const blocks = record.blocks;
  if (typeof projectId !== "string" || typeof name !== "string" || !Array.isArray(blocks)) {
    throw new IrError("ir.invalid_format", { message: "projectId, name and blocks are required" });
  }

  // Keep unknown top-level fields (forward-compatible plugin metadata) intact.
  const project: ProjectIr = {
    ...record,
    irVersion: IR_VERSION,
    projectId,
    name,
    blocks: blocks.map((block) => normalizeBlock(block)),
  };
  if (record.database !== undefined) {
    try {
      const normalized = normalizeProjectDatabase(record.database);
      project.database =
        isRecord(record.database) && isRecord(normalized)
          ? ({ ...record.database, ...normalized } as typeof normalized)
          : normalized;
    } catch (error) {
      throw new IrError("ir.invalid_format", {
        message: error instanceof Error ? error.message : "Invalid database",
      });
    }
  }
  if (record.miniApp !== undefined && record.miniApp !== null) {
    const miniApp = normalizeMiniApp(record.miniApp);
    if (!miniApp) {
      throw new IrError("ir.invalid_format", { message: "miniApp must be an object" });
    }
    const rawMiniApp = isRecord(record.miniApp) ? record.miniApp : {};
    project.miniApp = { ...rawMiniApp, ...miniApp } as typeof miniApp;
  }
  return project;
}

export function migrateIrJson(raw: string): ProjectIr {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new IrError("ir.invalid_json");
  }
  return migrateIrObject(parsed);
}

export function readIrVersion(value: unknown): number | undefined {
  if (!isRecord(value)) return undefined;
  const version = value.irVersion;
  return typeof version === "number" && Number.isInteger(version) && version >= 0
    ? version
    : undefined;
}
