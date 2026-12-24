#!/usr/bin/env node
/* global window, document, getComputedStyle, location, requestAnimationFrame */
// Stage 64 screenshot regression matrix:
// fa/en x light/dark x widths {1024,1280,1440} x text scale {100%,125%}.
// Captures main screens, panel-open states and long-text fixtures; runs the DOM
// vertical-letter guard on every screen; PNG diffs against the committed
// manifest fail CI. Regenerate intentionally with `--update` and record why in
// PROGRESS.md.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { PNG } from "pngjs";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  pngHasValidHeader,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const args = new Set(process.argv.slice(2));
const update = args.has("--update");
const outIndex = process.argv.indexOf("--out");
const outFile = outIndex >= 0 ? resolve(root, process.argv[outIndex + 1]) : null;
const shotsDir = join(root, "artifacts/v6-screenshots");
const manifestPath = join(root, "docs/review/v6-matrix.sha256.json");
const baselineDir = join(root, "docs/review/v6-text-matrix");
mkdirSync(shotsDir, { recursive: true });

// Quarter-size averaged thumbnails make visual diffs deterministic across
// Chromium runs while still catching any text, layout or colour change.
const THUMB_FACTOR = 4;
function makeThumbnail(file) {
  const source = PNG.sync.read(readFileSync(file));
  const width = Math.floor(source.width / THUMB_FACTOR);
  const height = Math.floor(source.height / THUMB_FACTOR);
  const data = Buffer.alloc(width * height * 4);
  const area = THUMB_FACTOR * THUMB_FACTOR;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sum = [0, 0, 0, 0];
      for (let dy = 0; dy < THUMB_FACTOR; dy += 1) {
        for (let dx = 0; dx < THUMB_FACTOR; dx += 1) {
          const index = ((y * THUMB_FACTOR + dy) * source.width + x * THUMB_FACTOR + dx) * 4;
          for (let channel = 0; channel < 4; channel += 1)
            sum[channel] += source.data[index + channel];
        }
      }
      const out = (y * width + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) {
        data[out + channel] = Math.round(sum[channel] / area);
      }
    }
  }
  return { width, height, data, png: PNG.sync.write({ width, height, data }) };
}

function compareThumbnails(name, thumbnail) {
  const baselineFile = join(baselineDir, `${name}.png`);
  if (!existsSync(baselineFile)) return { name, error: "missing-baseline" };
  const baseline = PNG.sync.read(readFileSync(baselineFile));
  if (baseline.width !== thumbnail.width || baseline.height !== thumbnail.height) {
    return { name, error: "dimensions" };
  }
  let changedPixels = 0;
  let maxDelta = 0;
  for (let i = 0; i < thumbnail.data.length; i += 4) {
    let pixelDelta = 0;
    for (let channel = 0; channel < 3; channel += 1) {
      pixelDelta = Math.max(
        pixelDelta,
        Math.abs(thumbnail.data[i + channel] - baseline.data[i + channel]),
      );
    }
    if (pixelDelta > 12) changedPixels += 1;
    maxDelta = Math.max(maxDelta, pixelDelta);
  }
  const allowed = Math.max(8, Math.round(thumbnail.width * thumbnail.height * 0.0005));
  return { name, changedPixels, maxDelta, allowed, ok: changedPixels <= allowed };
}

function collectViolations() {
  const violations = [];
  const skipTags = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "SVG",
    "PATH",
    "CANVAS",
    "TEXTAREA",
    "INPUT",
  ]);
  for (const element of document.querySelectorAll("body *")) {
    if (skipTags.has(element.tagName)) continue;
    if (element.closest(".visually-hidden, .skip-link, [aria-hidden='true']")) continue;
    const ownText = [...element.childNodes]
      .filter((node) => node.nodeType === 3)
      .map((node) => node.textContent ?? "")
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    if (ownText.length < 5) continue;
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0)
      continue;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (rect.bottom < -200 || rect.top > window.innerHeight + 200) continue;
    const fontSize = parseFloat(style.fontSize) || 16;
    const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.3;
    const lines = rect.height / Math.max(1, lineHeight);
    let reason = null;
    if (rect.width < fontSize * 1.2) reason = "narrow-column";
    else if (/^vertical-/.test(style.writingMode || "")) reason = "vertical-writing-mode";
    else if (style.wordBreak === "break-all" && lines > 1) reason = "word-break-break-all";
    else if (ownText.length <= 40 && lines > 3.2) reason = "short-label-over-3-lines";
    if (reason) {
      violations.push({
        reason,
        tag: element.tagName.toLowerCase(),
        className: typeof element.className === "string" ? element.className.slice(0, 80) : "",
        text: ownText.slice(0, 60),
        width: Math.round(rect.width * 10) / 10,
        lines: Math.round(lines * 10) / 10,
      });
    }
  }
  return { violations, href: location.href };
}

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const rows = [];
const violations = [];
const LONG_NAME = {
  en: "My very long neighborhood shop bot with orders, reminders and a friendly welcome",
  fa: "ربات فروشگاه محله من با سفارش‌ها، یادآوری‌ها و پیام خوش‌آمدگویی طولانی",
};

