#!/usr/bin/env node
/* global window, document, requestAnimationFrame, WheelEvent */
// Stage 60 v5 baseline performance measurements for v6 regression budgets.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const en = readLocale(root, "en");
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0
    ? resolve(root, process.argv[outIndex + 1] ?? "docs/bench/v6-perf-baseline.json")
    : join(root, "docs/bench/v6-perf-baseline.json");

function seedProject(blockCount) {
  const blocks = Array.from({ length: blockCount }, (_value, index) => ({
    type: index % 2 === 0 ? "event_command" : "event_message",
    id: `baseline-${index}`,
    x: 80 + (index % 5) * 220,
    y: 80 + Math.floor(index / 5) * 110,
    ...(index % 2 === 0 ? { fields: { command: "/start" } } : {}),
  }));
  const project = {
    format: "botforge-project",
    formatVersion: 3,
    id: "baseline-project",
    name: "Baseline bot",
    createdAt: "2026-12-24T00:00:00.000Z",
    updatedAt: "2026-12-24T00:00:00.000Z",
    sourceKind: "blank",
    sourceId: null,
    ir: { irVersion: 1, projectId: "baseline-project", name: "Baseline bot", blocks: [] },
    tests: { scenarios: [] },
    editor: { kind: "blockly", workspace: { blocks: { languageVersion: 0, blocks } } },
  };
  return {
    project,
    summary: {
      id: "baseline-project",
      name: "Baseline bot",
      sourceKind: "blank",
      sourceId: null,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    },
  };
}

async function openSeededProject(page, baseUrl, blockCount) {
  const { project, summary } = seedProject(blockCount);
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(
    ({ project, summary, settings }) => {
      window.localStorage.clear();
      window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
      window.localStorage.setItem("botforge.recent-projects.v1", JSON.stringify([summary]));
      window.localStorage.setItem(`botforge.project.v1.${summary.id}`, JSON.stringify(project));
    },
    { project, summary, settings: REDUCED_SETTINGS },
  );
  await page.reload({ waitUntil: "networkidle" });
  const started = Date.now();
  await page.getByRole("button", { name: new RegExp(en.cards.continueTitle) }).click();
  await page.locator(".editor-header").waitFor();
  await page.waitForFunction(
    (expected) => document.querySelectorAll(".blocklyDraggable").length === expected,
    blockCount,
    { timeout: 60000 },
  );
  return Date.now() - started;
}

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const results = {};
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);

  const coldRuns = [];
  for (let index = 0; index < 3; index += 1) {
    const started = Date.now();
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    if (index === 0) {
      await page.evaluate((settings) => {
        window.localStorage.clear();
        window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
      }, REDUCED_SETTINGS);
      await page.reload({ waitUntil: "networkidle" });
    }
    await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();
    coldRuns.push(Date.now() - started);
  }
  results.coldStartMs = Math.round(coldRuns.reduce((a, b) => a + b, 0) / coldRuns.length);
  results.coldStartRunsMs = coldRuns;

  results.open500Ms = await openSeededProject(page, server.baseUrl, 500);
  await page.close();

  const page1000 = await context.newPage();
  page1000.setDefaultTimeout(90000);
  results.open1000Ms = await openSeededProject(page1000, server.baseUrl, 1000);
  results.panZoom1000 = await page1000.evaluate(async () => {
    const svg = document.querySelector(".blocklySvg");
    if (!svg) throw new Error("canvas missing");
    const frameMs = [];
    let last = performance.now();
    for (let index = 0; index < 90; index += 1) {
      await new Promise((resolveFrame) => requestAnimationFrame(resolveFrame));
      const now = performance.now();
      frameMs.push(now - last);
      last = now;
      svg.dispatchEvent(
        new WheelEvent("wheel", {
          deltaY: index % 2 === 0 ? -120 : -20,
          deltaX: index % 2 === 0 ? 0 : 18,
          ctrlKey: index % 3 === 0,
          bubbles: true,
          cancelable: true,
        }),
      );
    }
    const sorted = [...frameMs].sort((a, b) => a - b);
    const average = frameMs.reduce((a, b) => a + b, 0) / frameMs.length;
    return {
      frames: frameMs.length,
      averageFrameMs: Number(average.toFixed(2)),
      medianFrameMs: Number(sorted[Math.floor(sorted.length * 0.5)].toFixed(2)),
      p95FrameMs: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(2)),
      estimatedFps: Number((1000 / average).toFixed(1)),
    };
  });

  const v5Perf = existsSync(join(root, "docs/bench/v5-performance-report.json"))
    ? JSON.parse(readFileSync(join(root, "docs/bench/v5-performance-report.json"), "utf8"))
    : null;
  const v5Weak = existsSync(join(root, "docs/bench/v5-weak-profile-report.json"))
    ? JSON.parse(readFileSync(join(root, "docs/bench/v5-weak-profile-report.json"), "utf8"))
    : null;
  const v5Drag = existsSync(join(root, "docs/bench/drag-benchmark.json"))
    ? JSON.parse(readFileSync(join(root, "docs/bench/drag-benchmark.json"), "utf8"))
    : null;
  results.v5References = {
    bundleEntryGzipBytes: 165888,
    totalJsGzipBytes: 510976,
    drag1000MedianFrameMs: v5Drag?.drag1000?.medianTrial?.medianFrameMs ?? null,
    drag1000LoadMs: v5Drag?.drag1000?.loadMs ?? null,
    idleRamMb: v5Weak?.idleRamMb ?? null,
    exportLargestExampleMs: { python: 271.3, typescript: 95.4, rust: 127.3 },
    exportLargestExampleBlocks: 1201,
    installerBytes: { nsis: 5087053, exe: 9540096 },
    v5PerformanceReport: v5Perf,
  };
  results.budgets = {
    maxRegressionPercent: 10,
    canvasShareMin: 0.85,
    v6Targets: {
      coldStartMs: Math.round(results.coldStartMs * 1.1),
      open500Ms: Math.max(v5Perf?.projectOpen500Ms ?? 300, Math.round(results.open500Ms * 1.1)),
      panZoom1000MedianFrameMs: 18.4,
      totalJsGzipBytes: 510976,
      entryJsGzipBytes: 165888,
    },
  };
  results.environment = {
    platform: process.platform,
    browser: await browser.version(),
    hardwareConcurrency: await page1000.evaluate(() => navigator.hardwareConcurrency),
    note: "Headless Chromium on the 2-core/2GB dev server; same runner class as v5 baseline.",
  };
} finally {
  await browser.close();
  await server.close();
}
const report = { generatedAt: new Date().toISOString(), stage: 60, ...results };
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
