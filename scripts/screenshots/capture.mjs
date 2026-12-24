#!/usr/bin/env node
/* global window, document */
// Screenshot regression: serves the built studio, captures every key EN/FA RTL
// screen (light + dark, gallery + quests), verifies RTL/Persian content and writes PNG artifacts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  pngHasValidHeader,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const outIndex = process.argv.indexOf("--out");
const outDir = resolve(
  root,
  outIndex >= 0 ? (process.argv[outIndex + 1] ?? "docs/screenshots") : "docs/screenshots",
);
mkdirSync(outDir, { recursive: true });
const en = readLocale(root, "en");
const fa = readLocale(root, "fa");
const communityLocales = {
  es: readLocale(root, "es"),
  de: readLocale(root, "de"),
  tr: readLocale(root, "tr"),
  ar: readLocale(root, "ar"),
  fr: readLocale(root, "fr"),
  pt: readLocale(root, "pt"),
};

async function capture(page, name) {
  await page.waitForTimeout(300);
  const file = join(outDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const buffer = readFileSync(file);
  if (!pngHasValidHeader(buffer)) {
    throw new Error(`Screenshot ${name} is empty or not a PNG (${buffer.length} bytes)`);
  }
  return { name, bytes: buffer.length };
}

async function assertRtl(page) {
  const rtl = await page.evaluate(() => ({
    dir: document.documentElement.dir,
    appDir: document.querySelector(".app")?.getAttribute("dir"),
    persian: /[\u0600-\u06FF]/.test(document.body.innerText),
  }));
  if (rtl.dir !== "rtl" || rtl.appDir !== "rtl" || !rtl.persian) {
    throw new Error(`Persian RTL check failed: ${JSON.stringify(rtl)}`);
  }
  return rtl;
}

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const results = [];
let rtl = { dir: "ltr", appDir: "ltr", persian: false };
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  await page.goto(server.baseUrl, { waitUntil: "networkidle" });
  await page.evaluate((settings) => {
    window.localStorage.clear();
    window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
  }, REDUCED_SETTINGS);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();
  results.push(await capture(page, "en-home"));

  await page.getByRole("button", { name: en.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }).click();
  await page.getByRole("heading", { name: en.templates.title }).waitFor();
  results.push(await capture(page, "en-templates"));
  await page.getByRole("button", { name: en.templates.communityButton }).click();
  await page.getByRole("heading", { name: en.community.title }).waitFor();
  results.push(await capture(page, "en-community"));
  await page
    .getByRole("button", {
      name: en.community.useTemplateLabel.replace("{{name}}", en.community.curatedWelcomeName),
    })
    .click();
  await page.getByRole("dialog", { name: en.community.trustTitle }).waitFor();
  results.push(await capture(page, "en-community-trust"));
  await page.getByRole("button", { name: en.community.trustCancel }).click();
  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: new RegExp(en.cards.learnTitle) }).click();
  await page.getByRole("heading", { name: en.learn.title }).waitFor();
  results.push(await capture(page, "en-learn"));
  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: en.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(en.cards.examplesTitle) }).click();
  await page.getByRole("heading", { name: en.examples.title }).waitFor();
  results.push(await capture(page, "en-gallery"));
  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: new RegExp(en.cards.newTitle) }).click();
  await page.getByRole("heading", { name: en.newProject.title }).waitFor();
  results.push(await capture(page, "en-new-project"));
  await page.getByRole("button", { name: en.importers.open }).click();
  await page.getByRole("dialog", { name: en.importers.title }).waitFor();
  results.push(await capture(page, "en-import"));
  await page.getByRole("button", { name: en.importers.close }).click();
  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: new RegExp(en.cards.learnTitle) }).click();
  await page.getByRole("heading", { name: en.learn.title }).waitFor();
  await page.locator(".quest-card .primary-button").first().click();
  await page.locator(".quest-coach").waitFor();
  results.push(await capture(page, "en-quest"));
  await page.getByRole("button", { name: en.tutorials.skipTour }).click();
  await page.getByRole("heading", { name: en.learn.title }).waitFor();
  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: en.app.advanced }).click();
  await page.getByRole("dialog", { name: en.advanced.title }).waitFor();
  results.push(await capture(page, "en-advanced"));
  await page.locator("#calendar-select").scrollIntoViewIfNeeded();
  await page.getByTestId("calendar-preview").waitFor();
  results.push(await capture(page, "en-accessibility-settings"));
  await page.locator("#update-channel-select").scrollIntoViewIfNeeded();
  results.push(await capture(page, "en-updates-settings"));
  await page.getByRole("button", { name: en.advanced.close }).click();

  await page.getByRole("button", { name: en.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(en.cards.firstTenTitle) }).click();
  await page.getByRole("heading", { name: en.onboarding.title }).waitFor();
  await page.getByText("Blocks: 9").waitFor();
  results.push(await capture(page, "en-onboarding"));
  await page.getByRole("button", { name: en.onboarding.skip }).click();
  await page.locator(".editor-header").waitFor();
  results.push(await capture(page, "en-editor"));
  await page.getByRole("button", { name: en.accessibility.openKeyboardCanvas }).click();
  await page.getByTestId("keyboard-canvas").waitFor();
  await page.locator("#keyboard-add-block").waitFor();
  await page.getByRole("button", { name: en.accessibility.addBlockButton }).click();
  await page.locator("[data-keyboard-block]").first().waitFor();
  results.push(await capture(page, "en-keyboard-canvas"));
  await page.getByRole("button", { name: en.accessibility.closeKeyboardCanvas }).click();
  await page.getByRole("button", { name: en.aiMemory.open }).click();
  await page.getByRole("dialog", { name: en.aiMemory.title }).waitFor();
  results.push(await capture(page, "en-ai-memory"));
  await page.getByRole("button", { name: en.aiMemory.close }).last().click();
  await page.getByRole("button", { name: en.commerce.open }).click();
  await page.getByRole("dialog", { name: en.commerce.title }).waitFor();
  results.push(await capture(page, "en-shop-builder"));
  await page.getByRole("button", { name: en.commerce.close }).last().click();
  await page.getByRole("button", { name: en.miniapp.button }).first().click();
  await page.getByRole("dialog", { name: en.miniapp.title }).waitFor();
  await page.getByRole("button", { name: en.miniapp.deviceTablet }).click();
  await page.getByLabel(en.miniapp.themeLabel).selectOption("pastel");
  results.push(await capture(page, "en-miniapp-pro"));
  await page.getByRole("button", { name: en.miniapp.close }).click();
  await page.getByRole("button", { name: en.channels.open }).click();
  await page.getByRole("dialog", { name: en.channels.title }).waitFor();
  results.push(await capture(page, "en-channel-ops"));
  await page.getByRole("button", { name: en.channels.close }).last().click();
  await page.getByRole("button", { name: en.fleet.open }).click();
  await page.getByRole("dialog", { name: en.fleet.title }).waitFor();
  results.push(await capture(page, "en-fleet"));
  await page.getByRole("button", { name: en.fleet.close }).last().click();
  await page.getByRole("button", { name: en.libraries.button }).click();
  await page.getByRole("dialog", { name: en.libraries.title }).waitFor();
  results.push(await capture(page, "en-library"));
  await page.getByRole("button", { name: en.advanced.done }).click();

  await page.getByRole("button", { name: en.stateMachine.title }).click();
  await page.getByRole("dialog", { name: en.stateMachine.title }).waitFor();
  await page.locator(".statemachine-diagram svg").waitFor();
  results.push(await capture(page, "en-state-machine"));
  await page.getByRole("button", { name: en.stateMachine.addState }).click();
  await page.locator(".statemachine-node").nth(1).waitFor();
  await page.getByRole("button", { name: en.stateMachine.close }).last().click();

  await page.getByRole("button", { name: en.validationTools.title }).click();
  await page.getByRole("dialog", { name: en.validationTools.title }).waitFor();
  await page.getByTestId("sanitize-live-result").waitFor();
  results.push(await capture(page, "en-validation-tools"));
  await page.getByRole("button", { name: en.validationTools.close }).last().click();

  await page.locator('[data-rail="simulator"]').click();
  await page.locator(".simulator-time-travel").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: en.simulator.advanceOneMinute }).click();
  results.push(await capture(page, "en-time-travel"));

  await page.getByRole("button", { name: en.editor.databaseButton }).click();
  await page.getByRole("dialog", { name: en.database.title }).waitFor();
  await page.getByRole("button", { name: en.database.addTable }).click();
  await page.locator(".migration-designer").waitFor();
  results.push(await capture(page, "en-migration-designer"));
  await page.getByRole("button", { name: en.database.close, exact: true }).click();

  await page.getByRole("button", { name: en.botProfiles.title }).click();
  await page.getByRole("dialog", { name: en.botProfiles.title }).waitFor();
  await page.getByRole("button", { name: en.botProfiles.addProfile }).click();
  await page.locator(".bot-profile-card").first().waitFor();
  results.push(await capture(page, "en-bot-profiles"));
  await page.getByRole("button", { name: en.botProfiles.close }).last().click();

  await page.getByRole("button", { name: en.analytics.title }).click();
  await page.getByRole("dialog", { name: en.analytics.title }).waitFor();
  await page.getByRole("button", { name: en.analytics.loadSample }).click();
  await page.getByTestId("analytics-dashboard-content").waitFor();
  results.push(await capture(page, "en-analytics-dashboard"));
  await page.getByRole("button", { name: en.analytics.close }).last().click();

  await page.getByRole("button", { name: en.backup.title }).click();
  await page.getByRole("dialog", { name: en.backup.title }).waitFor();
  results.push(await capture(page, "en-backup-center"));
  await page.getByRole("button", { name: en.backup.close }).last().click();

  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();
  await page.getByRole("button", { name: en.app.themeToDark }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  results.push(await capture(page, "en-dark-home"));
  await page.getByRole("button", { name: en.app.themeToLight }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");

  await page.getByRole("button", { name: en.app.languageSwitchLabel }).click();
  await page.waitForFunction(() => document.documentElement.dir === "rtl");
  rtl = await assertRtl(page);
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();
  results.push(await capture(page, "fa-home"));

  await page.getByRole("button", { name: fa.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(fa.cards.templatesTitle) }).click();
  await page.getByRole("heading", { name: fa.templates.title }).waitFor();
  results.push(await capture(page, "fa-templates"));
  await page.getByRole("button", { name: fa.templates.communityButton }).click();
  await page.getByRole("heading", { name: fa.community.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-community"));
  await page
    .getByRole("button", {
      name: fa.community.useTemplateLabel.replace("{{name}}", fa.community.curatedWelcomeName),
    })
    .click();
  await page.getByRole("dialog", { name: fa.community.trustTitle }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-community-trust"));
  await page.getByRole("button", { name: fa.community.trustCancel }).click();
  await page.getByRole("button", { name: fa.app.backHome }).click();
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: new RegExp(fa.cards.learnTitle) }).click();
  await page.getByRole("heading", { name: fa.learn.title }).waitFor();
  results.push(await capture(page, "fa-learn"));
  await page.getByRole("button", { name: fa.app.backHome }).click();
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: fa.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(fa.cards.examplesTitle) }).click();
  await page.getByRole("heading", { name: fa.examples.title }).waitFor();
  results.push(await capture(page, "fa-gallery"));
  await page.getByRole("button", { name: fa.app.backHome }).click();
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: new RegExp(fa.cards.newTitle) }).click();
  await page.getByRole("heading", { name: fa.newProject.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-new-project"));
  await page.getByRole("button", { name: fa.importers.open }).click();
  await page.getByRole("dialog", { name: fa.importers.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-import"));
  await page.getByRole("button", { name: fa.importers.close }).click();
  await page.getByRole("button", { name: fa.app.backHome }).click();
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: fa.app.advanced }).click();
  await page.getByRole("dialog", { name: fa.advanced.title }).waitFor();
  results.push(await capture(page, "fa-advanced"));
  await page.locator("#calendar-select").scrollIntoViewIfNeeded();
  await page.getByTestId("calendar-preview").waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-accessibility-settings"));
  await page.locator("#update-channel-select").scrollIntoViewIfNeeded();
  await assertRtl(page);
  results.push(await capture(page, "fa-updates-settings"));
  await page.getByRole("button", { name: fa.advanced.close }).click();

  await page.getByRole("button", { name: new RegExp(fa.cards.learnTitle) }).click();
  await page.getByRole("heading", { name: fa.learn.title }).waitFor();
  await page.locator(".quest-card .primary-button").first().click();
  await page.locator(".quest-coach").waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-quest"));
  await page.getByRole("button", { name: fa.tutorials.skipTour }).click();
  await page.getByRole("heading", { name: fa.learn.title }).waitFor();
  await page.getByRole("button", { name: fa.app.backHome }).click();
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: fa.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(fa.cards.firstTenTitle) }).click();
  await page.getByRole("heading", { name: fa.onboarding.title }).waitFor();
  await page.getByText("بلوک‌ها: 9").waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-onboarding"));
  await page.getByRole("button", { name: fa.onboarding.skip }).click();
  await page.locator(".editor-header").waitFor();
  results.push(await capture(page, "fa-editor"));
  await page.getByRole("button", { name: fa.accessibility.openKeyboardCanvas }).click();
  await page.getByTestId("keyboard-canvas").waitFor();
  await page.locator("#keyboard-add-block").waitFor();
  await page.getByRole("button", { name: fa.accessibility.addBlockButton }).click();
  await page.locator("[data-keyboard-block]").first().waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-keyboard-canvas"));
  await page.getByRole("button", { name: fa.accessibility.closeKeyboardCanvas }).click();
  await page.getByRole("button", { name: fa.aiMemory.open }).click();
  await page.getByRole("dialog", { name: fa.aiMemory.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-ai-memory"));
  await page.getByRole("button", { name: fa.aiMemory.close }).last().click();
  await page.getByRole("button", { name: fa.commerce.open }).click();
  await page.getByRole("dialog", { name: fa.commerce.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-shop-builder"));
  await page.getByRole("button", { name: fa.commerce.close }).last().click();
  await page.getByRole("button", { name: fa.miniapp.button }).first().click();
  await page.getByRole("dialog", { name: fa.miniapp.title }).waitFor();
  await page.getByRole("button", { name: fa.miniapp.deviceTablet }).click();
  await assertRtl(page);
  results.push(await capture(page, "fa-miniapp-pro"));
  await page.getByRole("button", { name: fa.miniapp.close }).click();
  await page.getByRole("button", { name: fa.channels.open }).click();
  await page.getByRole("dialog", { name: fa.channels.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-channel-ops"));
  await page.getByRole("button", { name: fa.channels.close }).last().click();
  await page.getByRole("button", { name: fa.fleet.open }).click();
  await page.getByRole("dialog", { name: fa.fleet.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-fleet"));
  await page.getByRole("button", { name: fa.fleet.close }).last().click();
  await page.getByRole("button", { name: fa.libraries.button }).click();
  await page.getByRole("dialog", { name: fa.libraries.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-library"));
  await page.getByRole("button", { name: fa.advanced.done }).click();

  await page.getByRole("button", { name: fa.stateMachine.title }).click();
  await page.getByRole("dialog", { name: fa.stateMachine.title }).waitFor();
  await page.locator(".statemachine-diagram svg").waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-state-machine"));
  await page.getByRole("button", { name: fa.stateMachine.addState }).click();
  await page.locator(".statemachine-node").nth(1).waitFor();
  await page.getByRole("button", { name: fa.stateMachine.close }).last().click();

  await page.getByRole("button", { name: fa.validationTools.title }).click();
  await page.getByRole("dialog", { name: fa.validationTools.title }).waitFor();
  await page.getByTestId("sanitize-live-result").waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-validation-tools"));
  await page.getByRole("button", { name: fa.validationTools.close }).last().click();

  await page.locator('[data-rail="simulator"]').click();
  await page.locator(".simulator-time-travel").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: fa.simulator.advanceOneMinute }).click();
  results.push(await capture(page, "fa-time-travel"));

  await page.getByRole("button", { name: fa.editor.databaseButton }).click();
  await page.getByRole("dialog", { name: fa.database.title }).waitFor();
  await page.getByRole("button", { name: fa.database.addTable }).click();
  await page.locator(".migration-designer").waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-migration-designer"));
  await page.getByRole("button", { name: fa.database.close, exact: true }).click();

  await page.getByRole("button", { name: fa.botProfiles.title }).click();
  await page.getByRole("dialog", { name: fa.botProfiles.title }).waitFor();
  await page.getByRole("button", { name: fa.botProfiles.addProfile }).click();
  await page.locator(".bot-profile-card").first().waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-bot-profiles"));
  await page.getByRole("button", { name: fa.botProfiles.close }).last().click();

  await page.getByRole("button", { name: fa.analytics.title }).click();
  await page.getByRole("dialog", { name: fa.analytics.title }).waitFor();
  await page.getByRole("button", { name: fa.analytics.loadSample }).click();
  await page.getByTestId("analytics-dashboard-content").waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-analytics-dashboard"));
  await page.getByRole("button", { name: fa.analytics.close }).last().click();

  await page.getByRole("button", { name: fa.backup.title }).click();
  await page.getByRole("dialog", { name: fa.backup.title }).waitFor();
  await assertRtl(page);
  results.push(await capture(page, "fa-backup-center"));
  await page.getByRole("button", { name: fa.backup.close }).last().click();

  await page.getByRole("button", { name: fa.app.backHome }).click();
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();
  await page.getByRole("button", { name: fa.app.themeToDark }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  results.push(await capture(page, "fa-dark-home"));

  for (const [code, messages] of Object.entries(communityLocales)) {
    await page.evaluate((locale) => {
      const raw = JSON.parse(window.localStorage.getItem("botforge.settings.v1") || "{}");
      window.localStorage.setItem(
        "botforge.settings.v1",
        JSON.stringify({ ...raw, locale, theme: "light", blockPalette: "colorblind" }),
      );
    }, code);
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("heading", { name: messages.app.homeTitle }).waitFor();
    const dir = await page.evaluate(() => document.documentElement.dir);
    if (code === "ar") {
      await assertRtl(page);
    } else if (dir !== "ltr") {
      throw new Error(`${code} expected ltr, got ${dir}`);
    }
    results.push(await capture(page, `${code}-home`));
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    viewport: { width: 1440, height: 960 },
    screenshots: results,
    rtl,
  };
  writeFileSync(join(outDir, "screenshots.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
  await server.close();
}
