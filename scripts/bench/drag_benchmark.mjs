#!/usr/bin/env node
/* global window, document, requestAnimationFrame, getComputedStyle, PointerEvent */
// Browser benchmark: drag a block inside a real 1,000-block Blockly workspace,
// plus a 5,000-block load/culling check. Warmup drags are excluded and the
// measured drag runs for 180 animation frames.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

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
  outIndex >= 0 ? resolve(root, process.argv[outIndex + 1] ?? "drag-benchmark.json") : null;

function seedProject(blockCount) {
  const blocks = Array.from({ length: blockCount }, (_value, index) => {
    const isTestBlock = index === 0;
    const isNearCluster = index >= 1 && index <= 24;
    const x = isTestBlock
      ? 80
      : isNearCluster
        ? 650 + ((index - 1) % 5) * 200
        : 2600 + ((index - 25) % 50) * 180;
    const y = isTestBlock
      ? 80
      : isNearCluster
        ? 120 + Math.floor((index - 1) / 5) * 110
        : Math.floor((index - 25) / 50) * 90;
    return {
      type: index % 2 === 0 ? "event_command" : "event_message",
      id: `bench-${index}`,
      x,
      y,
      ...(index % 2 === 0 ? { fields: { command: "/start" } } : {}),
    };
  });
  const project = {
    format: "botforge-project",
    formatVersion: 3,
    id: "bench-project",
    name: "Benchmark bot",
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
    sourceKind: "blank",
    sourceId: null,
    ir: { irVersion: 1, projectId: "bench-project", name: "Benchmark bot", blocks: [] },
    tests: { scenarios: [] },
    editor: { kind: "blockly", workspace: { blocks: { languageVersion: 0, blocks } } },
  };
  return {
    project,
    summary: {
      id: "bench-project",
      name: "Benchmark bot",
      sourceKind: "blank",
      sourceId: null,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    },
  };
}

async function openProject(page, baseUrl, blockCount, timeoutMs = 60000) {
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
  const loadStart = Date.now();
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: new RegExp(en.cards.continueTitle) }).click();
  await page.locator(".editor-header").waitFor();
  await page.waitForFunction(
    (expected) => document.querySelectorAll(".blocklyDraggable").length === expected,
    blockCount,
    { timeout: timeoutMs },
  );
  await page.waitForTimeout(1600);
  return Date.now() - loadStart;
}

async function runDrag(page, frames = 180, dx = -1.2, dy = -0.8) {
  return page.evaluate(
    async ({ frames, dx, dy }) => {
      const block =
        document.querySelector('.blocklyDraggable[data-id="bench-0"]') ??
        document.querySelector(".blocklyDraggable");
      if (!block) throw new Error("benchmark block missing");
      const path = block.querySelector(".blocklyPath");
      const rect = path.getBoundingClientRect();
      const startX = rect.x + rect.width / 2;
      const startY = rect.y + rect.height / 2;
      const before = block.getAttribute("transform");
      const fire = (type, x, y, target) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId: 1,
            pointerType: "mouse",
            isPrimary: true,
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            clientX: x,
            clientY: y,
          }),
        );
      fire("pointerdown", startX, startY, path);
      const frameMs = [];
      const handlerMs = [];
      let last = performance.now();
      for (let index = 1; index <= frames; index += 1) {
        await new Promise((resolveFrame) => requestAnimationFrame(resolveFrame));
        const now = performance.now();
        frameMs.push(now - last);
        last = now;
        const handlerStart = performance.now();
        fire("pointermove", startX + index * dx, startY + index * dy, document);
        handlerMs.push(performance.now() - handlerStart);
      }
      fire("pointerup", startX + frames * dx, startY + frames * dy, document);
      await new Promise((resolveWait) => setTimeout(resolveWait, 120));
      return {
        frameMs,
        handlerMs,
        before,
        after: block.getAttribute("transform"),
      };
    },
    { frames, dx, dy },
  );
}

