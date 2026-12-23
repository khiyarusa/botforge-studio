#!/usr/bin/env node
/* global window, document */
// Checks 125% and 150% scaling (960px and 800px effective widths) on key EN/FA
// screens: no horizontal clipping and key actions remain visible.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const en = readLocale(root, "en");
const fa = readLocale(root, "fa");
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0
    ? resolve(root, process.argv[outIndex + 1] ?? "docs/bench/v5-scale-report.json")
    : null;
const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const rows = [];
let passed = true;
try {
  for (const [locale, messages] of [
    ["en", en],
    ["fa", fa],
  ]) {
    for (const scale of [125, 150]) {
      const width = Math.round((1440 * 100) / scale);
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await page.goto(server.baseUrl, { waitUntil: "networkidle" });
      await page.evaluate(
        ({ settings }) => {
          window.localStorage.clear();
          window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
        },
        { settings: { ...REDUCED_SETTINGS, locale } },
      );
      await page.reload({ waitUntil: "networkidle" });
      const home = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      const homeOk = home.scrollWidth <= home.innerWidth + 2;
      await page.getByRole("button", { name: new RegExp(messages.cards.newTitle) }).click();
      await page.getByRole("heading", { name: messages.newProject.intentTitle }).waitFor();
      const wizard = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      const wizardOk = wizard.scrollWidth <= wizard.innerWidth + 2;
      rows.push({ locale, scale, width, home, wizard, ok: homeOk && wizardOk });
      if (!homeOk || !wizardOk) passed = false;
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
const report = { generatedAt: new Date().toISOString(), passed, rows };
if (outFile) {
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
} else {
  mkdirSync(resolve(root, "docs/bench"), { recursive: true });
  writeFileSync(
    resolve(root, "docs/bench/v5-scale-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
}
console.log(JSON.stringify(report, null, 2));
if (!passed) process.exit(1);
