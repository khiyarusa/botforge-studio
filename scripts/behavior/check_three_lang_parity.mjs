#!/usr/bin/env node
// Runs one shared scenario against all three generated bots (Python,
// TypeScript and Rust) and checks that behavior, variables and tables match.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const [pythonDir, tsEntry, scenarioPath, rustRunner] = process.argv.slice(2);
if (!pythonDir || !tsEntry || !scenarioPath || !rustRunner) {
  console.error(
    "usage: check_three_lang_parity.mjs <python-project-dir> <compiled-ts-entry> <scenario-json> <rust-runner-binary>",
  );
  process.exit(2);
}

const scenario = JSON.parse(readFileSync(resolve(scenarioPath), "utf8"));

const pythonResults = JSON.parse(
  execFileSync(
    "python3",
    [resolve("scripts/behavior/run_python_scenario.py"), resolve(pythonDir), resolve(scenarioPath)],
    { encoding: "utf8" },
  ),
);

const tsResults = JSON.parse(
  execFileSync(
    "node",
    [resolve("scripts/behavior/run_ts_scenario.mjs"), resolve(tsEntry), resolve(scenarioPath)],
    { encoding: "utf8" },
  ),
);

const rustResults = JSON.parse(
  execFileSync(resolve(rustRunner), [resolve(scenarioPath)], { encoding: "utf8" }),
);

assert.deepStrictEqual(tsResults, pythonResults);
assert.deepStrictEqual(rustResults, pythonResults);
console.log(
  `Shared behavior scenario matches across Python, TypeScript and Rust (${scenario.steps.length} steps).`,
);
