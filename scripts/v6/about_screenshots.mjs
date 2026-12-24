#!/usr/bin/env node
/* global window, document, getComputedStyle */
// Stage 65 evidence: About section and the single creator corner in fa/en.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  pngHasValidHeader,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const outDir = join(root, "docs/screenshots/v6-about");
mkdirSync(outDir, { recursive: true });
const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const rows = [];
let passed = true;

try {
  for (const locale of ["en", "fa"]) {
    const lang = readLocale(root, locale);
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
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
        { settings: { ...REDUCED_SETTINGS, locale, theme, mode: "pro" } },
      );
      await page.reload({ waitUntil: "networkidle" });
      await page.getByRole("button", { name: lang.app.advanced }).click();
      const dialog = page.getByRole("dialog", { name: lang.advanced.title });
      await dialog.waitFor();
      await dialog.locator(".about-section").scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      const state = await page.evaluate((creatorText) => {
        const about = document.querySelector(".about-section");
        const creator = about?.querySelector(".about-creator");
        const all = [...document.querySelectorAll("body *")].filter(
          (node) => node.textContent?.trim() === creatorText && node.children.length === 0,
        );
        const rect = creator?.getBoundingClientRect();
        const style = creator ? getComputedStyle(creator) : null;
        return {
          aboutFound: Boolean(about),
          creatorText: creator?.textContent?.trim() ?? "",
          creatorAtEnd: Boolean(about && creator && about.lastElementChild === creator),
          creatorCount: all.length,
          fontSize: style ? Number.parseFloat(style.fontSize) : 0,
          visible:
            Boolean(rect) &&
            rect.width > 0 &&
            rect.height > 0 &&
            rect.top >= 0 &&
            rect.bottom <= window.innerHeight,
        };
      }, lang.about.creator);
      const ok =
        state.aboutFound &&
        state.creatorText === "Amin · Telegram @mozrd" &&
        state.creatorAtEnd &&
        state.creatorCount === 1 &&
        state.fontSize <= 12 &&
        state.visible;
      if (!ok) passed = false;
      const name = `${locale}-${theme}-about`;
      const file = join(outDir, `${name}.png`);
      await page.screenshot({ path: file });
      const buffer = readFileSync(file);
      if (!pngHasValidHeader(buffer)) throw new Error(`Invalid screenshot ${name}`);
      rows.push({
        name,
        locale,
        theme,
        ok,
        state,
        bytes: buffer.length,
        sha256: createHash("sha256").update(buffer).digest("hex"),
      });
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}

const report = { generatedAt: new Date().toISOString(), passed, rows };
writeFileSync(join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ passed, screenshots: rows.length }, null, 2));
if (!passed) process.exit(1);
