import {
  DEFAULT_TRUSTED_PLUGIN_KEYS,
  PLUGIN_FORMAT,
  PLUGIN_FORMAT_V2,
  getBlockDefinition,
  validatePluginManifest,
  type PluginManifest,
  type PluginSignatureStatus,
} from "@botforge/blocks";

import { IrError, migrateIrObject } from "../ir/migrate";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";

export const TEMPLATE_SHARE_FORMAT = "botforge.template.v1";
export const COMMUNITY_ITEMS_KEY = "botforge.community.items.v1";
export const COMMUNITY_RATINGS_KEY = "botforge.community.ratings.v1";
export const COMMUNITY_REVIEWS_KEY = "botforge.community.reviews.v1";
export const COMMUNITY_MODERATION_KEY = "botforge.community.moderation.v1";
export const COMMUNITY_TRUSTED_UNSIGNED_KEY = "botforge.community.trusted-unsigned.v1";
export const COMMUNITY_RATE_LIMIT_KEY = "botforge.community.rate-limit.v1";
export const COMMUNITY_BLOCKED_KEY = "botforge.community.blocked.v1";
export const COMMUNITY_SCANNER_VERSION = "2.0";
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
  | "malware"
  | "obfuscated"
  | "invalid-signature"
  | "dangerous-block"
  | "unknown-field"
  | "plugin-invalid"
  | "unsigned-untrusted";

export interface CommunityScanError {
  code: CommunityScanErrorCode;
  detail?: string;
}

export interface CommunityScanResult {
  ok: boolean;
  errors: CommunityScanError[];
  warnings: CommunityScanError[];
}

export interface TemplateSignature {
  algorithm: "ECDSA-P256-SHA256";
  keyId: string;
  value: string;
}

export interface TemplateLineage {
  parentId: string;
  parentName: string;
  parentAuthor: string;
  parentVersion: string;
  parentLicense: string;
}

export interface CommunityScanReport {
  scannerVersion: string;
  scannedAt: string;
  verdict: "clean" | "blocked";
  findings: CommunityScanError[];
}

export interface TemplateShareMeta {
  id: string;
  name: string;
  description: string;
  author: string;
  version: string;
  license: string;
  tags: string[];
  lineage?: TemplateLineage;
  signature?: TemplateSignature;
}

export interface TemplatePackage extends TemplateShareMeta {
  format: typeof TEMPLATE_SHARE_FORMAT;
  ir: ProjectIr;
}

export type TemplatePermission =
  "messages" | "network" | "payments" | "storage" | "admin" | "ai" | "automation";

export type SharedItem =
  | { kind: "template"; package: TemplatePackage }
  | { kind: "plugin"; plugin: PluginManifest; raw: string };

export type StoredCommunityItem =
  | {
      kind: "template";
      package: TemplatePackage;
      storedAt: string;
      scan?: CommunityScanReport;
      trustedUnsigned?: string;
    }
  | {
      kind: "plugin";
      plugin: PluginManifest;
      raw: string;
      storedAt: string;
      scan?: CommunityScanReport;
      trustedUnsigned?: string;
    };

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

