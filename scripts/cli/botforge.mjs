#!/usr/bin/env node
// Headless BotForge Studio CLI entry point. TypeScript modules (validator,
// simulator, scenario runner, importers) are loaded through Vite's SSR loader
// so the terminal shares the exact studio code without a GUI.
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..");
const studioRoot = join(root, "apps/studio");

async function main() {
  const viteEntry = join(studioRoot, "node_modules/vite/dist/node/index.js");
  const { createServer } = await import(pathToFileURL(viteEntry).href);
  const server = await createServer({
    root: studioRoot,
    configFile: false,
    logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true },
    appType: "custom",
  });
  try {
    const cli = await server.ssrLoadModule("/src/cli/main.ts");
    const result = await cli.runCli(process.argv.slice(2), root, process.cwd());
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    process.exitCode = result.exitCode;
  } finally {
    await server.close();
  }
}

main().catch((error) => {
  process.stderr.write(`botforge: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
