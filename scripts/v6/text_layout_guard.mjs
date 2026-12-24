#!/usr/bin/env node
/* global window, document, getComputedStyle, location */
// Stage 60 DOM text-layout guard: catches the vertical-letter text bug class
// (short labels wrapped into vertical columns or prose squeezed below 2ch).
// --self-test loads synthetic fixtures; normal mode scans real screens and
// writes docs/bench/v6-text-layout-guard.json. Stage 60 runs --expected-fail;
// stage 64 removes the flag and makes it a hard gate.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const EXPECTED_FAIL_UNTIL = "stage-64";
const args = new Set(process.argv.slice(2));
const expectedFail = args.has("--expected-fail");
const selfTest = args.has("--self-test");
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0
    ? resolve(root, process.argv[outIndex + 1] ?? "docs/bench/v6-text-layout-guard.json")
    : join(root, "docs/bench/v6-text-layout-guard.json");

// runs inside the browser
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
  const all = document.querySelectorAll("body *");
  for (const element of all) {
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
    const narrow = rect.width < fontSize * 1.2;
    const verticalWriting = /^vertical-/.test(style.writingMode || "");
    const breakAll = style.wordBreak === "break-all";
    const shortLabel = ownText.length <= 40;
    let reason = null;
    if (narrow) reason = "narrow-column";
    else if (verticalWriting) reason = "vertical-writing-mode";
    else if (breakAll && lines > 1) reason = "word-break-break-all";
    else if (shortLabel && lines > 3.2) reason = "short-label-over-3-lines";
    if (reason) {
      violations.push({
        reason,
        tag: element.tagName.toLowerCase(),
        className: typeof element.className === "string" ? element.className.slice(0, 80) : "",
        text: ownText.slice(0, 60),
        width: Math.round(rect.width * 10) / 10,
        height: Math.round(rect.height * 10) / 10,
        fontSize,
        lines: Math.round(lines * 10) / 10,
        writingMode: style.writingMode,
        wordBreak: style.wordBreak,
      });
    }
  }
  return { violations, scannedAt: location.href };
}

const browser = await launchStudioBrowser();
try {
  if (selfTest) {
    const page = await browser.newPage();
    await page.setContent(`
      <style>body{font:16px sans-serif} .bad{width:10px;word-break:break-all} .vert{writing-mode:vertical-rl}</style>
      <div class="fixture-good">A normal readable label in a wide box.</div>
      <div class="bad">Hello world label</div>
      <div class="vert">Vertical letters</div>
    `);
    const bad = await page.evaluate(collectViolations);
    if (bad.violations.length < 2) {
      throw new Error(`Synthetic vertical-letter fixture not caught: ${JSON.stringify(bad)}`);
    }
    await page.setContent(
      `<div style="width:240px;font:16px sans-serif">Normal readable text here.</div>`,
    );
    const good = await page.evaluate(collectViolations);
    if (good.violations.length !== 0) {
      throw new Error(`Synthetic good fixture wrongly flagged: ${JSON.stringify(good)}`);
    }
    await page.close();
    console.log(
      JSON.stringify(
        {
          selfTest: true,
          badCaught: bad.violations.length,
          goodViolations: good.violations.length,
          ok: true,
        },
        null,
        2,
      ),
    );
  } else {
    const en = readLocale(root, "en");
    const server = await startStudioServer(root);
    const rows = [];
    try {
      for (const locale of ["en", "fa"]) {
        for (const theme of ["light", "dark"]) {
          const lang = locale === "fa" ? readLocale(root, "fa") : en;
          const context = await browser.newContext({
            viewport: { width: 1280, height: 800 },
            reducedMotion: "reduce",
          });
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
          const scan = async (screen) => {
            await page.waitForTimeout(200);
            const result = await page.evaluate(collectViolations);
            rows.push({
              locale,
              theme,
              screen,
              count: result.violations.length,
              violations: result.violations.slice(0, 20),
            });
          };
          await scan("home");
          await page.getByRole("button", { name: new RegExp(lang.cards.newTitle) }).click();
          await page.getByRole("button", { name: lang.newProject.create }).click();
          await page.locator(".view-editor").waitFor();
          await scan("editor");
          for (const panel of ["search", "help", "problems", "inspector", "simulator"]) {
            await page.locator(`[data-rail="${panel}"]`).click();
            await scan(`panel-${panel}`);
          }
          await page.keyboard.press("Escape");
          await page.getByRole("button", { name: lang.editor.databaseButton }).click();
          await page.getByRole("dialog", { name: lang.database.title }).waitFor();
          await scan("database");
          await page.getByRole("button", { name: lang.database.close, exact: true }).click();
          await page.getByRole("button", { name: lang.export.button }).first().click();
          await page.getByRole("dialog", { name: lang.export.title }).waitFor();
          await scan("export");
          await page.getByRole("button", { name: lang.export.close }).last().click();
          await page.getByRole("button", { name: lang.app.advanced }).click();
          await page.getByRole("dialog", { name: lang.advanced.title }).waitFor();
          await scan("settings");
          await context.close();
        }
      }
    } finally {
      await server.close();
    }
    const failing = rows.filter((row) => row.count > 0);
    const report = {
      generatedAt: new Date().toISOString(),
      expectedFailUntil: expectedFail ? EXPECTED_FAIL_UNTIL : null,
      passed: failing.length === 0,
      expectedFail: expectedFail && failing.length > 0,
      screensScanned: rows.length,
      totalViolations: rows.reduce((sum, row) => sum + row.count, 0),
      rows,
    };
    mkdirSync(dirname(outFile), { recursive: true });
    writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
    console.log(
      JSON.stringify(
        {
          passed: report.passed,
          expectedFail: report.expectedFail,
          screensScanned: report.screensScanned,
          totalViolations: report.totalViolations,
          failing: failing.map((row) => `${row.locale}-${row.theme}-${row.screen}:${row.count}`),
          report: outFile,
        },
        null,
        2,
      ),
    );
    if (!report.passed && !expectedFail) process.exitCode = 1;
  }
} finally {
  await browser.close();
}
