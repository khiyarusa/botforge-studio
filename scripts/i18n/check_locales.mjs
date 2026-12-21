#!/usr/bin/env node
// Validates community translation files: valid JSON, subset of English keys,
// non-empty strings, placeholder parity and at least 40 translated strings each.
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const localesDir = join(root, "apps/studio/src/locales");
const en = JSON.parse(readFileSync(join(localesDir, "en.json"), "utf8"));
const fa = JSON.parse(readFileSync(join(localesDir, "fa.json"), "utf8"));

function flatten(value, prefix = "", out = new Map()) {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else {
    out.set(prefix, value);
  }
  return out;
}

function placeholders(text) {
  return [...String(text).matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort();
}

const enFlat = flatten(en);
const faFlat = flatten(fa);
let errors = 0;
let parityErrors = 0;

for (const [key, value] of enFlat) {
  if (!faFlat.has(key)) {
    console.error(`fa missing key: ${key}`);
    parityErrors += 1;
  } else {
    const a = placeholders(value).join(",");
    const b = placeholders(faFlat.get(key)).join(",");
    if (a !== b) {
      console.error(`fa placeholder mismatch at ${key}: ${a} != ${b}`);
      parityErrors += 1;
    }
  }
}
for (const key of faFlat.keys()) {
  if (!enFlat.has(key)) {
    console.error(`fa extra key: ${key}`);
    parityErrors += 1;
  }
}
if (parityErrors > 0) errors += parityErrors;

const communityDir = join(localesDir, "community");
const files = readdirSync(communityDir)
  .filter((name) => name.endsWith(".json"))
  .sort();
if (files.length < 4) {
  console.error(`expected at least 4 community locale files, found ${files.length}`);
  errors += 1;
}
const summary = [];
for (const file of files) {
  const code = file.replace(/\.json$/, "");
  const data = JSON.parse(readFileSync(join(communityDir, file), "utf8"));
  const flat = flatten(data);
  if (flat.size < 40) {
    console.error(`${code}: only ${flat.size} translated strings (need >= 40)`);
    errors += 1;
  }
  for (const [key, value] of flat) {
    if (!enFlat.has(key)) {
      console.error(`${code}: unknown key ${key}`);
      errors += 1;
    } else {
      const enValue = enFlat.get(key);
      const expected = placeholders(enValue).join(",");
      const actual = placeholders(value).join(",");
      if (expected !== actual) {
        console.error(`${code}: placeholder mismatch at ${key}: ${actual} != ${expected}`);
        errors += 1;
      }
    }
    if (typeof value !== "string" || value.trim().length === 0) {
      console.error(`${code}: empty value at ${key}`);
      errors += 1;
    }
  }
  summary.push({ locale: code, translatedStrings: flat.size });
}
console.error(
  `Locale audit: ${files.length} community locales, ${enFlat.size} English keys, ${faFlat.size} Persian keys, ${errors} error(s).`,
);
for (const item of summary) {
  console.error(
    `  ${item.locale}: ${item.translatedStrings} strings (English fallback for the rest)`,
  );
}
console.log(
  JSON.stringify(
    {
      ok: errors === 0,
      englishKeys: enFlat.size,
      persianKeys: faFlat.size,
      community: summary,
      errors,
    },
    null,
    2,
  ),
);
process.exit(errors === 0 ? 0 : 1);
