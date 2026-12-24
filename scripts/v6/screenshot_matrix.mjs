#!/usr/bin/env node
/* global window, document */
// Stage 60 screenshot matrix runner: fa/en x light/dark x widths {1024,1280,1440}.
// `--baseline` captures the 1280x800 v6 baseline review set (main screens,
// fa/en, light/dark) into docs/screenshots/v6-baseline/. Matrix mode records
// a hash manifest for regression comparison (diffs become blocking in stage 64).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  pngHasValidHeader,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const args = new Set(process.argv.slice(2));
const baseline = args.has("--baseline");
const outIndex = process.argv.indexOf("--out");
const outFile = outIndex >= 0 ? resolve(root, process.argv[outIndex + 1]) : null;
const shotsDir = baseline
  ? join(root, "docs/screenshots/v6-baseline")
  : join(root, "artifacts/v6-screenshots");
mkdirSync(shotsDir, { recursive: true });

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const rows = [];

async function shot(page, name) {
  await page.waitForTimeout(260);
  const file = join(shotsDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  const buffer = readFileSync(file);
  if (!pngHasValidHeader(buffer)) throw new Error(`Invalid screenshot ${name}`);
  rows.push({
    name,
    bytes: buffer.length,
    sha256: createHash("sha256").update(buffer).digest("hex"),
  });
}

async function captureCombo(page, lang, prefix) {
  const click = (name, options) =>
    page
      .getByRole("button", { name, ...options })
      .first()
      .click();
  const waitHeading = (name) => page.getByRole("heading", { name }).waitFor();

  await waitHeading(lang.app.homeTitle);
  await shot(page, `${prefix}-home`);

  await page.keyboard.press("Control+k");
  await page.getByRole("dialog", { name: lang.palette.title }).waitFor();
  await shot(page, `${prefix}-palette`);
  await page.keyboard.press("Escape");

  await click(new RegExp(lang.cards.learnTitle));
  await waitHeading(lang.learn.title);
  await shot(page, `${prefix}-tutorials`);
  await click(lang.app.backHome);
  await waitHeading(lang.app.homeTitle);

  await click(lang.app.advanced);
  await page.getByRole("dialog", { name: lang.advanced.title }).waitFor();
  await shot(page, `${prefix}-settings`);
  await click(lang.advanced.close);
  await page.getByRole("dialog", { name: lang.advanced.title }).waitFor({ state: "detached" });
  await waitHeading(lang.app.homeTitle);

  await click(new RegExp(lang.cards.newTitle));
  await waitHeading(lang.newProject.title);
  await click(lang.newProject.create);
  await page.locator(".view-editor").waitFor();
  await shot(page, `${prefix}-editor-empty`);

  await click(lang.editor.databaseButton);
  await page.getByRole("dialog", { name: lang.database.title }).waitFor();
  await shot(page, `${prefix}-database`);
  await click(lang.database.close, { exact: true });
  await page.getByRole("dialog", { name: lang.database.title }).waitFor({ state: "detached" });

  await click(lang.export.button);
  await page.getByRole("dialog", { name: lang.export.title }).waitFor();
  await shot(page, `${prefix}-export`);
  await click(lang.export.close, { exact: true });
  await page.getByRole("dialog", { name: lang.export.title }).waitFor({ state: "detached" });

  await click(lang.libraries.button);
  await page.getByRole("dialog", { name: lang.libraries.title }).waitFor();
  await shot(page, `${prefix}-inspector`);
  await click(lang.libraries.close, { exact: true });
  await page.getByRole("dialog", { name: lang.libraries.title }).waitFor({ state: "detached" });

  await page.locator('[data-rail="simulator"]').click();
  const simulator = page.locator('[data-tour="simulator"]');
  if (await simulator.count()) {
    const input = simulator.getByLabel(lang.simulator.inputLabel);
    await input.fill("/start");
    await simulator.getByRole("button", { name: lang.simulator.send }).click();
    await page.waitForTimeout(350);
    await shot(page, `${prefix}-simulator`);
  }

  await click(lang.app.backHome);
  await waitHeading(lang.app.homeTitle);
  await click(lang.home.moreChoices);
  await click(new RegExp(lang.cards.templatesTitle));
  await waitHeading(lang.templates.title);
  await click(lang.templates.useLabel.replace("{{name}}", lang.templates.scoreName));
  await click(lang.newProject.create);
  await page.locator(".view-editor").waitFor();
  await page.waitForFunction(() => document.querySelectorAll(".blocklyDraggable").length > 2);
  await shot(page, `${prefix}-editor-example`);
}

try {
  const combos = baseline
    ? [
        { locale: "en", theme: "light", width: 1280, height: 800 },
        { locale: "en", theme: "dark", width: 1280, height: 800 },
        { locale: "fa", theme: "light", width: 1280, height: 800 },
        { locale: "fa", theme: "dark", width: 1280, height: 800 },
      ]
    : ["en", "fa"].flatMap((locale) =>
        ["light", "dark"].flatMap((theme) =>
          [1024, 1280, 1440].map((width) => ({ locale, theme, width, height: 800 })),
        ),
      );
  for (const combo of combos) {
    const lang = readLocale(root, combo.locale);
    const context = await browser.newContext({
      viewport: { width: combo.width, height: combo.height },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    await page.evaluate(
      ({ settings }) => {
        window.localStorage.clear();
        window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
      },
      { settings: { ...REDUCED_SETTINGS, locale: combo.locale, theme: combo.theme } },
    );
    await page.reload({ waitUntil: "networkidle" });
    const prefix = baseline
      ? `${combo.locale}-${combo.theme}`
      : `${combo.locale}-${combo.theme}-${combo.width}`;
    try {
      await captureCombo(page, lang, prefix);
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

const report = {
  generatedAt: new Date().toISOString(),
  mode: baseline ? "baseline-1280x800" : "matrix",
  widthSet: baseline ? [1280] : [1024, 1280, 1440],
  screenshots: rows,
  count: rows.length,
};
if (outFile) {
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
} else if (baseline) {
  writeFileSync(join(shotsDir, "manifest.json"), `${JSON.stringify(report, null, 2)}\n`);
} else {
  const manifestPath = join(root, "docs/review/v6-matrix.sha256.json");
  mkdirSync(dirname(manifestPath), { recursive: true });
  if (existsSync(manifestPath) && args.has("--check")) {
    const approved = JSON.parse(readFileSync(manifestPath, "utf8"));
    const diffs = rows.filter(
      (row) => approved.hashes?.[row.name] && approved.hashes[row.name] !== row.sha256,
    );
    if (diffs.length > 0) {
      console.error(`v6 screenshot matrix diffs: ${diffs.map((row) => row.name).join(", ")}`);
      process.exit(1);
    }
  } else {
    const hashes = Object.fromEntries(rows.map((row) => [row.name, row.sha256]));
    writeFileSync(
      manifestPath,
      `${JSON.stringify({ format: "botforge.screenshot-matrix.v6", count: rows.length, hashes }, null, 2)}\n`,
    );
  }
}
console.log(JSON.stringify({ count: rows.length, baseline, out: shotsDir }, null, 2));
