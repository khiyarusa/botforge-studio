#!/usr/bin/env node
// Runs a shared behavior scenario against the studio simulator and prints the
// same JSON shape as run_python_scenario.py / run_ts_scenario.mjs.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const studioRoot = join(root, "apps/studio");
const [irPath, scenarioPath] = process.argv.slice(2);
if (!irPath || !scenarioPath) {
  console.error("usage: run_simulator_scenario.mjs <ir.json> <scenario.json>");
  process.exit(2);
}
const ir = JSON.parse(readFileSync(resolve(irPath), "utf8"));
const scenario = JSON.parse(readFileSync(resolve(scenarioPath), "utf8"));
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
  const engine = await server.ssrLoadModule("/src/simulator/engine.ts");
  let state = engine.createSimulatorState();
  const results = [];
  for (const step of scenario.steps) {
    const result = engine.runSimulation(
      ir,
      { text: step.input },
      { previousState: state, fakeUserName: "Mina" },
    );
    state = result.finalState;
    const botMessages = result.newMessages.filter((message) => message.sender === "bot");
    const expected = step.expect;
    if (
      expected !== null &&
      expected !== undefined &&
      !botMessages.some((message) =>
        message.text.toLowerCase().includes(String(expected).toLowerCase()),
      )
    ) {
      throw new Error(
        `Simulator expectation failed for ${step.input}: expected ${expected}, got ${JSON.stringify(botMessages.map((message) => message.text))}`,
      );
    }
    const sorted = (object) =>
      Object.fromEntries(
        Object.keys(object)
          .sort()
          .map((key) => [key, object[key]]),
      );
    results.push({
      input: step.input,
      replies: botMessages.map((message) => message.text),
      buttons: botMessages.map((message) => (message.buttons ?? []).map((button) => button.text)),
      variables: sorted(state.variables),
      tables: sorted(state.tables),
    });
  }
  process.stdout.write(`${JSON.stringify(results)}\n`);
} finally {
  await server.close();
}
