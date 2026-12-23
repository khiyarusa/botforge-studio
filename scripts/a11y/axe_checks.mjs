#!/usr/bin/env node
/* global window, document */
// Runs axe-core in headless Chromium against key EN/FA screens (home, settings,
// editor, keyboard canvas, backup/analytics/profiles dialogs, community
// languages) and fails on any serious or critical accessibility violation.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const outIndex = process.argv.indexOf("--out");
const outPath =
  outIndex >= 0 ? resolve(root, process.argv[outIndex + 1] ?? "a11y-report.json") : null;
const en = readLocale(root, "en");
const fa = readLocale(root, "fa");
const es = readLocale(root, "es");
const de = readLocale(root, "de");
const fr = readLocale(root, "fr");
const pt = readLocale(root, "pt");
const ar = readLocale(root, "ar");

async function scan(page, label, results) {
  await page.evaluate(axeSource);
  const audit = await page.evaluate(async () => {
    return await window.axe.run(document, { resultTypes: ["violations"], reporter: "v2" });
  });
  const violations = audit.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target,
      summary: node.failureSummary,
    })),
  }));
  results.push({ screen: label, violations });
  const blocking = violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  if (blocking.length > 0) {
    console.error(`[axe] ${label}: ${blocking.length} blocking violation(s)`);
    for (const violation of blocking) {
      console.error(`  - ${violation.id} (${violation.impact}): ${violation.help}`);
      console.error(`    ${violation.nodes[0]?.target?.join(" ")}`);
    }
  } else {
    console.error(`[axe] ${label}: ok (${violations.length} minor/moderate)`);
  }
  return blocking.length;
}