async function shot(page, name, meta) {
  await page.evaluate(async () => {
    let style = document.getElementById("v6-shot-stable");
    if (!style) {
      style = document.createElement("style");
      style.id = "v6-shot-stable";
      style.textContent =
        "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important;scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}";
      document.head.append(style);
    }
    for (const node of document.querySelectorAll(
      ".chat-log,.editor-side-panel,.editor-search-row,dialog",
    )) {
      node.scrollTop = 0;
      node.scrollLeft = 0;
    }
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
    );
  });
  await page.waitForTimeout(320);
  const dom = await page.evaluate(collectViolations);
  for (const item of dom.violations) {
    violations.push({ name, ...item });
  }
  const file = join(shotsDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  const buffer = readFileSync(file);
  if (!pngHasValidHeader(buffer)) throw new Error(`Invalid screenshot ${name}`);
  rows.push({
    ...meta,
    name,
    bytes: buffer.length,
    sha256: createHash("sha256").update(buffer).digest("hex"),
    domViolations: dom.violations.length,
  });
}

async function captureCombo(page, lang, prefix, settingsMeta) {
  const click = (name, options) =>
    page
      .getByRole("button", { name, ...options })
      .first()
      .click();
  const waitHeading = (name) => page.getByRole("heading", { name }).waitFor();

  await waitHeading(lang.app.homeTitle);
  await shot(page, `${prefix}-home`, settingsMeta);

  await page.keyboard.press("Control+k");
  await page.getByRole("dialog", { name: lang.palette.title }).waitFor();
  await shot(page, `${prefix}-palette`, settingsMeta);
  await page.keyboard.press("Escape");

  await click(new RegExp(lang.cards.learnTitle));
  await waitHeading(lang.learn.title);
  await shot(page, `${prefix}-tutorials`, settingsMeta);
  await click(lang.app.backHome);
  await waitHeading(lang.app.homeTitle);

  await click(lang.app.advanced);
  await page.getByRole("dialog", { name: lang.advanced.title }).waitFor();
  await shot(page, `${prefix}-settings`, settingsMeta);
  await click(lang.advanced.close);
  await page.getByRole("dialog", { name: lang.advanced.title }).waitFor({ state: "detached" });
  await waitHeading(lang.app.homeTitle);

  await click(new RegExp(lang.cards.newTitle));
  await waitHeading(lang.newProject.title);
  const nameInput = page.getByLabel(lang.newProject.nameLabel);
  if (await nameInput.count()) await nameInput.fill(LONG_NAME[settingsMeta.locale]);
  await click(lang.newProject.create);
  await page.locator(".view-editor").waitFor();
  await shot(page, `${prefix}-editor-empty`, settingsMeta);

  await click(lang.editor.addStarter);
  await page.waitForFunction(() => document.querySelectorAll(".blocklyDraggable").length > 0);
  await page.waitForTimeout(220);
  await shot(page, `${prefix}-editor-starter`, settingsMeta);

  for (const panel of ["search", "help", "problems", "inspector", "simulator"]) {
    await page.locator(`[data-rail="${panel}"]`).click();
    if (panel === "simulator") {
      const simulator = page.locator('[data-tour="simulator"]');
      if (await simulator.count()) {
        const input = simulator.getByLabel(lang.simulator.inputLabel);
        await input.fill("/start");
        await simulator.getByRole("button", { name: lang.simulator.send }).click();
        await page.waitForTimeout(350);
      }
    }
    await shot(page, `${prefix}-panel-${panel}`, settingsMeta);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(120);
  }

  await click(lang.editor.databaseButton);
  await page.getByRole("dialog", { name: lang.database.title }).waitFor();
  await shot(page, `${prefix}-database`, settingsMeta);
  await click(lang.database.close, { exact: true });
  await page.getByRole("dialog", { name: lang.database.title }).waitFor({ state: "detached" });

  await click(lang.export.button);
  await page.getByRole("dialog", { name: lang.export.title }).waitFor();
  await shot(page, `${prefix}-export`, settingsMeta);
  await click(lang.export.close, { exact: true });
  await page.getByRole("dialog", { name: lang.export.title }).waitFor({ state: "detached" });

  await click(lang.libraries.button);
  await page.getByRole("dialog", { name: lang.libraries.title }).waitFor();
  await shot(page, `${prefix}-libraries`, settingsMeta);
  await click(lang.libraries.close, { exact: true });
  await page.getByRole("dialog", { name: lang.libraries.title }).waitFor({ state: "detached" });

  await click(lang.app.backHome);
  await waitHeading(lang.app.homeTitle);
  await click(lang.home.moreChoices);
  await click(new RegExp(lang.cards.templatesTitle));
  await waitHeading(lang.templates.title);
  await click(lang.templates.useLabel.replace("{{name}}", lang.templates.scoreName));
  await click(lang.newProject.create);
  await page.locator(".view-editor").waitFor();
  await page.waitForFunction(() => document.querySelectorAll(".blocklyDraggable").length > 2);
  await shot(page, `${prefix}-editor-example`, settingsMeta);
}

