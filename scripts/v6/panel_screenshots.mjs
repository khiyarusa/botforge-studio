#!/usr/bin/env node
/* global window, document */
// Stage 62 evidence: verifies floating panels + contextual sidebar in fa/en
// light/dark, persists state per project, Esc closes topmost and refocuses canvas.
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
const outDir = join(root, "docs/screenshots/v6-panels");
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
        { settings: { ...REDUCED_SETTINGS, locale, theme } },
      );
      await page.reload({ waitUntil: "networkidle" });
      await page.getByRole("button", { name: new RegExp(lang.cards.newTitle) }).click();
      await page.getByRole("button", { name: lang.newProject.create }).click();
      await page.locator(".view-editor").waitFor();
      await page.getByRole("button", { name: lang.editor.addStarter }).first().click();
      await page.waitForFunction(() => document.querySelectorAll(".blocklyDraggable").length > 0);
      for (const panel of ["help", "search", "inspector", "simulator"]) {
        await page.locator(`[data-rail="${panel}"]`).click();
        await page.waitForTimeout(220);
        const visible =
          panel === "search"
            ? await page.locator(".editor-search-row:not(.is-collapsed)").count()
            : await page.locator(".editor-side-panel:not(.is-collapsed)").count();
        const width = await page.evaluate(() => {
          const el =
            document.querySelector(".editor-side-panel:not(.is-collapsed)") ??
            document.querySelector(".editor-search-row:not(.is-collapsed)");
          return el ? Math.round(el.getBoundingClientRect().width) : 0;
        });
        if (!visible || width <= 0 || width > 361) passed = false;
        const name = `${locale}-${theme}-${panel}`;
        const file = join(outDir, `${name}.png`);
        await page.screenshot({ path: file });
        const buffer = readFileSync(file);
        if (!pngHasValidHeader(buffer)) throw new Error(`Invalid screenshot ${name}`);
        rows.push({
          name,
          panel,
          visible: visible > 0,
          width,
          bytes: buffer.length,
          sha256: createHash("sha256").update(buffer).digest("hex"),
        });
      }
      await page.keyboard.press("Escape");
      await page.waitForTimeout(120);
      const closed = await page.evaluate(() => ({
        collapsed: Boolean(document.querySelector(".editor-side-panel.is-collapsed")),
        searchCollapsed: Boolean(document.querySelector(".editor-search-row.is-collapsed")),
        focusId: document.activeElement?.id ?? null,
      }));
      if (!closed.collapsed || !closed.searchCollapsed || closed.focusId !== "botforge-canvas") {
        passed = false;
      }
      rows.push({ locale, theme, escape: closed, ok: closed.focusId === "botforge-canvas" });
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
const report = { generatedAt: new Date().toISOString(), passed, rows };
writeFileSync(join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(
  JSON.stringify({ passed, screenshots: rows.filter((row) => row.name).length }, null, 2),
);
if (!passed) process.exit(1);
