import type { ExportFile } from "../export/api";
import type { ProjectIr } from "../ir/types";

export type SecretKind =
  "telegram-token" | "github-token" | "openai-key" | "aws-key" | "private-key" | "auth-value";

export interface SecretFinding {
  kind: SecretKind;
  where: string;
  blockId?: string;
  field?: string;
  masked: string;
  message: { en: string; fa: string };
  fixIt: { en: string; fa: string };
}

const PATTERNS: Array<[SecretKind, RegExp, string, string]> = [
  ["telegram-token", /\b\d{6,}:[A-Za-z0-9_-]{20,}\b/g, "bot token", "توکن ربات"],
  [
    "github-token",
    /\b(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{20,}\b/g,
    "GitHub token",
    "توکن گیت‌هاب",
  ],
  ["openai-key", /\bsk-[A-Za-z0-9_-]{20,}\b/g, "API key", "کلید API"],
  ["aws-key", /\bAKIA[0-9A-Z]{16}\b/g, "AWS key", "کلید AWS"],
  [
    "private-key",
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
    "private key",
    "کلید خصوصی",
  ],
];
const AUTH =
  /(authorization|x-api-key|api-key|token|secret)\s*[:=]\s*(?:Bearer\s+)?["']?([^\s"']{8,})/gi;

export function maskSecret(value: string): string {
  return value.length <= 8 ? "***" : `${value.slice(0, 4)}…${value.slice(-4)}`;
}

function finding(
  kind: SecretKind,
  where: string,
  masked: string,
  enLabel: string,
  faLabel: string,
  extra: { blockId?: string; field?: string } = {},
): SecretFinding {
  return {
    kind,
    where,
    ...extra,
    masked,
    message: {
      en: `A ${enLabel} was found (${masked}). Move it to .env before export.`,
      fa: `یک ${faLabel} پیدا شد (${masked}). قبل از خروجی به .env منتقلش کن.`,
    },
    fixIt: {
      en: "Remove it from project text and put BOT_TOKEN=... in .env only.",
      fa: "از متن پروژه بردار و فقط BOT_TOKEN=... را در .env بگذار.",
    },
  };
}

function scanText(
  text: string,
  where: string,
  out: SecretFinding[],
  extra: { blockId?: string; field?: string } = {},
): void {
  for (const [kind, pattern, enLabel, faLabel] of PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      out.push(finding(kind, where, maskSecret(match[0]), enLabel, faLabel, extra));
    }
  }
  AUTH.lastIndex = 0;
  for (const match of text.matchAll(AUTH)) {
    const value = match[2] ?? "";
    if (/^\$\{?[A-Z_]+\}?$/.test(value) || value.includes("env")) continue;
    out.push(
      finding("auth-value", where, maskSecret(value), "secret value", "مقدار محرمانه", extra),
    );
  }
}

export function scanIrForSecrets(ir: ProjectIr): SecretFinding[] {
  const out: SecretFinding[] = [];
  for (const block of ir.blocks) {
    const extra = { blockId: block.id };
    for (const [field, value] of Object.entries(block.fields ?? {})) {
      if (field !== "auth_env" && field !== "webhook_env") {
        scanText(String(value), `block:${block.id}.${field}`, out, { ...extra, field });
      }
    }
  }
  scanText(JSON.stringify({ ...ir, blocks: [] }), "project", out);
  const seen = new Set<string>();
  return out.filter((item) => {
    const key = `${item.kind}:${item.masked}:${item.blockId ?? ""}:${item.field ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function scanExportFilesForSecrets(files: readonly ExportFile[]): SecretFinding[] {
  const out: SecretFinding[] = [];
  for (const file of files) {
    if (!file.path.endsWith(".env.example")) scanText(file.content, `file:${file.path}`, out);
  }
  return out;
}

export function exportBlockedBySecrets(
  findings: readonly SecretFinding[],
  locale: string,
): string | null {
  const first = findings[0];
  if (!first) return null;
  return locale === "fa"
    ? `${first.message.fa} ${first.fixIt.fa}`
    : `${first.message.en} ${first.fixIt.en}`;
}