async function setSettings(page, patch) {
  await page.evaluate((next) => {
    const raw = JSON.parse(window.localStorage.getItem("botforge.settings.v1") || "{}");
    window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ ...raw, ...next }));
  }, patch);
  await page.reload({ waitUntil: "networkidle" });
}

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const results = [];
let blocking = 0;
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(server.baseUrl, { waitUntil: "networkidle" });
  await page.evaluate((settings) => {
    window.localStorage.clear();
    window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
  }, REDUCED_SETTINGS);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();
  blocking += await scan(page, "en-home", results);

  await page.keyboard.press("Control+K");
  await page.getByRole("dialog", { name: en.palette.title }).waitFor();
  blocking += await scan(page, "en-command-palette", results);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: new RegExp(en.cards.newTitle) }).click();
  await page.getByRole("heading", { name: en.newProject.intentTitle }).waitFor();
  blocking += await scan(page, "en-intent-wizard", results);
  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: en.app.advanced }).click();
  await page.getByRole("dialog", { name: en.advanced.title }).waitFor();
  blocking += await scan(page, "en-accessibility-settings", results);
  await page.getByRole("button", { name: en.advanced.close }).click();

  await page.getByRole("button", { name: en.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(en.cards.firstTenTitle) }).click();
  await page.getByRole("heading", { name: en.onboarding.title }).waitFor();
  blocking += await scan(page, "en-onboarding", results);
  await page.getByRole("button", { name: en.onboarding.skip }).click();
  await page.locator(".editor-header").waitFor();
  blocking += await scan(page, "en-editor", results);

  await page.getByRole("button", { name: en.export.button }).first().click();
  await page.getByRole("dialog", { name: en.export.title }).waitFor();
  blocking += await scan(page, "en-export-wizard", results);
  await page.getByRole("button", { name: en.export.close }).click();

  await page.getByRole("button", { name: en.accessibility.openKeyboardCanvas }).click();
  await page.getByTestId("keyboard-canvas").waitFor();
  blocking += await scan(page, "en-keyboard-canvas", results);
  await page.getByRole("button", { name: en.accessibility.closeKeyboardCanvas }).click();

  await page.getByRole("button", { name: en.aiMemory.open }).click();
  await page.getByRole("dialog", { name: en.aiMemory.title }).waitFor();
  blocking += await scan(page, "en-ai-memory", results);
  await page.getByRole("button", { name: en.aiMemory.close }).last().click();

  await page.getByRole("button", { name: en.commerce.open }).click();
  await page.getByRole("dialog", { name: en.commerce.title }).waitFor();
  blocking += await scan(page, "en-shop-builder", results);
  await page.getByRole("button", { name: en.commerce.close }).last().click();

  await page.getByRole("button", { name: en.miniapp.button }).first().click();
  await page.getByRole("dialog", { name: en.miniapp.title }).waitFor();
  blocking += await scan(page, "en-miniapp-pro", results);
  await page.getByRole("button", { name: en.miniapp.close }).click();

  await page.getByRole("button", { name: en.channels.open }).click();
  await page.getByRole("dialog", { name: en.channels.title }).waitFor();
  blocking += await scan(page, "en-channel-ops", results);
  await page.getByRole("button", { name: en.channels.close }).last().click();

  await page.getByRole("button", { name: en.fleet.open }).click();
  await page.getByRole("dialog", { name: en.fleet.title }).waitFor();
  blocking += await scan(page, "en-fleet", results);
  await page.getByRole("button", { name: en.fleet.close }).last().click();

  await page.getByRole("button", { name: en.analytics.title }).click();
  await page.getByRole("dialog", { name: en.analytics.title }).waitFor();
  await page.getByRole("button", { name: en.analytics.loadSample }).click();
  await page.getByTestId("analytics-dashboard-content").waitFor();
  blocking += await scan(page, "en-analytics-dashboard", results);
  await page.getByRole("button", { name: en.analytics.close }).last().click();

  await page.getByRole("button", { name: en.backup.title }).click();
  await page.getByRole("dialog", { name: en.backup.title }).waitFor();
  blocking += await scan(page, "en-backup-center", results);
  await page.getByRole("button", { name: en.backup.close }).last().click();

  await page.getByRole("button", { name: en.botProfiles.title }).click();
  await page.getByRole("dialog", { name: en.botProfiles.title }).waitFor();
  await page.getByRole("button", { name: en.botProfiles.addProfile }).click();
  blocking += await scan(page, "en-bot-profiles", results);
  await page.getByRole("button", { name: en.botProfiles.close }).last().click();

  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("button", { name: new RegExp(en.cards.learnTitle) }).click();
  await page.getByRole("heading", { name: en.learn.title }).waitFor();
  blocking += await scan(page, "en-learn-quests", results);
  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("button", { name: en.home.moreChoices }).click();
  await page.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }).click();
  await page.getByRole("button", { name: en.templates.communityButton }).click();
  await page.getByRole("heading", { name: en.community.title }).waitFor();
  blocking += await scan(page, "en-community-trust", results);
  await page
    .getByRole("button", {
      name: en.community.useTemplateLabel.replace("{{name}}", en.community.curatedWelcomeName),
    })
    .click();
  await page.getByRole("dialog", { name: en.community.trustTitle }).waitFor();
  blocking += await scan(page, "en-community-trust-dialog", results);
  await page.getByRole("button", { name: en.community.trustCancel }).click();
  await page.getByRole("button", { name: en.app.backHome }).click();

  await setSettings(page, { locale: "fa", blockPalette: "colorblind" });
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();
  blocking += await scan(page, "fa-home-rtl", results);

  await page.keyboard.press("Control+K");
  await page.getByRole("dialog", { name: fa.palette.title }).waitFor();
  blocking += await scan(page, "fa-command-palette", results);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: new RegExp(fa.cards.newTitle) }).click();
  await page.getByRole("heading", { name: fa.newProject.intentTitle }).waitFor();
  blocking += await scan(page, "fa-intent-wizard", results);
  await page.getByRole("button", { name: fa.app.backHome }).click();
  await page.getByRole("heading", { name: fa.app.homeTitle }).waitFor();

  await page.getByRole("button", { name: fa.app.advanced }).click();
  await page.getByRole("dialog", { name: fa.advanced.title }).waitFor();
  blocking += await scan(page, "fa-accessibility-settings", results);
  await page.getByRole("button", { name: fa.advanced.close }).click();

  await page.getByRole("button", { name: fa.home.moreChoices }).click();

  await page.getByRole("button", { name: new RegExp(fa.cards.templatesTitle) }).click();
  await page.getByRole("button", { name: fa.templates.communityButton }).click();
  await page.getByRole("heading", { name: fa.community.title }).waitFor();
  blocking += await scan(page, "fa-community-trust", results);
  await page
    .getByRole("button", {
      name: fa.community.useTemplateLabel.replace("{{name}}", fa.community.curatedWelcomeName),
    })
    .click();
  await page.getByRole("dialog", { name: fa.community.trustTitle }).waitFor();
  blocking += await scan(page, "fa-community-trust-dialog", results);
  await page.getByRole("button", { name: fa.community.trustCancel }).click();
  await page.getByRole("button", { name: fa.app.backHome }).click();

  await setSettings(page, { locale: "ar" });
  await page.getByRole("heading", { name: ar.app.homeTitle }).waitFor();
  await page.getByRole("button", { name: ar.app.advanced }).click();
  await page.getByRole("dialog", { name: ar.advanced.title }).waitFor();
  blocking += await scan(page, "ar-home-rtl", results);

  await setSettings(page, { locale: "es" });
  await page.getByRole("heading", { name: es.app.homeTitle }).waitFor();
  blocking += await scan(page, "es-home", results);
  await setSettings(page, { locale: "de" });
  await page.getByRole("heading", { name: de.app.homeTitle }).waitFor();
  blocking += await scan(page, "de-home", results);
  await setSettings(page, { locale: "fr" });
  await page.getByRole("heading", { name: fr.app.homeTitle }).waitFor();
  blocking += await scan(page, "fr-home", results);
  await setSettings(page, { locale: "pt" });
  await page.getByRole("heading", { name: pt.app.homeTitle }).waitFor();
  blocking += await scan(page, "pt-home", results);
} finally {
  await browser.close();
  await server.close();
}
const report = { generatedAt: new Date().toISOString(), blocking, screens: results };
if (outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify({ ok: blocking === 0, blocking, screens: results.length }, null, 2));
process.exit(blocking === 0 ? 0 : 1);