function summarize(frames) {
  const sorted = [...frames].sort((first, second) => first - second);
  const average = frames.reduce((sum, value) => sum + value, 0) / frames.length;
  const percentile = (fraction) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))];
  return {
    frames: frames.length,
    averageFrameMs: Number(average.toFixed(2)),
    medianFrameMs: Number(percentile(0.5).toFixed(2)),
    p90FrameMs: Number(percentile(0.9).toFixed(2)),
    p95FrameMs: Number(percentile(0.95).toFixed(2)),
    estimatedFps: Number((1000 / average).toFixed(1)),
  };
}

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const loadMs1000 = await openProject(page, server.baseUrl, 1000);
  const culling = await page.evaluate(() => {
    const blocks = [...document.querySelectorAll(".blocklyDraggable")];
    const hidden = blocks.filter((block) => getComputedStyle(block).display === "none").length;
    return { total: blocks.length, hidden, visible: blocks.length - hidden };
  });
  if (culling.total !== 1000) throw new Error(`Expected 1000 blocks, got ${culling.total}`);
  if (culling.hidden < 800) throw new Error(`Viewport culling not active: ${culling.hidden}`);

  // Warmup drags let Blockly create its drag surface and paint caches before
  // measurement, mirroring a user's second nudge of a block.
  await runDrag(page, 40, 1.5, 1);
  await page.waitForTimeout(450);
  await runDrag(page, 40, -1.5, -1);
  await page.waitForTimeout(450);

  const trials = [];
  for (const [dx, dy] of [
    [-1.2, -0.8],
    [1.2, 0.8],
    [-1.2, -0.8],
  ]) {
    const result = await runDrag(page, 180, dx, dy);
    if (result.before === result.after) {
      throw new Error("Synthetic drag did not move the block");
    }
    const frameSummary = summarize(result.frameMs);
    const handlerAverage =
      result.handlerMs.reduce((sum, value) => sum + value, 0) / result.handlerMs.length;
    trials.push({
      ...frameSummary,
      averageHandlerMs: Number(handlerAverage.toFixed(3)),
      maxHandlerMs: Number(Math.max(...result.handlerMs).toFixed(2)),
    });
    await page.waitForTimeout(350);
  }
  const medianTrial = [...trials].sort(
    (first, second) => first.averageFrameMs - second.averageFrameMs,
  )[1];
  const result1000 = {
    totalBlocks: culling.total,
    visibleBlocks: culling.visible,
    hiddenBlocks: culling.hidden,
    loadMs: loadMs1000,
    trials,
    medianTrial,
    target: { fps: 60, medianFrameMs: 16.7 },
    meets60FpsMedian: medianTrial.medianFrameMs <= 17.5,
  };

  await page.close();
  const page5000 = await context.newPage();
  page5000.setDefaultTimeout(120000);
  const loadMs5000 = await openProject(page5000, server.baseUrl, 5000, 120000);
  const culling5000 = await page5000.evaluate(() => {
    const blocks = [...document.querySelectorAll(".blocklyDraggable")];
    const hidden = blocks.filter((block) => getComputedStyle(block).display === "none").length;
    return { total: blocks.length, hidden, visible: blocks.length - hidden };
  });
  if (culling5000.total !== 5000) {
    throw new Error(`Expected 5000 blocks, got ${culling5000.total}`);
  }
  await runDrag(page5000, 30, 1.2, 0.7);
  await page5000.waitForTimeout(350);
  const drag5000Result = await runDrag(page5000, 120, -1.2, -0.8);
  if (drag5000Result.before === drag5000Result.after) {
    throw new Error("Synthetic drag did not move the 5,000-block workspace");
  }
  const result5000 = {
    totalBlocks: culling5000.total,
    visibleBlocks: culling5000.visible,
    hiddenBlocks: culling5000.hidden,
    loadMs: loadMs5000,
    drag: summarize(drag5000Result.frameMs),
  };

  const report = {
    generatedAt: new Date().toISOString(),
    environment: {
      platform: process.platform,
      browser: await browser.version(),
      browserHeadless: true,
      hardwareConcurrency: await page5000.evaluate(() => navigator.hardwareConcurrency),
      renderer: "Chromium headless (software rasterizer; no GPU on CI/dev server)",
      note: "Target is measured on a 1,000-block workspace with viewport culling and reduced-motion; warmup drags excluded.",
    },
    drag1000: result1000,
    load5000: result5000,
  };
  if (outFile) {
    mkdirSync(dirname(outFile), { recursive: true });
    writeFileSync(outFile, JSON.stringify(report, null, 2) + "\n");
  }
  console.log(JSON.stringify(report, null, 2));
  if (!result1000.meets60FpsMedian) {
    console.error(
      `Drag median frame ${result1000.medianTrial.medianFrameMs}ms exceeded the 17.5ms (60fps) gate`,
    );
    process.exitCode = 1;
  }
  if (result5000.loadMs > 60000) {
    console.error(`5,000-block workspace loaded too slowly: ${result5000.loadMs}ms`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await server.close();
}
