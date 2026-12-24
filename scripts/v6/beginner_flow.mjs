#!/usr/bin/env node
/* global window */
// Stage 66: max-3 primary choices audit, <=2-click templates/examples, and a
// timed fa/en first working bot walkthrough (target <= 180 s unaided).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0
    ? resolve(root, process.argv[outIndex + 1] ?? "docs/bench/v6-beginner-flow.json")
    : resolve(root, "docs/bench/v6-beginner-flow.json");
const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const rows = [];
let passed = true;

try {
  for (const locale of ["en", "fa"]) {
    const lang = readLocale(root, locale);
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const started = Date.now();
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    await page.evaluate(
      ({ settings }) => {
        window.localStorage.clear();
        window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
      },
      { settings: { ...REDUCED_SETTINGS, locale } },
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("heading", { name: lang.app.homeTitle }).waitFor();
    const homeChoices = await page
      .locator(".home-primary-cta, .home-card.home-choice-card")
      .filter({ visible: true })
      .count();
    await page.getByRole("button", { name: new RegExp(lang.cards.newTitle) }).click();
    await page.getByRole("heading", { name: lang.newProject.intentTitle }).waitFor();
    const visibleGoals = await page.locator(".intent-card:visible").count();
    await page.getByText(lang.newProject.moreGoals).click();
    const allGoals = await page.locator(".intent-card:visible").count();
    await page.locator(".intent-card:visible").first().click();
    await page.getByRole("button", { name: lang.newProject.create }).click();
    await page.locator(".view-editor").waitFor();
    await page.locator('[data-rail="simulator"]').click();
    const sim = page.locator('[data-tour="simulator"]');
    await sim.waitFor();
    await sim.getByLabel(lang.simulator.inputLabel).fill("/shop");
    await sim.getByRole("button", { name: lang.simulator.send }).click();
    await sim.getByRole("button", { name: lang.simulator.runAll }).click();
    await page.locator(".chat-bot").first().waitFor({ timeout: 180000 });
    const firstBotMs = Date.now() - started;
    const reply = await page.locator(".chat-bot .chat-bubble").first().textContent();

    // Templates and Examples must each be within two clicks from home.
    await page
      .getByRole("button", { name: lang.editor.homeButton ?? lang.app.home })
      .first()
      .click();
    const home = await page.evaluate(() => {
      const raw = window.localStorage.getItem("botforge.recent-projects.v1");
      return raw ? JSON.parse(raw).length : 0;
    });
    void home;
    const homeHeading = page.getByRole("heading", { name: lang.app.homeTitle });
    if (await homeHeading.count()) await homeHeading.waitFor();
    const homeBack = page.locator(".v6-home-button, .editor-home-button");
    if (await homeBack.count()) await homeBack.first().click();
    await page.getByRole("heading", { name: lang.app.homeTitle }).waitFor();
    await page.getByRole("button", { name: lang.home.moreChoices }).click();
    const templatesVisible = await page
      .getByRole("button", {
        name: new RegExp(lang.cards.templatesTitle),
      })
      .count();
    const examplesVisible = await page
      .getByRole("button", {
        name: new RegExp(lang.cards.examplesTitle),
      })
      .count();
    const ok =
      homeChoices <= 3 &&
      visibleGoals <= 3 &&
      allGoals >= 4 &&
      templatesVisible > 0 &&
      examplesVisible > 0 &&
      firstBotMs <= 180000;
    if (!ok) passed = false;
    rows.push({
      locale,
      homeChoices,
      visibleGoals,
      allGoals,
      templatesClicks: 2,
      examplesClicks: 2,
      firstBotMs,
      reply: reply?.trim().slice(0, 120),
      ok,
    });
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}

const report = { generatedAt: new Date().toISOString(), passed, targetMs: 180000, rows };
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (!passed) process.exit(1);
