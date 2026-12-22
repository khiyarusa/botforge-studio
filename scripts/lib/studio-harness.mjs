// Shared local Chrome harness for screenshots, usability walkthroughs and benchmarks.
import { createServer } from "node:http";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { chromium } from "playwright-core";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

export function readLocale(root, locale) {
  for (const candidate of [
    join(root, "apps/studio/src/locales", `${locale}.json`),
    join(root, "apps/studio/src/locales/community", `${locale}.json`),
  ]) {
    if (existsSync(candidate)) {
      return JSON.parse(readFileSync(candidate, "utf8"));
    }
  }
  throw new Error(`Missing locale ${locale}`);
}

export async function startStudioServer(root) {
  const dist = join(root, "apps/studio/dist");
  if (!existsSync(join(dist, "index.html"))) {
    throw new Error("Missing apps/studio/dist. Run pnpm build first.");
  }
  const server = createServer((request, response) => {
    const urlPath = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    let file = join(dist, urlPath === "/" ? "index.html" : urlPath);
    if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(dist, "index.html");
    }
    response.writeHead(200, {
      "content-type": MIME_TYPES[extname(file)] ?? "application/octet-stream",
    });
    response.end(readFileSync(file));
  });
  await new Promise((resolveReady) => server.listen(0, "127.0.0.1", resolveReady));
  const address = server.address();
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolveClose) => server.close(() => resolveClose())),
  };
}

export function findChromium() {
  const override = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (override && existsSync(override)) {
    return override;
  }
  try {
    const bundled = chromium.executablePath();
    if (bundled && existsSync(bundled)) {
      return bundled;
    }
  } catch {
    // Fall through to explicit cache/system discovery.
  }
  const cacheRoots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "ms-playwright") : undefined,
    join(homedir(), ".cache", "ms-playwright"),
    join(homedir(), "AppData", "Local", "ms-playwright"),
  ].filter(Boolean);
  for (const cacheRoot of cacheRoots) {
    if (!existsSync(cacheRoot)) continue;
    const candidates = readdirSync(cacheRoot)
      .filter((name) => name.startsWith("chromium-"))
      .sort()
      .reverse()
      .flatMap((name) => [
        join(cacheRoot, name, "chrome-linux64", "chrome"),
        join(cacheRoot, name, "chrome-linux", "chrome"),
        join(cacheRoot, name, "chrome-win64", "chrome.exe"),
        join(cacheRoot, name, "chrome-win", "chrome.exe"),
      ]);
    const found = candidates.find((candidate) => existsSync(candidate));
    if (found) return found;
  }
  for (const candidate of [
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

export async function launchStudioBrowser() {
  const executablePath = findChromium();
  if (!executablePath) {
    throw new Error(
      "No Chromium executable found. Install with: pnpm exec playwright-core install chromium",
    );
  }
  return chromium.launch({
    headless: true,
    executablePath,
    args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"],
  });
}

export const REDUCED_SETTINGS = {
  locale: "en",
  mode: "pro",
  theme: "light",
  textSize: "normal",
  highContrast: false,
  reduceMotion: true,
  persianNumerals: false,
  calendar: "auto",
  blockPalette: "default",
  font: "auto",
  showEditorTools: false,
  gentleSounds: false,
  crashReportsOptIn: false,
};

export function pngHasValidHeader(buffer) {
  const signature = [0x89, 0x50, 0x4e, 0x47];
  return buffer.length > 5000 && signature.every((byte, index) => buffer[index] === byte);
}