const MALWARE_PATTERNS: readonly RegExp[] = [
  /\bpowershell(?:\.exe)?\b[^\n]{0,80}-(?:enc|encodedcommand)\b/i,
  /\bcmd(?:\.exe)?\s+\/c\s+/i,
  /\brm\s+-rf\s+\//i,
  /\b(?:curl|wget)\b[^\n|]{0,160}\|\s*(?:sh|bash|powershell|cmd)\b/i,
  /\bchild_process\b/i,
  /\bos\.system\s*\(/i,
  /\bsubprocess\.(?:Popen|run|call)\s*\(/i,
  /\b(?:eval|exec)\s*\(\s*(?:atob|base64|decode)\b/i,
  /\bInvoke-Expression\b/i,
  /\bmimikatz\b/i,
  /\b(?:nc|netcat)\s+-e\b/i,
  /\bbase64\s+-d\s*\|\s*(?:sh|bash)\b/i,
];

const OBFUSCATION_PATTERNS: readonly RegExp[] = [
  /(?:\\x[0-9a-fA-F]{2}){6,}/,
  /(?:%[0-9a-fA-F]{2}){12,}/,
  /[A-Za-z0-9+/]{200,}={0,2}/,
];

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
  "lineage",
  "signature",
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
  for (const text of strings) {
    if (MALWARE_PATTERNS.some((pattern) => pattern.test(text))) {
      errors.push({ code: "malware" });
      break;
    }
  }
  for (const text of strings) {
    if (OBFUSCATION_PATTERNS.some((pattern) => pattern.test(text))) {
      errors.push({ code: "obfuscated" });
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
  let lineage: TemplateLineage | undefined;
  if (raw.lineage !== undefined) {
    if (!isRecord(raw.lineage)) {
      errors.push({ code: "invalid-fields", detail: "lineage" });
    } else {
      const field = (key: string, min: number, max: number): string => {
        const value = raw.lineage as Record<string, unknown>;
        if (
          typeof value[key] !== "string" ||
          String(value[key]).trim().length < min ||
          String(value[key]).trim().length > max
        ) {
          errors.push({ code: "invalid-fields", detail: `lineage.${key}` });
          return "";
        }
        return String(value[key]).trim();
      };
      lineage = {
        parentId: field("parentId", 2, 90),
        parentName: field("parentName", 2, 90),
        parentAuthor: field("parentAuthor", 2, 90),
        parentVersion: field("parentVersion", 1, 24),
        parentLicense: field("parentLicense", 2, 40),
      };
    }
  }
  let signature: TemplateSignature | undefined;
  if (raw.signature !== undefined) {
    if (!isRecord(raw.signature)) {
      errors.push({ code: "invalid-signature" });
    } else if (raw.signature.algorithm !== "ECDSA-P256-SHA256") {
      errors.push({ code: "invalid-signature" });
    } else {
      const keyId = typeof raw.signature.keyId === "string" ? raw.signature.keyId : "";
      const value = typeof raw.signature.value === "string" ? raw.signature.value : "";
      if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(keyId)) {
        errors.push({ code: "invalid-signature" });
      } else if (!/^[A-Za-z0-9+/=]{40,400}$/.test(value)) {
        errors.push({ code: "invalid-signature" });
      } else {
        signature = { algorithm: "ECDSA-P256-SHA256", keyId, value };
      }
    }
  }
  return {
    id,
    name,
    description,
    author,
    version,
    license,
    tags,
    ...(lineage ? { lineage } : {}),
    ...(signature ? { signature } : {}),
  };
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
        // Signed packages keep their original IR bytes/version so the
        // signature remains verifiable; migration happens when a project is made.
        ir: isRecord(raw.ir) && raw.signature !== undefined ? (raw.ir as unknown as ProjectIr) : ir,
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

function normalizeScanReport(raw: Record<string, unknown>): CommunityScanReport {
  const findings = Array.isArray(raw.findings)
    ? raw.findings.filter(
        (item): item is CommunityScanError => isRecord(item) && typeof item.code === "string",
      )
    : [];
  return {
    scannerVersion:
      typeof raw.scannerVersion === "string" ? raw.scannerVersion : COMMUNITY_SCANNER_VERSION,
    scannedAt: typeof raw.scannedAt === "string" ? raw.scannedAt : "",
    verdict: raw.verdict === "blocked" ? "blocked" : "clean",
    findings,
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
            ...(isRecord(candidate.scan) ? { scan: normalizeScanReport(candidate.scan) } : {}),
            ...(typeof candidate.trustedUnsigned === "string"
              ? { trustedUnsigned: candidate.trustedUnsigned }
              : {}),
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
            ...(isRecord(candidate.scan) ? { scan: normalizeScanReport(candidate.scan) } : {}),
            ...(typeof candidate.trustedUnsigned === "string"
              ? { trustedUnsigned: candidate.trustedUnsigned }
              : {}),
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

function stableJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item)).join(",")}]`;
  }
  if (isRecord(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export function canonicalTemplatePayload(pkg: unknown): string {
  if (!isRecord(pkg)) {
    return stableJson(pkg);
  }
  const unsigned: Record<string, unknown> = { ...pkg };
  delete unsigned.signature;
  return stableJson(unsigned);
}

function decodeSignatureBase64(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

export async function verifyTemplateSignature(
  pkg: TemplatePackage,
  trustedKeys: Record<string, JsonWebKey> = DEFAULT_TRUSTED_PLUGIN_KEYS,
): Promise<PluginSignatureStatus> {
  if (!pkg.signature) {
    return "unsigned";
  }
  const subtle = typeof globalThis !== "undefined" ? globalThis.crypto?.subtle : undefined;
  if (!subtle) {
    return "unsupported";
  }
  const jwk = trustedKeys[pkg.signature.keyId];
  if (!jwk) {
    return "unknown-key";
  }
  const signatureBytes = decodeSignatureBase64(pkg.signature.value);
  if (!signatureBytes) {
    return "invalid";
  }
  try {
    const key = await subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, [
      "verify",
    ]);
    const payload = new TextEncoder().encode(canonicalTemplatePayload(pkg));
    const valid = await subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      signatureBytes,
      payload,
    );
    return valid ? "valid" : "invalid";
  } catch {
    return "invalid";
  }
}

export function templatePermissions(ir: ProjectIr): TemplatePermission[] {
  const permissions = new Set<TemplatePermission>(["messages"]);
  for (const block of ir.blocks) {
    const definition = getBlockDefinition(block.type);
    const category = definition?.category as string | undefined;
    if (category === "shop-payments") permissions.add("payments");
    if (category === "database") permissions.add("storage");
    if (category === "internet-api") permissions.add("network");
    if (category === "ai") permissions.add("ai");
    if (category === "automation" || category === "scheduling") permissions.add("automation");
    if (category === "admin-stats" || definition?.dangerous) permissions.add("admin");
    if (category === "discord") permissions.add("messages");
  }
  return [...permissions].sort();
}

export function createScanReport(
  result: CommunityScanResult,
  scannedAt = new Date().toISOString(),
): CommunityScanReport {
  return {
    scannerVersion: COMMUNITY_SCANNER_VERSION,
    scannedAt,
    verdict: result.ok ? "clean" : "blocked",
    findings: [...result.errors, ...result.warnings],
  };
}

export const LICENSE_OPTIONS = [
  { id: "MIT OR Apache-2.0", labelKey: "licenseMitApache", summaryKey: "licenseMitApacheSummary" },
  { id: "MIT", labelKey: "licenseMit", summaryKey: "licenseMitSummary" },
  { id: "Apache-2.0", labelKey: "licenseApache", summaryKey: "licenseApacheSummary" },
  { id: "CC-BY-4.0", labelKey: "licenseCcBy", summaryKey: "licenseCcBySummary" },
] as const;
