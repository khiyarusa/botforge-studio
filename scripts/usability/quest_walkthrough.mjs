#!/usr/bin/env node
/* global window, document */
// Timed beginner walkthrough (EN + FA): open Learn, start the "hello" quest,
// wait for real simulator advice/reply, finish the quest and verify the badge.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const en = readLocale(root, "en");
const fa = readLocale(root, "fa");
const tutorials = JSON.parse(
  readFileSync(join(root, "fixtures/tutorials/tutorials.v1.json"), "utf8"),
);
const helloQuest = tutorials.quests.find((quest) => quest.id === "hello");
if (!helloQuest) throw new Error("Hello quest is missing from tutorial data");
const TEN_MINUTES_MS = 10 * 60 * 1000;
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0
    ? resolve(root, process.argv[outIndex + 1] ?? "quest-walkthrough-report.json")
    : null;

async function walkLocale(browser, baseUrl, locale) {
  const startedAt = Date.now();
  const messages = locale === "en" ? en : fa;
  const steps = [];
  const mark = (name, detail = "") => {
    steps.push({ name, atMs: Date.now() - startedAt, detail });
    console.log(`[${locale}] ✓ ${name}${detail ? ` — ${detail}` : ""}`);
  };
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(
    ({ settings }) => {
      window.localStorage.clear();
      window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
    },
    { settings: { ...REDUCED_SETTINGS, locale } },
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("heading", { name: messages.app.homeTitle }).waitFor();
  if (locale === "fa") {
    const dir = await page.evaluate(() => document.documentElement.dir);
    if (dir !== "rtl") throw new Error(`Persian walkthrough is not RTL: ${dir}`);
  }
  mark("home opens");

  await page.getByRole("button", { name: new RegExp(messages.cards.learnTitle) }).click();
  await page.getByRole("heading", { name: messages.learn.title }).waitFor();
  await page.getByText(messages.tutorials.questMap).waitFor();
  mark("learn page and quest map visible");

  const questTitle = helloQuest.title[locale];
  const startLabel = messages.tutorials.startQuestLabel.replace("{{name}}", questTitle);
  const questStartedAt = Date.now();
  await page.getByRole("button", { name: startLabel }).click();
  await page.locator(".quest-coach").waitFor();
  mark("hello quest opened");

  const coach = page.locator(".quest-coach");
  await coach.getByRole("button", { name: messages.tutorials.nextStep, exact: true }).click();
  await page.locator('[data-tour="simulator"].tour-highlight').waitFor();
  await page
    .getByText(/\/start/)
    .first()
    .waitFor();
  mark("real simulator highlighted for the action step");

  const simulator = page.locator('[data-tour="simulator"]');
  await simulator.getByLabel(messages.simulator.inputLabel).fill("/start");
  await simulator.getByRole("button", { name: messages.simulator.send }).click();
  await simulator.getByRole("button", { name: messages.simulator.runAll }).click();
  const finishTitle = helloQuest.steps[helloQuest.steps.length - 1].title[locale];
  await page.getByRole("heading", { name: finishTitle }).waitFor();
  await page
    .getByRole("log", { name: messages.simulator.title })
    .getByText(/Welcome/)
    .waitFor();
  mark("bot answered /start and quest advanced");

  await coach.getByRole("button", { name: messages.tutorials.finishTour }).click();
  await page.getByRole("heading", { name: messages.learn.title }).waitFor();
  await page.getByText("30 XP").first().waitFor();
  await page.getByText(messages.tutorials.badgeEarned).first().waitFor();
  const taskMs = Date.now() - questStartedAt;
  mark("quest completed with XP and badge", `${taskMs} ms`);

  const finalState = await page.evaluate(() => {
    const raw = window.localStorage.getItem("botforge.quest-progress.v1");
    return raw ? JSON.parse(raw) : null;
  });
  if (!finalState || finalState.xp < 30 || !finalState.completedTours.includes("quest:hello")) {
    throw new Error(`Quest progress did not persist: ${JSON.stringify(finalState)}`);
  }
  if (!finalState.badges.includes("hello-star")) {
    throw new Error(`Hello Star badge missing: ${JSON.stringify(finalState)}`);
  }
  const totalMs = Date.now() - startedAt;
  if (totalMs >= TEN_MINUTES_MS) {
    throw new Error(`Beginner walkthrough took ${totalMs}ms, over the 10 minute target`);
  }
  await context.close();
  return {
    passed: true,
    totalMs,
    taskMs,
    underTenMinutes: totalMs < TEN_MINUTES_MS,
    direction: locale === "fa" ? "rtl" : "ltr",
    steps,
    persistedQuestState: finalState,
  };
}

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
try {
  const locales = {};
  for (const locale of ["en", "fa"]) {
    locales[locale] = await walkLocale(browser, server.baseUrl, locale);
  }
  const report = {
    generatedAt: new Date().toISOString(),
    passed: Object.values(locales).every((entry) => entry.passed),
    browser: await browser.version(),
    platform: process.platform,
    target: { underTenMinutes: true, limitMs: TEN_MINUTES_MS },
    locales,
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
