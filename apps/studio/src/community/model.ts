import {
  PLUGIN_FORMAT,
  PLUGIN_FORMAT_V2,
  getBlockDefinition,
  validatePluginManifest,
  type PluginManifest,
} from "@botforge/blocks";

import { IrError, migrateIrObject } from "../ir/migrate";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";

export const TEMPLATE_SHARE_FORMAT = "botforge.template.v1";
export const COMMUNITY_ITEMS_KEY = "botforge.community.items.v1";
export const COMMUNITY_RATINGS_KEY = "botforge.community.ratings.v1";
export const MAX_SHARE_BYTES = 400_000;
export const MAX_SHARE_BLOCKS = 500;

export type CommunityScanErrorCode =
  | "invalid-json"
  | "wrong-format"
  | "invalid-fields"
  | "too-large"
  | "too-many-blocks"
  | "invalid-ir"
  | "secret"
  | "unsafe-script"
  | "unsafe-url"
  | "dangerous-block"
  | "unknown-field"
  | "plugin-invalid";

export interface CommunityScanError {
  code: CommunityScanErrorCode;
  detail?: string;
}

export interface CommunityScanResult {
  ok: boolean;
  errors: CommunityScanError[];
  warnings: CommunityScanError[];
}

export interface TemplateShareMeta {
  id: string;
  name: string;
  description: string;
  author: string;
  version: string;
  license: string;
  tags: string[];
}

export interface TemplatePackage extends TemplateShareMeta {
  format: typeof TEMPLATE_SHARE_FORMAT;
  ir: ProjectIr;
}

export type SharedItem =
  | { kind: "template"; package: TemplatePackage }
  | { kind: "plugin"; plugin: PluginManifest; raw: string };

export type StoredCommunityItem =
  | { kind: "template"; package: TemplatePackage; storedAt: string }
  | { kind: "plugin"; plugin: PluginManifest; raw: string; storedAt: string };

export interface ItemRating {
  total: number;
  count: number;
  mine?: number;
}

export type CommunityRatings = Record<string, ItemRating>;

