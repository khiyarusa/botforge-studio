#!/usr/bin/env node
/* global window, document */
// Stage 61 evidence: captures the v6 shell (fa/en x light/dark) into
// docs/screenshots/v6-shell/ and asserts the right rail is on the physical
// right in both locales and the canvas share >= 85%.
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
const outDir = join(root, "docs/screenshots/v6-shell");
mkdirSync(outDir, { recursive: true });
const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const rows = [];
let passed = true;
try {
  for (const locale of ["en", "fa"]) {
    const lang = readLocale(root, locale);
    for (const theme of ["light", "dark"]) {
      for (const viewport of [
        { width: 1280, height: 800 },
        { width: 1024, height: 768 },
      ]) {
        const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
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
        await page.getByRole("heading", { name: lang.app.homeTitle }).waitFor();
        if (viewport.width === 1280) {
          await page.waitForTimeout(200);
          await page.screenshot({
            path: join(outDir, `${locale}-${theme}-home.png`),
          });
        }
        await page.getByRole("button", { name: new RegExp(lang.cards.newTitle) }).click();
        await page.getByRole("button", { name: lang.newProject.create }).click();
        await page.locator(".view-editor").waitFor();
        await page.waitForTimeout(300);
        const metrics = await page.evaluate(() => {
          const canvas = document.querySelector(".workspace-stage")?.getBoundingClientRect();
          const rail = document.querySelector(".editor-right-rail")?.getBoundingClientRect();
          const topbar = document.querySelector(".editor-header")?.getBoundingClientRect();
          return {
            canvas: canvas
              ? { x: canvas.x, y: canvas.y, width: canvas.width, height: canvas.height }
              : null,
            rail: rail ? { x: rail.x, y: rail.y, width: rail.width, height: rail.height } : null,
            topbar: topbar ? { height: topbar.height } : null,
            viewport: { width: window.innerWidth, height: window.innerHeight },
          };
        });
        const share = metrics.canvas
          ? (metrics.canvas.width * metrics.canvas.height) /
            (metrics.viewport.width * metrics.viewport.height)
          : 0;
        const railRight = metrics.rail
          ? Math.abs(metrics.rail.x + metrics.rail.width - metrics.viewport.width) <= 1
          : false;
        const topbarOk = Boolean(metrics.topbar && metrics.topbar.height <= 44.5);
        const shareOk = share >= 0.85;
        const ok = railRight && topbarOk && shareOk;
        if (!ok) passed = false;
        if (viewport.width === 1280) {
          const name = `${locale}-${theme}-editor`;
          const file = join(outDir, `${name}.png`);
          await page.screenshot({ path: file });
          const buffer = readFileSync(file);
          if (!pngHasValidHeader(buffer)) throw new Error(`Invalid screenshot ${name}`);
          rows.push({
            name,
            locale,
            theme,
            bytes: buffer.length,
            sha256: createHash("sha256").update(buffer).digest("hex"),
          });
        }
        rows.push({
          locale,
          theme,
          viewport,
          share: Number(share.toFixed(4)),
          railRight,
          topbarHeight: metrics.topbar?.height ?? null,
          ok,
        });
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  await server.close();
}
const report = { generatedAt: new Date().toISOString(), passed, rows };
writeFileSync(join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ passed, rows: rows.filter((row) => "ok" in row) }, null, 2));
if (!passed) process.exit(1);
