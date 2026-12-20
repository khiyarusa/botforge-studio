#!/usr/bin/env node
// Runs one shared scenario against generated Python and TypeScript bots and
// checks that behavior, live variables and tables are identical.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const [pythonDir, tsEntry, scenarioPath] = process.argv.slice(2);
if (!pythonDir || !tsEntry || !scenarioPath) {
  console.error(
    "usage: check_python_ts_parity.mjs <python-project-dir> <compiled-ts-entry> <scenario-json>",
  );
  process.exit(2);
}

const scenario = JSON.parse(readFileSync(resolve(scenarioPath), "utf8"));
const pythonOutput = execFileSync(
  "python3",
  [resolve("scripts/behavior/run_python_scenario.py"), resolve(pythonDir), resolve(scenarioPath)],
  { encoding: "utf8" },
);
const pythonResults = JSON.parse(pythonOutput);

const compiled = await import(pathToFileURL(resolve(tsEntry)).href);
if (typeof compiled.Logic !== "function") {
  throw new Error("Compiled TypeScript entry does not export Logic");
}

class FakeTransport {
  constructor() {
    this.messages = [];
  }

  async sendMessage(text, options) {
    this.messages.push({
      text,
      buttons: [(options?.buttons ?? []).map((button) => button.text)],
    });
  }
}

const logic = new compiled.Logic();
const user = { id: 1, name: "Mina", username: "mina_test", isAdmin: false };
const tsResults = [];

for (const step of scenario.steps) {
  const transport = new FakeTransport();
  await logic.handleMessage(step.input, user, transport);
  const replies = transport.messages.map((message) => message.text);
  const buttons = transport.messages.flatMap((message) => message.buttons);
  if (
    step.expect !== null &&
    step.expect !== undefined &&
    !replies.some((reply) => reply.toLowerCase().includes(String(step.expect).toLowerCase()))
  ) {
    throw new Error(
      `TypeScript scenario expectation failed for ${step.input}: expected ${step.expect}, got ${JSON.stringify(replies)}`,
    );
  }
  tsResults.push({
    input: step.input,
    replies,
    buttons,
    variables: Object.fromEntries(
      Object.keys(logic.variables)
        .sort()
        .map((key) => [key, logic.variables[key]]),
    ),
    tables: Object.fromEntries(
      Object.keys(logic.tables)
        .sort()
        .map((key) => [key, logic.tables[key]]),
    ),
  });
}

assert.deepStrictEqual(tsResults, pythonResults);
console.log(
  `Shared behavior scenario matches between Python and TypeScript (${scenario.steps.length} steps).`,
);