const SECRET_PATTERNS: readonly RegExp[] = [
  /ghp_[A-Za-z0-9]{10,}/,
  /github_pat_[A-Za-z0-9_]{10,}/,
  /sk-[A-Za-z0-9_-]{10,}/,
  /AKIA[0-9A-Z]{12,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/i,
  /\b(?:token|secret|password|api[_-]?key)\s*[:=]\s*\S+/i,
];

const SCRIPT_PATTERNS: readonly RegExp[] = [
  /<\s*script/i,
  /<\s*iframe/i,
  /javascript\s*:/i,
  /\bon[a-z]+\s*=/i,
  /\beval\s*\(/i,
  /document\.cookie/i,
  /data:text\/html/i,
];

const UNSAFE_URL_PATTERNS: readonly RegExp[] = [/https?:\/\/[^/\s:@]+:[^/\s@]+@/i, /file:\/\//i];

const TEMPLATE_KEYS = new Set([
  "format",
  "id",
  "name",
  "description",
  "author",
  "version",
  "license",
  "tags",
  "ir",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectStrings(value: unknown, output: string[], depth = 0): void {
  if (depth > 40 || output.length > 2000) {
    return;
  }
  if (typeof value === "string") {
    output.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) {
      collectStrings(item, output, depth + 1);
    }
  } else if (isRecord(value)) {
    for (const item of Object.values(value)) {
      collectStrings(item, output, depth + 1);
    }
  }
}

function scanTextForSafety(value: unknown, errors: CommunityScanError[]): void {
  const strings: string[] = [];
  collectStrings(value, strings);
  for (const text of strings) {
    if (SECRET_PATTERNS.some((pattern) => pattern.test(text))) {
      errors.push({ code: "secret" });
      break;
    }
  }
  for (const text of strings) {
    if (SCRIPT_PATTERNS.some((pattern) => pattern.test(text))) {
      errors.push({ code: "unsafe-script" });
      break;
    }
  }
  for (const text of strings) {
    if (UNSAFE_URL_PATTERNS.some((pattern) => pattern.test(text))) {
      errors.push({ code: "unsafe-url" });
      break;
    }
  }
}

function validateMeta(
  raw: Record<string, unknown>,
  errors: CommunityScanError[],
): TemplateShareMeta | null {
  for (const key of Object.keys(raw)) {
    if (!TEMPLATE_KEYS.has(key)) {
      errors.push({ code: "unknown-field", detail: key });
    }
  }
  const textField = (key: string, min: number, max: number): string => {
    const value = raw[key];
    if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) {
      errors.push({ code: "invalid-fields", detail: key });
      return "";
    }
    return value.trim();
  };
  const id = textField("id", 3, 80);
  const name = textField("name", 2, 80);
  const description = textField("description", 5, 400);
  const author = textField("author", 2, 80);
  const version = textField("version", 1, 24);
  const license = textField("license", 2, 40);
  let tags: string[] = [];
  if (!Array.isArray(raw.tags) || raw.tags.length > 8) {
    errors.push({ code: "invalid-fields", detail: "tags" });
  } else {
    tags = raw.tags
      .filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
      .map((tag) => tag.trim().slice(0, 24));
    if (tags.length !== raw.tags.length) {
      errors.push({ code: "invalid-fields", detail: "tags" });
    }
  }
  return { id, name, description, author, version, license, tags };
}

export function validateTemplatePackage(raw: unknown): {
  result: CommunityScanResult;
  package?: TemplatePackage;
} {
  const errors: CommunityScanError[] = [];
  const warnings: CommunityScanError[] = [];
  try {
    if (!isRecord(raw)) {
      return { result: { ok: false, errors: [{ code: "wrong-format" }], warnings } };
    }
    if (raw.format !== TEMPLATE_SHARE_FORMAT) {
      return { result: { ok: false, errors: [{ code: "wrong-format" }], warnings } };
    }
    if (JSON.stringify(raw).length > MAX_SHARE_BYTES) {
      return { result: { ok: false, errors: [{ code: "too-large" }], warnings } };
    }
    const meta = validateMeta(raw, errors);
    if (!meta) {
      return { result: { ok: false, errors, warnings } };
    }
    let ir: ProjectIr;
    try {
      ir = migrateIrObject(raw.ir);
    } catch (error) {
      return {
        result: {
          ok: false,
          errors: [
            {
              code: "invalid-ir",
              detail: error instanceof IrError ? error.code : "ir.invalid_format",
            },
          ],
          warnings,
        },
      };
    }
    if (ir.blocks.length > MAX_SHARE_BLOCKS) {
      errors.push({ code: "too-many-blocks", detail: String(ir.blocks.length) });
    }
    const report = validateIr(ir);
    const firstError = report.diagnostics.find((diagnostic) => diagnostic.severity === "error");
    if (firstError) {
      errors.push({ code: "invalid-ir", detail: firstError.code });
    }
    for (const block of ir.blocks) {
      if (getBlockDefinition(block.type)?.dangerous) {
        errors.push({ code: "dangerous-block", detail: block.type });
        break;
      }
    }
    scanTextForSafety(raw, errors);
    if (report.diagnostics.some((diagnostic) => diagnostic.severity === "warning")) {
      warnings.push({ code: "invalid-ir", detail: "ir.missing_event" });
    }
    if (errors.length > 0) {
      return { result: { ok: false, errors, warnings } };
    }
    return {
      result: { ok: true, errors, warnings },
      package: {
        format: TEMPLATE_SHARE_FORMAT,
        ...meta,
        ir,
      },
    };
  } catch {
    return { result: { ok: false, errors: [{ code: "invalid-fields" }], warnings } };
  }
}

export function createTemplatePackage(
  ir: ProjectIr,
  meta: TemplateShareMeta,
): { result: CommunityScanResult; package?: TemplatePackage } {
  return validateTemplatePackage({
    format: TEMPLATE_SHARE_FORMAT,
    ...meta,
    ir,
  });
}

export function serializeTemplatePackage(pkg: TemplatePackage): string {
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

export function scanSharedText(rawText: string): {
  result: CommunityScanResult;
  item?: SharedItem;
  serialized?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { result: { ok: false, errors: [{ code: "invalid-json" }], warnings: [] } };
  }
  if (isRecord(parsed) && (parsed.format === PLUGIN_FORMAT || parsed.format === PLUGIN_FORMAT_V2)) {
    const validation = validatePluginManifest(parsed);
    if (!validation.ok) {
      return {
        result: {
          ok: false,
          errors: [{ code: "plugin-invalid", detail: validation.errors[0] ?? "" }],
          warnings: [],
        },
      };
    }
    const errors: CommunityScanError[] = [];
    scanTextForSafety(parsed, errors);
    if (errors.length > 0) {
      return { result: { ok: false, errors, warnings: [] } };
    }
    return {
      result: { ok: true, errors: [], warnings: [] },
      item: {
        kind: "plugin",
        plugin: validation.plugin,
        raw: JSON.stringify(validation.plugin, null, 2),
      },
      serialized: JSON.stringify(validation.plugin, null, 2),
    };
  }
  const template = validateTemplatePackage(parsed);
  if (!template.package) {
    return { result: template.result };
  }
  return {
    result: template.result,
    item: { kind: "template", package: template.package },
    serialized: serializeTemplatePackage(template.package),
  };
}

export function loadCommunityItems(): StoredCommunityItem[] {
  try {
    if (typeof window === "undefined") {
      return [];
    }
    const raw = window.localStorage.getItem(COMMUNITY_ITEMS_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const items: StoredCommunityItem[] = [];
    for (const candidate of parsed) {
      if (!isRecord(candidate) || typeof candidate.storedAt !== "string") {
        continue;
      }
      if (candidate.kind === "template") {
        const validated = validateTemplatePackage(candidate.package);
        if (validated.package) {
          items.push({
            kind: "template",
            package: validated.package,
            storedAt: candidate.storedAt,
          });
        }
      } else if (candidate.kind === "plugin") {
        const validated = validatePluginManifest(candidate.plugin);
        if (validated.ok) {
          items.push({
            kind: "plugin",
            plugin: validated.plugin,
            raw:
              typeof candidate.raw === "string" ? candidate.raw : JSON.stringify(validated.plugin),
            storedAt: candidate.storedAt,
          });
        }
      }
    }
    return items;
  } catch {
    return [];
  }
}

export function saveCommunityItems(items: readonly StoredCommunityItem[]): boolean {
  try {
    if (typeof window === "undefined") {
      return false;
    }
    window.localStorage.setItem(COMMUNITY_ITEMS_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function loadCommunityRatings(): CommunityRatings {
  try {
    if (typeof window === "undefined") {
      return {};
    }
    const raw = window.localStorage.getItem(COMMUNITY_RATINGS_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return {};
    }
    const ratings: CommunityRatings = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (
        isRecord(value) &&
        typeof value.total === "number" &&
        Number.isFinite(value.total) &&
        typeof value.count === "number" &&
        Number.isFinite(value.count) &&
        value.count >= 0 &&
        (value.mine === undefined ||
          (typeof value.mine === "number" && value.mine >= 1 && value.mine <= 5))
      ) {
        ratings[key] = {
          total: Math.max(0, value.total),
          count: Math.max(0, Math.trunc(value.count)),
          ...(typeof value.mine === "number" ? { mine: value.mine } : {}),
        };
      }
    }
    return ratings;
  } catch {
    return {};
  }
}

export function saveCommunityRatings(ratings: CommunityRatings): boolean {
  try {
    if (typeof window === "undefined") {
      return false;
    }
    window.localStorage.setItem(COMMUNITY_RATINGS_KEY, JSON.stringify(ratings));
    return true;
  } catch {
    return false;
  }
}

export function rateItem(
  ratings: CommunityRatings,
  itemId: string,
  stars: number,
  seed?: ItemRating,
): CommunityRatings {
  const clamped = Math.min(5, Math.max(1, Math.round(stars)));
  const current = ratings[itemId] ?? seed ?? { total: 0, count: 0 };
  if (current.mine === clamped) {
    return { ...ratings, [itemId]: current };
  }
  const baseTotal = current.mine !== undefined ? current.total - current.mine : current.total;
  const baseCount = current.mine !== undefined ? current.count - 1 : current.count;
  return {
    ...ratings,
    [itemId]: {
      total: Math.max(0, baseTotal) + clamped,
      count: Math.max(0, baseCount) + 1,
      mine: clamped,
    },
  };
}

export function averageRating(rating: ItemRating | undefined): number {
  if (!rating || rating.count <= 0) {
    return 0;
  }
  return Math.round((rating.total / rating.count) * 10) / 10;
}

export function slugId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${slug || "community"}-${Date.now().toString(36)}`;
}
