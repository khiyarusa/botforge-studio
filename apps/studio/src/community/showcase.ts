import { strToU8, zipSync } from "fflate";

import {
  LICENSE_OPTIONS,
  serializeTemplatePackage,
  templatePermissions,
  type TemplatePackage,
} from "./model";
import { lineageCredit } from "./trust";

export const SHOWCASE_FORMAT = "botforge.showcase.v1";
export const FEATURED_TEMPLATE_IDS = ["community-shop", "community-ai", "community-quiz"] as const;

export interface FeaturedTemplate {
  id: string;
  badge: "featured" | "challenge";
}

/** Deterministic monthly spotlight rotation over curated featured templates. */
export function featuredTemplates(now = new Date()): FeaturedTemplate[] {
  const month = now.getUTCMonth();
  const rotated = FEATURED_TEMPLATE_IDS.map(
    (_id, index) => FEATURED_TEMPLATE_IDS[(index + month) % FEATURED_TEMPLATE_IDS.length]!,
  );
  return rotated.map((id, index) => ({
    id,
    badge: index === 0 ? "challenge" : "featured",
  }));
}

export function monthlyChallengeKey(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function licenseSummaryFromOptions(pkg: TemplatePackage): string {
  const known = LICENSE_OPTIONS.find((option) => option.id === pkg.license);
  return known ? known.id : pkg.license;
}

export interface GitHubShowcaseExport {
  files: Record<string, string>;
  zip: Uint8Array;
  issueUrl: string;
  filename: string;
}

export function buildGitHubShowcaseExport(
  pkg: TemplatePackage,
  options: { now?: Date; repo?: string } = {},
): GitHubShowcaseExport {
  const now = options.now ?? new Date();
  const repo = options.repo ?? "khiyarusa/botforge-studio";
  const permissions = templatePermissions(pkg.ir);
  const lineage = pkg.lineage ? lineageCredit(pkg.lineage) : null;
  const readme = [
    `# ${pkg.name}`,
    "",
    pkg.description,
    "",
    `- Author: ${pkg.author}`,
    `- Version: ${pkg.version}`,
    `- License: ${pkg.license}`,
    `- Template id: ${pkg.id}`,
    `- Signature: ${pkg.signature ? `${pkg.signature.keyId} (${pkg.signature.algorithm})` : "unsigned"}`,
    `- Permissions: ${permissions.join(", ")}`,
    ...(lineage ? [`- Remix credit: ${lineage}`] : []),
    "",
    "## Safety",
    "",
    "This submission was scanned by BotForge Studio. It contains only block IR and safe metadata:",
    "no tokens, secrets, private chats, scripts or local file paths.",
    "",
    "## Files",
    "",
    "- `template.json` — ready to import into Community gallery",
    "- `submission.json` — showcase metadata",
    "- `LICENSE.txt` — license reminder",
    "",
  ].join("\n");
  const license = [
    `License: ${pkg.license}`,
    "",
    "By submitting this template you confirm you made it or have the right to share it.",
    "Keep the original author credit and license when you remix it.",
    "",
  ].join("\n");
  const submission = {
    format: SHOWCASE_FORMAT,
    submittedAt: now.toISOString(),
    templateId: pkg.id,
    name: pkg.name,
    author: pkg.author,
    license: pkg.license,
    permissions,
    signed: Boolean(pkg.signature),
    ...(pkg.lineage ? { lineage: pkg.lineage } : {}),
  };
  const files: Record<string, string> = {
    "README.md": readme,
    "template.json": serializeTemplatePackage(pkg),
    "submission.json": `${JSON.stringify(submission, null, 2)}\n`,
    "LICENSE.txt": license,
  };
  const zip = zipSync(
    Object.fromEntries(Object.entries(files).map(([name, content]) => [name, strToU8(content)])),
  );
  const title = `[Showcase] ${pkg.name}`;
  const body = [
    "### BotForge showcase submission",
    "",
    `**Template:** ${pkg.name} (\`${pkg.id}\`)`,
    `**Author:** ${pkg.author}`,
    `**Version:** ${pkg.version}`,
    `**License:** ${pkg.license}`,
    `**Permissions:** ${permissions.join(", ")}`,
    `**Signature:** ${pkg.signature ? pkg.signature.keyId : "unsigned (scanned)"}`,
    ...(lineage ? [`**Remix credit:** ${lineage}`] : []),
    "",
    pkg.description,
    "",
    "Attach the downloaded `botforge-showcase.zip` to this issue. It contains `template.json`, `README.md`, `LICENSE.txt` and `submission.json` — never secrets.",
    "",
  ].join("\n");
  const issueUrl = `https://github.com/${repo}/issues/new?title=${encodeURIComponent(title)}&labels=${encodeURIComponent("community-showcase")}&body=${encodeURIComponent(body)}`;
  const slug =
    pkg.id
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "template";
  return {
    files,
    zip,
    issueUrl,
    filename: `botforge-showcase-${slug}.zip`,
  };
}
