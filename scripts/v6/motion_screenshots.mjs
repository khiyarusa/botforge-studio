#!/usr/bin/env node
/* global window, document, MutationObserver, getComputedStyle */
// Stage 63 evidence: motion identity screenshots + runtime motion checks.
// Verifies motion=on plays short (<=240ms) classes, motion=off and OS
// prefers-reduced-motion remove animations and skip motion classes.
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
const outDir = join(root, "docs/screenshots/v6-motion");
mkdirSync(outDir, { recursive: true });
const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const rows = [];
const checks = [];
let passed = true;

function check(name, ok, detail) {
  checks.push({ name, ok: Boolean(ok), detail });
  if (!ok) passed = false;
}

async function preparePage(context, locale, theme, extra = {}) {
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(server.baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(
    ({ settings }) => {
      window.localStorage.clear();
      window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
    },
    {
      settings: {
        ...REDUCED_SETTINGS,
        locale,
        theme,
        reduceMotion: false,
        motion: "on",
        ...extra,
      },
    },
  );
  await page.reload({ waitUntil: "networkidle" });
  return page;
}

async function observeMotionClasses(page) {
  await page.evaluate(() => {
    window.__v6ObservedMotion = [];
    const seen = new Set();
    const wanted = ["botforge-block-land", "botforge-run-ready-pulse", "botforge-success-spark"];
    const record = (element) => {
      if (!element || !element.classList) return;
      for (const name of wanted) {
        if (element.classList.contains(name) && !seen.has(name)) {
          seen.add(name);
          window.__v6ObservedMotion.push(name);
        }
      }
    };
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") record(mutation.target);
      }
    });
    observer.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  });
}

async function capture(page, name) {
  const file = join(outDir, `${name}.png`);
  await page.screenshot({ path: file });
  const buffer = readFileSync(file);
  if (!pngHasValidHeader(buffer)) throw new Error(`Invalid screenshot ${name}`);
  rows.push({
    name,
    bytes: buffer.length,
    sha256: createHash("sha256").update(buffer).digest("hex"),
  });
}

async function openNewProject(page, lang) {
  await page.getByRole("button", { name: new RegExp(lang.cards.newTitle) }).click();
  await page.getByRole("button", { name: lang.newProject.create }).click();
  await page.locator(".view-editor").waitFor();
}

async function addStarterAndRun(page, lang) {
  await observeMotionClasses(page);
  await page.getByRole("button", { name: lang.editor.addStarter }).first().click();
  await page.waitForFunction(() => document.querySelectorAll(".blocklyDraggable").length > 0);
  await page.waitForTimeout(700);
  await page.locator(".v6-run-button").click();
  await page.waitForTimeout(600);
}

try {
  for (const locale of ["en", "fa"]) {
    const lang = readLocale(root, locale);
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "no-preference",
      });
      const page = await preparePage(context, locale, theme);
      const homeState = await page.evaluate(() => {
        const primary = document.querySelector(".home-primary-cta");
        const duration = primary ? getComputedStyle(primary).animationDuration : "";
        return {
          motion: document.documentElement.dataset.motion,
          reduced: document.documentElement.dataset.reducedMotion,
          duration,
        };
      });
      check(
        `${locale}-${theme}-home-motion-on`,
        homeState.motion === "on" &&
          homeState.reduced === "false" &&
          homeState.duration !== "0s" &&
          parseFloat(homeState.duration) <= 0.24,
        homeState,
      );
      await page.waitForTimeout(400);
      await capture(page, `${locale}-${theme}-home`);

      await openNewProject(page, lang);
      await addStarterAndRun(page, lang);
      const observed = await page.evaluate(() => window.__v6ObservedMotion ?? []);
      check(
        `${locale}-${theme}-motion-classes`,
        observed.includes("botforge-block-land") && observed.includes("botforge-success-spark"),
        observed,
      );
      await page.locator('[data-rail="help"]').click();
      await page.waitForTimeout(320);
      await capture(page, `${locale}-${theme}-help`);
      await page.locator('[data-rail="simulator"]').click();
      await page.waitForTimeout(320);
      await capture(page, `${locale}-${theme}-simulator`);
      await context.close();
    }
  }

  for (const locale of ["en", "fa"]) {
    const lang = readLocale(root, locale);
    for (const mode of ["os-reduced", "off"]) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: mode === "os-reduced" ? "reduce" : "no-preference",
      });
      const page = await preparePage(
        context,
        locale,
        "light",
        mode === "off" ? { motion: "off", reduceMotion: true } : {},
      );
      const homeState = await page.evaluate(() => {
        const primary = document.querySelector(".home-primary-cta");
        return {
          motion: document.documentElement.dataset.motion,
          reduced: document.documentElement.dataset.reducedMotion,
          animationName: primary ? getComputedStyle(primary).animationName : "",
        };
      });
      check(
        `${locale}-${mode}-home-instant`,
        homeState.animationName === "none" &&
          (mode === "off"
            ? homeState.motion === "off" && homeState.reduced === "true"
            : homeState.motion === "on" && homeState.reduced === "false"),
        homeState,
      );
      await page.waitForTimeout(250);
      await capture(page, `${locale}-${mode}-home`);
      await openNewProject(page, lang);
      await addStarterAndRun(page, lang);
      const observed = await page.evaluate(() => window.__v6ObservedMotion ?? []);
      check(`${locale}-${mode}-no-motion-classes`, observed.length === 0, observed);
      await page.locator('[data-rail="help"]').click();
      await page.waitForTimeout(120);
      const panelState = await page.evaluate(() => {
        const panel = document.querySelector(".editor-side-panel:not(.is-collapsed)");
        return {
          visible: Boolean(panel),
          animationName: panel ? getComputedStyle(panel).animationName : "missing",
        };
      });
      check(
        `${locale}-${mode}-panel-instant`,
        panelState.visible && panelState.animationName === "none",
        panelState,
      );
      await capture(page, `${locale}-${mode}-editor`);
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}

const report = { generatedAt: new Date().toISOString(), passed, checks, rows };
writeFileSync(join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(
  JSON.stringify(
    {
      passed,
      checks: checks.length,
      failed: checks.filter((item) => !item.ok),
      screenshots: rows.length,
    },
    null,
    2,
  ),
);
if (!passed) process.exit(1);
