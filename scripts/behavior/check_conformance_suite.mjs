#!/usr/bin/env node
// Verifies that the 240-program stage-25 conformance scenario produces
// identical observable behavior on Python, TypeScript and Rust exports.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const [pythonDir, tsEntry, rustRunner, expectedPath, scenarioPath] = process.argv.slice(2);
if (!pythonDir || !tsEntry || !rustRunner || !expectedPath || !scenarioPath) {
  console.error(
    "usage: check_conformance_suite.mjs <python-project-dir> <compiled-ts-entry> <rust-runner> <expected-json> <scenario-json>",
  );
  process.exit(2);
}
const expected = JSON.parse(readFileSync(resolve(expectedPath), "utf8"));
const python = JSON.parse(
  execFileSync(
    "python3",
    [resolve("scripts/behavior/run_python_scenario.py"), resolve(pythonDir), resolve(scenarioPath)],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  ),
);
const typescript = JSON.parse(
  execFileSync(
    "node",
    [resolve("scripts/behavior/run_ts_scenario.mjs"), resolve(tsEntry), resolve(scenarioPath)],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  ),
);
const rust = JSON.parse(
  execFileSync(resolve(rustRunner), [resolve(scenarioPath)], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  }),
);
assert.equal(expected.length, 240);
assert.deepStrictEqual(python, expected);
assert.deepStrictEqual(typescript, expected);
assert.deepStrictEqual(rust, expected);
console.log(
  `Stage 25 conformance suite matches across simulator, Python, TypeScript and Rust (${expected.length} programs).`,
);