const onlyIndex = process.argv.indexOf("--only");
const onlyCombo = onlyIndex >= 0 ? process.argv[onlyIndex + 1] : null;
const combos = ["en", "fa"]
  .flatMap((locale) =>
    ["light", "dark"].flatMap((theme) =>
      [1024, 1280, 1440].flatMap((width) =>
        [100, 125].map((scale) => ({
          locale,
          theme,
          width,
          height: 800,
          scale,
          textSize: scale === 125 ? "xlarge" : "normal",
        })),
      ),
    ),
  )
  .filter(
    (combo) =>
      !onlyCombo || `${combo.locale}-${combo.theme}-${combo.width}-t${combo.scale}` === onlyCombo,
  );
try {
  for (const combo of combos) {
    const lang = readLocale(root, combo.locale);
    const context = await browser.newContext({
      viewport: { width: combo.width, height: combo.height },
      reducedMotion: "reduce",
    });
    await context.addInitScript(() => {
      const RealDate = Date;
      const fixed = 1798070400000;
      class FixedDate extends RealDate {
        constructor(...args) {
          if (args.length === 0) super(fixed);
          else super(...args);
        }
        static now() {
          return fixed;
        }
      }
      window.Date = FixedDate;
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    await page.evaluate(
      ({ settings, locale, theme, textSize }) => {
        window.localStorage.clear();
        window.localStorage.setItem(
          "botforge.settings.v1",
          JSON.stringify({ ...settings, locale, theme, textSize }),
        );
      },
      {
        settings: REDUCED_SETTINGS,
        locale: combo.locale,
        theme: combo.theme,
        textSize: combo.textSize,
      },
    );
    await page.reload({ waitUntil: "networkidle" });
    const meta = {
      locale: combo.locale,
      theme: combo.theme,
      width: combo.width,
      textScale: combo.scale,
    };
    const prefix = `${combo.locale}-${combo.theme}-${combo.width}-t${combo.scale}`;
    try {
      await captureCombo(page, lang, prefix, meta);
    } catch (error) {
      rows.push({ name: `${prefix}-FAILED`, error: String(error) });
      throw error;
    }
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}

const hashes = Object.fromEntries(rows.map((row) => [row.name, row.sha256]));
const thumbHashes = {};
let diffs = [];
let passed = violations.length === 0;
if (update) {
  mkdirSync(baselineDir, { recursive: true });
  mkdirSync(dirname(manifestPath), { recursive: true });
  for (const row of rows) {
    const thumbnail = makeThumbnail(join(shotsDir, `${row.name}.png`));
    writeFileSync(join(baselineDir, `${row.name}.png`), thumbnail.png);
    thumbHashes[row.name] = createHash("sha256").update(thumbnail.png).digest("hex");
  }
  writeFileSync(
    manifestPath,
    `${JSON.stringify(
      {
        format: "botforge.screenshot-matrix.v6.stage64",
        count: rows.length,
        combos: 24,
        screensPerCombo: rows.length / 24,
        thumbnailFactor: THUMB_FACTOR,
        pixelTolerance: "0.05% of thumbnail pixels above delta 12",
        hashes,
        thumbHashes,
      },
      null,
      2,
    )}\n`,
  );
} else if (!existsSync(manifestPath)) {
  throw new Error(
    `Missing ${manifestPath}; generate intentionally with node scripts/v6/screenshot_matrix.mjs --update`,
  );
} else {
  const approved = JSON.parse(readFileSync(manifestPath, "utf8"));
  const names = new Set([
    ...Object.keys(approved.thumbHashes ?? {}),
    ...rows.map((row) => row.name),
  ]);
  for (const name of names) {
    const row = rows.find((item) => item.name === name);
    if (!row) {
      diffs.push({ name, error: "missing-screenshot" });
      continue;
    }
    const result = compareThumbnails(name, makeThumbnail(join(shotsDir, `${name}.png`)));
    if (!result.ok) diffs.push(result);
  }
  if (diffs.length > 0) {
    console.error(`v6 screenshot matrix diffs (${diffs.length}): ${JSON.stringify(diffs)}`);
    passed = false;
  }
}
if (violations.length > 0) {
  console.error(`v6 matrix DOM text-layout violations (${violations.length}):`);
  for (const item of violations.slice(0, 30)) console.error(JSON.stringify(item));
}

const report = {
  generatedAt: new Date().toISOString(),
  mode: update ? "update" : "check",
  combos: combos.length,
  widthSet: [1024, 1280, 1440],
  textScales: [100, 125],
  screenshots: rows,
  count: rows.length,
  domViolations: violations,
  diffs,
  passed,
};
if (outFile) {
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
}
console.log(
  JSON.stringify(
    {
      count: rows.length,
      combos: combos.length,
      domViolations: violations.length,
      diffs: diffs.length,
      passed,
      updated: update,
    },
    null,
    2,
  ),
);
if (!passed) process.exit(1);
