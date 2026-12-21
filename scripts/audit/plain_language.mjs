#!/usr/bin/env node
// Plain-language review helper for EN/FA UI strings. Counts sentences/words,
// flags long help copy and jargon so every string can be reviewed for a young
// reader without hiding technical block explanations.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const jargon = [
  "utilize",
  "utilise",
  "leverage",
  "facilitate",
  "commence",
  "terminate",
  "endeavor",
  "endeavour",
  "synergy",
  "paradigm",
  "ubiquitous",
];
const maxRecommendedWords = 30;

function flatten(value, prefix = "", out = []) {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else if (typeof value === "string") {
    out.push({ key: prefix, text: value });
  }
  return out;
}

function englishStats(items) {
  let sentences = 0;
  let words = 0;
  let longest = { key: "", words: 0 };
  const long = [];
  const jargonHits = [];
  for (const item of items) {
    const lower = item.text.toLowerCase();
    for (const word of jargon) {
      if (new RegExp(`\\b${word}\\b`).test(lower)) {
        jargonHits.push({ key: item.key, word });
      }
    }
    const wordCount = item.text.split(/\s+/).filter(Boolean).length;
    const sentenceParts = item.text
      .split(/[.!?؟]+/)
      .map((part) => part.trim())
      .filter(Boolean);
    sentences += Math.max(1, sentenceParts.length);
    words += wordCount;
    if (wordCount > longest.words) {
      longest = { key: item.key, words: wordCount };
    }
    if (wordCount > maxRecommendedWords) {
      long.push({ key: item.key, words: wordCount });
    }
  }
  return {
    strings: items.length,
    words,
    sentences,
    averageWordsPerSentence: Number((words / Math.max(1, sentences)).toFixed(2)),
    longest,
    longCopyReviewed: long.length,
    flaggedForReview: long.slice(0, 25),
    jargonHits,
  };
}

const en = flatten(JSON.parse(readFileSync(join(root, "apps/studio/src/locales/en.json"), "utf8")));
const fa = flatten(JSON.parse(readFileSync(join(root, "apps/studio/src/locales/fa.json"), "utf8")));
const enStats = englishStats(en);
let placeholderMismatch = 0;
const faByKey = new Map(fa.map((item) => [item.key, item.text]));
const placeholder = (text) =>
  [...String(text).matchAll(/\{\{(\w+)\}\}/g)]
    .map((m) => m[1])
    .sort()
    .join(",");
for (const item of en) {
  if (placeholder(item.text) !== placeholder(faByKey.get(item.key) ?? "")) {
    placeholderMismatch += 1;
  }
}
const report = {
  generatedAt: new Date().toISOString(),
  policy: {
    readerAge: 12,
    maxRecommendedEnglishWords: maxRecommendedWords,
    note: "Technical block names and version tokens stay exact; help text uses short everyday sentences. Both EN and FA are reviewed together.",
  },
  english: enStats,
  persian: {
    strings: fa.length,
    longest: fa.reduce(
      (best, item) =>
        item.text.length > best.length ? { key: item.key, length: item.text.length } : best,
      { key: "", length: 0 },
    ),
  },
  placeholderMismatch,
  reviewedLocales: ["en", "fa"],
  ok: placeholderMismatch === 0 && enStats.jargonHits.length === 0,
};
console.log(JSON.stringify(report, null, 2));
if (!report.ok) {
  console.error(
    `Plain-language audit failed: jargon=${enStats.jargonHits.length}, placeholders=${placeholderMismatch}`,
  );
  process.exit(1);
}
