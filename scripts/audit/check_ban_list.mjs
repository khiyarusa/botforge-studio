#!/usr/bin/env node
// Stage 65 CI gate: bans AI-marketing phrases in EN/FA locales, README intros
// and About copy. `--self-test` plants each phrase in memory and must fail.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.cwd());
export const BANNED_PATTERNS = [
  { name: "en-revolutionary", pattern: /\brevolutionary\b/i },
  { name: "en-seamless", pattern: /\bseamless\b/i },
  { name: "en-powerful-yet-simple", pattern: /\bpowerful yet simple\b/i },
  { name: "en-unlock", pattern: /\bunlock(s|ed|ing)?\b/i },
  { name: "en-supercharge", pattern: /\bsupercharg(e|es|ed|ing)\b/i },
  { name: "en-effortless", pattern: /\beffortless(ly)?\b/i },
  { name: "en-cutting-edge", pattern: /\bcutting[- ]edge\b/i },
  { name: "en-serious-bot", pattern: /\bserious bot\b/i },
  { name: "en-cozy", pattern: /\bcozy\b/i },
  { name: "en-no-stress", pattern: /\bno stress\b/i },
  { name: "en-generic-error", pattern: /\bsomething went wrong\b/i },
  { name: "fa-revolutionary", pattern: /انقلابی/ },
  { name: "fa-unmatched", pattern: /بی‌نظیر/ },
  { name: "fa-powerful-yet-simple", pattern: /قدرتمند و در عین حال ساده/ },
  { name: "fa-different-experience", pattern: /تجربه‌ای متفاوت/ },
  { name: "fa-cozy", pattern: /دنج/ },
  { name: "fa-no-stress", pattern: /بدون استرس/ },
  { name: "fa-serious-bot", pattern: /ربات جدی(?!د)/ },
  { name: "fa-generic-error", pattern: /مشکلی پیش آمد|خطایی رخ داد/ },
];

export function scanText(file, text) {
  const hits = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const rule of BANNED_PATTERNS) {
      if (rule.pattern.test(line)) hits.push({ file, line: index + 1, rule: rule.name });
    }
  });
  return hits;
}

function flatten(value, prefix = "", out = []) {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else if (typeof value === "string") out.push({ key: prefix, text: value });
  return out;
}

const SAMPLES = {
  "en-revolutionary": "A revolutionary wizard",
  "en-seamless": "Seamless workflow",
  "en-powerful-yet-simple": "Powerful yet simple editor",
  "en-unlock": "Unlock the power",
  "en-supercharge": "Supercharge your bot",
  "en-effortless": "Effortless exports",
  "en-cutting-edge": "Cutting-edge builder",
  "en-serious-bot": "Ship a serious bot",
  "en-cozy": "A cozy workspace",
  "en-no-stress": "No stress here",
  "en-generic-error": "Something went wrong.",
  "fa-revolutionary": "یک ابزار انقلابی",
  "fa-unmatched": "رابط بی‌نظیر",
  "fa-powerful-yet-simple": "قدرتمند و در عین حال ساده",
  "fa-different-experience": "تجربه‌ای متفاوت",
  "fa-cozy": "کارگاه دنج",
  "fa-no-stress": "بدون استرس",
  "fa-serious-bot": "ربات جدی",
  "fa-generic-error": "مشکلی پیش آمد",
};

function selfTest() {
  const misses = [];
  for (const rule of BANNED_PATTERNS) {
    const hits = scanText("<self-test>", SAMPLES[rule.name] ?? "");
    if (!hits.some((hit) => hit.rule === rule.name)) misses.push(rule.name);
  }
  const clean = scanText("<self-test>", "Drag blocks, test the bot, export Python.");
  if (clean.length !== 0) misses.push("clean-copy-false-positive");
  return { passed: misses.length === 0, checkedRules: BANNED_PATTERNS.length, misses };
}

const args = new Set(process.argv.slice(2));
if (args.has("--self-test")) {
  const result = selfTest();
  console.log(JSON.stringify(result, null, 2));
  if (!result.passed) process.exit(1);
  process.exit(0);
}

const files = [
  join(root, "apps/studio/src/locales/en.json"),
  join(root, "apps/studio/src/locales/fa.json"),
  join(root, "README.md"),
  join(root, "README.fa.md"),
];
const hits = [];
const exceptions = [];
for (const file of files) {
  const text = readFileSync(file, "utf8");
  if (file.endsWith("en.json") || file.endsWith("fa.json")) {
    // About lives in the locale files; all values are covered by the scan.
    hits.push(
      ...scanText(
        file,
        flatten(JSON.parse(text))
          .map((item) => `${item.key}: ${item.text}`)
          .join("\n"),
      ),
    );
  } else {
    hits.push(...scanText(file, text));
  }
}
// The creator corner must appear only in the two About locale entries and no README.
for (const file of [join(root, "README.md"), join(root, "README.fa.md")]) {
  if (readFileSync(file, "utf8").includes("Amin · Telegram @mozrd")) {
    hits.push({ file, line: 1, rule: "creator-corner-outside-about" });
  }
}
const report = {
  passed: hits.length === 0,
  filesScanned: files.length,
  rules: BANNED_PATTERNS.length,
  hits,
  exceptions,
};
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exit(1);
