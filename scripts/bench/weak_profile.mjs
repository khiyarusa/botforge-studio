#!/usr/bin/env node
/* global window */
// Weak-system profile: runs a full offline core flow in Chromium with 4x CPU
// throttling, 128 MB JS heap and no network, then records time and JS heap.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

import {
  REDUCED_SETTINGS,
  findChromium,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const en = readLocale(root, "en");
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0
    ? resolve(root, process.argv[outIndex + 1] ?? "docs/bench/v5-weak-profile-report.json")
    : null;
const server = await startStudioServer(root);
const executablePath = findChromium();
if (!executablePath) throw new Error("Chromium is required for weak profile");
const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ["--no-sandbox", "--disable-gpu", "--js-flags=--max-old-space-size=128"],
});
let report = { passed: false };
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  await page.goto(server.baseUrl, { waitUntil: "networkidle" });
  await page.evaluate((settings) => {
    window.localStorage.clear();
    window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
  }, REDUCED_SETTINGS);
  await page.reload({ waitUntil: "networkidle" });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const started = Date.now();
  await context.setOffline(true);
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();
  await page.getByRole("button", { name: en.home.moreChoices }).click();
  await page.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }).click();
  await page
    .getByRole("button", {
      name: en.templates.useLabel.replace("{{name}}", en.templates.welcomeName),
    })
    .click();
  await page.getByRole("button", { name: en.newProject.create }).click();
  await page.locator(".editor-header").waitFor();
  await page.locator('[data-rail="simulator"]').click();
  const simulator = page.locator('[data-tour="simulator"]');
  await simulator.getByLabel(en.simulator.inputLabel).fill("/start");
  await simulator.getByRole("button", { name: en.simulator.send }).click();
  await simulator.getByRole("button", { name: en.simulator.runAll }).click();
  await page
    .getByRole("log", { name: en.simulator.title })
    .getByText(/Welcome/)
    .first()
    .waitFor();
  await page.getByRole("button", { name: en.export.button }).first().click();
  await page.getByRole("dialog", { name: en.export.title }).waitFor();
  await page.getByRole("button", { name: en.export.close }).click();
  const durationMs = Date.now() - started;
  await cdp.send("Performance.enable").catch(() => undefined);
  const metrics = await cdp.send("Performance.getMetrics").catch(() => ({ metrics: [] }));
  const heap = metrics.metrics.find((metric) => metric.name === "JSHeapUsedSize")?.value ?? 0;
  const idleRamMb = Math.round((heap / (1024 * 1024)) * 10) / 10;
  report = {
    generatedAt: new Date().toISOString(),
    passed: durationMs < 60000 && idleRamMb <= 160,
    offline: true,
    cpuThrottle: 4,
    jsHeapLimitMb: 128,
    durationMs,
    idleRamMb,
    checks: [
      "create welcome bot",
      "simulate /start",
      "open export wizard",
      "offline mode",
      "reduced motion",
    ],
  };
} finally {
  await browser.close();
  await server.close();
}
if (outFile) {
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
} else {
  mkdirSync(join(root, "docs/bench"), { recursive: true });
  writeFileSync(
    join(root, "docs/bench/v5-weak-profile-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
}
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exit(1);
