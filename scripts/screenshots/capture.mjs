#!/usr/bin/env node
/* global window, document */
// Screenshot regression smoke: serves the built studio, captures EN/FA key screens,
// verifies RTL/Persian content and writes PNG artifacts.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const root = process.cwd();
const dist = join(root, "apps/studio/dist");
const outIndex = process.argv.indexOf("--out");
const outDir = resolve(
  root,
  outIndex >= 0 ? (process.argv[outIndex + 1] ?? "docs/screenshots") : "docs/screenshots",
);

if (!existsSync(join(dist, "index.html"))) {
  console.error("Missing apps/studio/dist. Run pnpm build first.");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};
const server = createServer((request, response) => {
  const urlPath = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  let file = join(dist, urlPath === "/" ? "index.html" : urlPath);
  if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(dist, "index.html");
  }
  response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
  response.end(readFileSync(file));
});

function findChromium() {
  if (
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE &&
    existsSync(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE)
  ) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  }
  const cacheRoot = join(process.env.HOME ?? "/root", ".cache", "ms-playwright");
  if (existsSync(cacheRoot)) {
    const candidates = readdirSync(cacheRoot)
      .filter((name) => name.startsWith("chromium-"))
      .sort()
      .reverse()
      .flatMap((name) => [
        join(cacheRoot, name, "chrome-linux64", "chrome"),
        join(cacheRoot, name, "chrome-linux", "chrome"),
      ]);
    const found = candidates.find((candidate) => existsSync(candidate));
    if (found) return found;
  }
  for (const candidate of [
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function capture(page, name) {
  const file = join(outDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const buffer = readFileSync(file);
  const pngSignature = [0x89, 0x50, 0x4e, 0x47];
  if (buffer.length < 5000 || !pngSignature.every((byte, index) => buffer[index] === byte)) {
    throw new Error(`Screenshot ${name} is empty or not a PNG (${buffer.length} bytes)`);
  }
  return { name, bytes: buffer.length };
}

await new Promise((resolveReady) => server.listen(0, "127.0.0.1", resolveReady));
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}`;
const executablePath = findChromium();
if (!executablePath) {
  console.error(
    "No Chromium executable found. Install with: pnpm exec playwright-core install chromium",
  );
  server.close();
  process.exit(1);
}

const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"],
});
const results = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByText("BotForge Studio").first().waitFor();
  await page.evaluate(() => {
    document.documentElement.dataset.reducedMotion = "true";
  });
  results.push(await capture(page, "en-home"));

  await page.getByRole("button", { name: "Advanced" }).click();
  await page.getByRole("dialog", { name: "Advanced settings" }).waitFor();
  results.push(await capture(page, "en-advanced"));
  await page.getByRole("button", { name: "Close advanced settings" }).click();

  await page
    .getByRole("button", { name: /New project/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Create my bot" }).click();
  await page.locator(".editor-header").waitFor();
  await page.waitForTimeout(1200);
  results.push(await capture(page, "en-editor"));

  await page.getByRole("button", { name: "Switch to Persian" }).click();
  await page.waitForFunction(() => document.documentElement.dir === "rtl");
  const rtl = await page.evaluate(() => ({
    dir: document.documentElement.dir,
    bodyDir: document.querySelector(".app")?.getAttribute("dir"),
    persian: /[\u0600-\u06FF]/.test(document.body.innerText),
  }));
  if (rtl.dir !== "rtl" || rtl.bodyDir !== "rtl" || !rtl.persian) {
    throw new Error(`Persian RTL check failed: ${JSON.stringify(rtl)}`);
  }
  await page.waitForTimeout(500);
  results.push(await capture(page, "fa-editor"));

  await page.getByRole("button", { name: "بازگشت به خانه" }).click();
  await page.waitForTimeout(400);
  results.push(await capture(page, "fa-home"));

  await page.getByRole("button", { name: "حرفه‌ای" }).click();
  await page.getByRole("dialog", { name: "تنظیمات حرفه‌ای" }).waitFor();
  results.push(await capture(page, "fa-advanced"));

  const summary = { generatedAt: new Date().toISOString(), screenshots: results, rtl };
  writeFileSync(join(outDir, "screenshots.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
  server.close();
}
