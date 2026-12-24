import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const flat = (v, p = "", out = []) => {
  if (v && typeof v === "object") {
    for (const [k, c] of Object.entries(v)) flat(c, p ? `${p}.${k}` : k, out);
  } else if (typeof v === "string") out.push({ key: p, text: v });
  return out;
};
const files = ["en", "fa"].map((l) => ({
  locale: l,
  path: `apps/studio/src/locales/${l}.json`,
  data: JSON.parse(readFileSync(`${root}/apps/studio/src/locales/${l}.json`, "utf8")),
}));
const patterns = [
  /revolutionary/i,
  /seamless/i,
  /powerful yet simple/i,
  /unlock/i,
  /supercharge/i,
  /effortless/i,
  /cutting-edge/i,
  /انقلابی/,
  /بی‌نظیر/,
  /بی نظیر/,
  /قدرتمند و در عین حال ساده/,
  /تجربه‌ای متفاوت/,
  /\bcozy\b/i,
  /\bserious bot\b/i,
  /\bno stress\b/i,
  /\bmagic/i,
  /\bsuper\b/i,
  /\bgame-chang/i,
  /\bnext-level/i,
  /\bblazing/i,
  /\bsimply\b/i,
  /\beffortless/i,
  /\bdelight/i,
];
const suspicious = [];
for (const f of files) {
  const lines = readFileSync(`${root}/${f.path}`, "utf8").split("\n");
  for (const item of flat(f.data)) {
    const hit = patterns.some((p) => p.test(item.text));
    const promo = item.text.length > 120 || (/\{\{/.test(item.text) && false);
    if (hit) {
      const lineNum = lines.findIndex((l) => l.includes(JSON.stringify(item.text))) + 1;
      suspicious.push({
        locale: f.locale,
        key: item.key,
        line: lineNum || null,
        text: item.text,
        match: patterns.filter((p) => p.test(item.text)).map((p) => String(p)),
      });
    }
  }
}
const readme = [];
for (const file of ["README.md", "README.fa.md"]) {
  const lines = readFileSync(`${root}/${file}`, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (patterns.some((p) => p.test(line))) readme.push({ file, line: i + 1, text: line.trim() });
  });
}
const enFlat = flat(files[0].data);
const longCopy = enFlat.filter((i) => i.text.trim().split(/\s+/).length > 18).slice(0, 25);
writeFileSync(
  `${root}/docs/audit/v6-copy-audit.json`,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      banListHits: suspicious,
      readmeHits: readme,
      longCopy,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify(
    { banListHits: suspicious.length, readmeHits: readme.length, suspicious, readme, longCopy },
    null,
    2,
  ),
);
