#!/usr/bin/env node
// Vulnerability scan of exported template SBOMs against the OSV database.
// Usage: node scripts/audit/osv_scan.mjs <sbom.cdx.json> [...]
import { readFileSync } from "node:fs";

const paths = process.argv.slice(2);
if (paths.length === 0) {
  console.error("usage: osv_scan.mjs <sbom.cdx.json> [...]");
  process.exit(2);
}
const components = new Map();
for (const path of paths) {
  const sbom = JSON.parse(readFileSync(path, "utf8"));
  if (sbom.bomFormat !== "CycloneDX") {
    throw new Error(`${path} is not a CycloneDX SBOM`);
  }
  for (const component of sbom.components ?? []) {
    if (component.purl) components.set(component.purl, component);
  }
}
const purls = [...components.keys()].sort();
console.error(
  `Querying OSV for ${purls.length} unique components from ${paths.length} SBOM file(s)...`,
);
const queries = purls.map((purl) => ({ package: { purl } }));
const results = [];
for (let offset = 0; offset < queries.length; offset += 200) {
  const batch = queries.slice(offset, offset + 200);
  const response = await fetch("https://api.osv.dev/v1/querybatch", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ queries: batch }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    throw new Error(`OSV query failed: HTTP ${response.status}`);
  }
  const payload = await response.json();
  for (let index = 0; index < batch.length; index += 1) {
    const vulns = payload.results?.[index]?.vulns ?? [];
    if (vulns.length > 0) {
      results.push({ purl: batch[index].package.purl, vulns: vulns.map((v) => v.id) });
    }
  }
}
async function classifyVulnerability(id) {
  try {
    const response = await fetch(`https://api.osv.dev/v1/vulns/${id}`, {
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) return { id, informational: null };
    const payload = await response.json();
    const informational =
      payload.affected?.map((entry) => entry.database_specific?.informational).find(Boolean) ??
      null;
    return { id, informational, summary: payload.summary ?? "" };
  } catch {
    return { id, informational: null };
  }
}

const vulnerabilityDetails = new Map();
const informational = [];
const actionable = [];
for (const entry of results) {
  for (const id of entry.vulns) {
    if (!vulnerabilityDetails.has(id)) {
      vulnerabilityDetails.set(id, await classifyVulnerability(id));
    }
    const detail = vulnerabilityDetails.get(id);
    if (detail?.informational) {
      if (!informational.some((item) => item.id === id)) {
        informational.push({
          id,
          kind: detail.informational,
          summary: detail.summary,
          purl: entry.purl,
        });
      }
    } else {
      actionable.push(entry);
    }
  }
}
const summary = {
  scannedAt: new Date().toISOString(),
  sbomFiles: paths.length,
  uniqueComponents: purls.length,
  ecosystems: [...new Set(purls.map((purl) => purl.slice(4).split("/")[0]))].sort(),
  vulnerabilities: actionable,
  informational,
};
console.log(JSON.stringify(summary, null, 2));
if (actionable.length > 0) {
  process.exit(1);
}
