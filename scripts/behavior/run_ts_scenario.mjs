#!/usr/bin/env node
// Runs a shared behavior scenario against a compiled generated TypeScript bot.
// Prints JSON matching scripts/behavior/run_python_scenario.py.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [entryPath, scenarioPath] = process.argv.slice(2);
if (!entryPath || !scenarioPath) {
  console.error("usage: run_ts_scenario.mjs <compiled-ts-entry> <scenario-json>");
  process.exit(2);
}

const scenario = JSON.parse(readFileSync(resolve(scenarioPath), "utf8"));
const compiled = await import(pathToFileURL(resolve(entryPath)).href);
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
const results = [];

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
  results.push({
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

console.log(JSON.stringify(results));
