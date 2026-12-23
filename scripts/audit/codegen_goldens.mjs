#!/usr/bin/env node
// Deterministic codegen golden gate: exports the welcome fixture twice per
// language, requires byte-identical results, and compares FNV-1a 64 hashes with
// the committed fixtures/golden/codegen-hashes.json.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const update = process.argv.includes("--update");
const goldenPath = join(root, "fixtures/golden/codegen-hashes.json");
const coreCli =
  process.env.BOTFORGE_CORE_CLI ??
  [
    join(root, "target/debug/botforge-core-cli"),
    join(root, "target/release/botforge-core-cli"),
  ].find(existsSync);
if (!coreCli) {
  console.error("botforge-core-cli not built; set BOTFORGE_CORE_CLI");
  process.exit(2);
}

function walk(dir, base, files = []) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, base, files);
    else files.push(relative(base, full).replaceAll("\\", "/"));
  }
  return files;
}

function fnv1a(bytes) {
  let hash = 0xcbf29ce484222325n;
  const mask = 0xffffffffffffffffn;
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = (hash * 0x100000001b3n) & mask;
  }
  return hash.toString(16).padStart(16, "0");
}

const temp = mkdtempSync(join(tmpdir(), "botforge-golden-"));
const hashes = {};
try {
  const optionsPath = join(temp, "options.json");
  writeFileSync(optionsPath, "{}\n");
  for (const language of ["python", "typescript", "rust"]) {
    const outputs = [];
    for (const run of ["a", "b"]) {
      const out = join(temp, `${language}-${run}`);
      execFileSync(
        coreCli,
        ["export", join(root, "fixtures/ir/valid-welcome.json"), language, optionsPath, out],
        {
          stdio: ["ignore", "ignore", "inherit"],
        },
      );
      const files = walk(out, out);
      outputs.push(files.map((path) => [path, readFileSync(join(out, path))]));
    }
    const namesA = outputs[0].map(([path]) => path).join("\n");
    const namesB = outputs[1].map(([path]) => path).join("\n");
    if (namesA !== namesB) throw new Error(`${language}: file list changed between runs`);
    for (let i = 0; i < outputs[0].length; i += 1) {
      if (!outputs[0][i][1].equals(outputs[1][i][1])) {
        throw new Error(`${language}: ${outputs[0][i][0]} is not byte-identical across runs`);
      }
    }
    const chunks = [];
    for (const [path, bytes] of outputs[0]) {
      chunks.push(Buffer.from(`${path}\0`, "utf8"), bytes, Buffer.from("\0", "utf8"));
    }
    hashes[language] = { files: outputs[0].length, fnv1a64: fnv1a(Buffer.concat(chunks)) };
  }
  if (update) {
    writeFileSync(
      goldenPath,
      `${JSON.stringify({ fixture: "fixtures/ir/valid-welcome.json", hashes }, null, 2)}\n`,
    );
    console.log(JSON.stringify({ updated: true, hashes }, null, 2));
  } else {
    const expected = JSON.parse(readFileSync(goldenPath, "utf8"));
    if (JSON.stringify(expected.hashes) !== JSON.stringify(hashes)) {
      console.error(
        "Golden codegen hashes changed. Review generated output and run with --update.",
      );
      console.error(JSON.stringify({ expected: expected.hashes, actual: hashes }, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify({ ok: true, hashes }, null, 2));
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
