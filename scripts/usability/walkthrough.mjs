#!/usr/bin/env node
/* global window */
// Automated total-beginner walkthrough of the First 10 minutes tour.
// No real Telegram token, chat or writable export folder is touched.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { launchStudioBrowser, readLocale, startStudioServer } from "../lib/studio-harness.mjs";

const root = process.cwd();
const en = readLocale(root, "en");
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0 ? resolve(root, process.argv[outIndex + 1] ?? "walkthrough-report.json") : null;

const steps = [];
const startedAt = Date.now();
function mark(name, detail = "") {
  steps.push({ name, atMs: Date.now() - startedAt, detail });
  console.log(`✓ ${name}${detail ? ` — ${detail}` : ""}`);
}

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  await page.goto(server.baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();
  mark("home opens in English");

  await page.getByRole("button", { name: en.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(en.cards.firstTenTitle) }).click();
  await page.getByRole("heading", { name: en.onboarding.title }).waitFor();
  await page.getByText(en.onboarding.stepName.template).waitFor();
  await page.getByText("Blocks: 9").waitFor();
  mark("template loaded", "Welcome bot with 9 blocks");

  await page.getByRole("button", { name: new RegExp(en.onboarding.next) }).click();
  await page.getByText(en.onboarding.stepName.rename).waitFor();
  const nameInput = page.getByLabel(en.onboarding.renameLabel);
  await nameInput.fill("My first walking bot");
  await page.getByRole("button", { name: en.onboarding.renameButton }).click();
  await page.getByRole("heading", { name: "My first walking bot" }).waitFor();
  mark("renamed bot");

  await page.getByRole("button", { name: en.onboarding.breakButton }).click();
  await page.getByText(en.onboarding.stepName.fix).waitFor();
  const diagnostic = page.getByRole("button", { name: /field is empty/i });
  await diagnostic.waitFor();
  mark("broke safely and Project check caught it");

  await page.getByRole("button", { name: en.onboarding.fixButton }).click();
  await page.getByText(en.onboarding.stepName.simulate).waitFor();
  await page.getByText(en.validation.allGood).first().waitFor();
  mark("one-click fix restored a valid project");

  await page.getByRole("button", { name: en.onboarding.simulateButton }).click();
  await page.getByText(en.onboarding.stepName.export).waitFor();
  const chat = page.getByRole("log", { name: en.simulator.title });
  await chat.getByText("Welcome! Pick an option.").waitFor();
  await chat.getByText("/start").waitFor();
  mark("simulated /start and saw the bot reply");

  await page.getByRole("button", { name: en.onboarding.exportButton }).click();
  const exportDialog = page.getByRole("dialog", { name: en.export.title });
  await exportDialog.waitFor();
  await page.getByRole("heading", { name: en.onboarding.title }).waitFor({ state: "detached" });
  mark("export panel opened and tour completed");

  const finalState = await page.evaluate(() => {
    const raw = window.localStorage.getItem("botforge.onboarding.v1");
    return raw ? JSON.parse(raw) : null;
  });
  if (!finalState || finalState.completed !== true) {
    throw new Error(`Tour did not persist completion: ${JSON.stringify(finalState)}`);
  }
  await page.getByRole("button", { name: en.export.close }).click();
  const durationMs = Date.now() - startedAt;
  const report = {
    generatedAt: new Date().toISOString(),
    passed: true,
    durationMs,
    browser: await browser.version(),
    platform: process.platform,
    steps,
    persistedTourState: finalState,
  };
  if (outFile) {
    mkdirSync(dirname(outFile), { recursive: true });
    writeFileSync(outFile, JSON.stringify(report, null, 2) + "\n");
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  await server.close();
}
