#!/usr/bin/env node
/* global window, document */
// Stage 60 canvas-share harness. Measures the editing canvas share of the
// viewport across viewports, locales and themes. Prints a JSON report and
// writes docs/bench/v6-canvas-share.json. Stage 60 runs with --expected-fail
// (the old shell is below 85%); from stage 61 it is a hard CI gate.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const EXPECTED_FAIL_UNTIL = "stage-61";
const args = new Set(process.argv.slice(2));
const expectedFail = args.has("--expected-fail");
const selfTest = args.has("--self-test");
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0
    ? resolve(root, process.argv[outIndex + 1] ?? "docs/bench/v6-canvas-share.json")
    : join(root, "docs/bench/v6-canvas-share.json");

/** requires: geometry of viewport and canvas with positive dimensions.
 *  ensures: returns canvas area / viewport area clamped to [0, 1]. */
export function canvasShare(viewport, canvas) {
  if (!(viewport.width > 0 && viewport.height > 0)) throw new Error("invalid viewport");
  if (!(canvas.width > 0 && canvas.height > 0)) throw new Error("invalid canvas");
  const share = (canvas.width * canvas.height) / (viewport.width * viewport.height);
  return Math.max(0, Math.min(1, share));
}

function selfTestGate() {
  const pass90 = canvasShare({ width: 1000, height: 800 }, { width: 900, height: 800 });
  const fail70 = canvasShare({ width: 1000, height: 800 }, { width: 700, height: 800 });
  if (pass90 < 0.85) throw new Error(`synthetic 90% fixture failed: ${pass90}`);
  if (fail70 >= 0.85) throw new Error(`synthetic 70% fixture wrongly passed: ${fail70}`);
  console.log(JSON.stringify({ selfTest: true, pass90, fail70, ok: true }, null, 2));
}

if (selfTest) {
  selfTestGate();
} else {
  const en = readLocale(root, "en");
  const server = await startStudioServer(root);
  const browser = await launchStudioBrowser();
  const viewports = [
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ];
  const rows = [];
  try {
    for (const locale of ["en", "fa"]) {
      for (const theme of ["light", "dark"]) {
        for (const viewport of viewports) {
          const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
          const page = await context.newPage();
          page.setDefaultTimeout(25000);
          await page.goto(server.baseUrl, { waitUntil: "networkidle" });
          await page.evaluate(
            ({ settings }) => {
              window.localStorage.clear();
              window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
            },
            { settings: { ...REDUCED_SETTINGS, locale, theme } },
          );
          await page.reload({ waitUntil: "networkidle" });
          const lang = locale === "fa" ? readLocale(root, "fa") : en;
          await page.getByRole("button", { name: new RegExp(lang.cards.newTitle) }).click();
          await page.getByRole("button", { name: lang.newProject.create }).click();
          await page.locator(".view-editor").waitFor();
          await page.waitForTimeout(350);
          const measured = await page.evaluate(() => {
            const canvas =
              document.querySelector(".workspace-stage") ??
              document.querySelector("#botforge-canvas");
            const rect = canvas ? canvas.getBoundingClientRect() : null;
            const header = document.querySelector(".editor-header")?.getBoundingClientRect();
            const side = document.querySelector(".editor-side-panel")?.getBoundingClientRect();
            return {
              viewport: { width: window.innerWidth, height: window.innerHeight },
              canvas: rect
                ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
                : null,
              headerHeight: header ? Math.round(header.height) : null,
              sideWidth: side ? Math.round(side.width) : null,
            };
          });
          const share = measured.canvas ? canvasShare(measured.viewport, measured.canvas) : 0;
          rows.push({
            locale,
            theme,
            viewport,
            canvas: measured.canvas,
            share: Number(share.toFixed(4)),
            percent: Number((share * 100).toFixed(1)),
            headerHeight: measured.headerHeight,
            sideWidth: measured.sideWidth,
            pass: share >= 0.85,
          });
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
  const failing = rows.filter((row) => !row.pass);
  const minShare = Math.min(...rows.map((row) => row.share));
  const report = {
    generatedAt: new Date().toISOString(),
    expectedFailUntil: expectedFail ? EXPECTED_FAIL_UNTIL : null,
    threshold: 0.85,
    expectedFail: expectedFail && failing.length > 0,
    passed: failing.length === 0,
    rows,
    minShare: Number(minShare.toFixed(4)),
    failingCount: failing.length,
  };
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    JSON.stringify(
      {
        passed: report.passed,
        expectedFail: report.expectedFail,
        minShare: report.minShare,
        failingCount: report.failingCount,
        report: outFile,
      },
      null,
      2,
    ),
  );
  if (!report.passed && !expectedFail) process.exit(1);
}
