#!/usr/bin/env node
// Offline supply-chain checks for generated template examples: minimal pinned
// direct dependencies, lockfiles, CycloneDX SBOMs and lockfile-aware Dockerfiles.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(new URL("../..", import.meta.url).pathname);
const failures = [];
let checked = 0;

function fail(message) {
  failures.push(message);
}

function readJson(path) {
  if (!existsSync(path)) {
    fail(`missing ${path}`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(`invalid JSON ${path}: ${error.message}`);
    return null;
  }
}

function checkSbom(path, requiredComponents) {
  const sbom = readJson(path);
  if (!sbom) return;
  if (sbom.bomFormat !== "CycloneDX" || sbom.specVersion !== "1.5") {
    fail(`${path}: not CycloneDX 1.5`);
  }
  const components = Array.isArray(sbom.components) ? sbom.components : [];
  if (components.length === 0) fail(`${path}: no components`);
  for (const component of components) {
    if (!component.name || !component.version || !component.purl) {
      fail(`${path}: incomplete component ${JSON.stringify(component)}`);
    }
  }
  for (const required of requiredComponents) {
    if (!components.some((component) => component.name === required)) {
      fail(`${path}: missing required component ${required}`);
    }
  }
}

const pythonRoot = join(root, "examples/python");
for (const name of readdirSync(pythonRoot)) {
  const dir = join(pythonRoot, name);
  const reqPath = join(dir, "requirements.txt");
  const lockPath = join(dir, "requirements.lock");
  if (!existsSync(reqPath)) continue;
  checked += 1;
  const req = readFileSync(reqPath, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  if (req.length !== 1 || req[0] !== "aiogram==3.34.0") {
    fail(
      `${dir}: requirements.txt must contain only pinned aiogram==3.34.0, got ${req.join(", ")}`,
    );
  }
  if (!existsSync(lockPath)) {
    fail(`${dir}: missing requirements.lock`);
  } else {
    const lockLines = readFileSync(lockPath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));
    const lockNames = [];
    for (const line of lockLines) {
      if (!/^[A-Za-z0-9_.-]+==[A-Za-z0-9_.+-]+$/.test(line)) {
        fail(`${dir}: unpinned requirements.lock line: ${line}`);
      }
      lockNames.push(line.split("==")[0]);
    }
    if (!lockNames.includes("aiogram")) fail(`${dir}: requirements.lock missing aiogram`);
    checkSbom(join(dir, "sbom.cdx.json"), lockNames);
  }
}

const tsRoot = join(root, "examples/typescript");
for (const name of readdirSync(tsRoot)) {
  const dir = join(tsRoot, name);
  const pkgPath = join(dir, "package.json");
  if (!existsSync(pkgPath)) continue;
  checked += 1;
  const pkg = readJson(pkgPath);
  if (!pkg) continue;
  const deps = Object.keys(pkg.dependencies ?? {});
  const devDeps = Object.keys(pkg.devDependencies ?? {});
  if (deps.join(",") !== "grammy") {
    fail(`${dir}: unexpected runtime dependencies: ${deps.join(",")}`);
  }
  if (devDeps.sort().join(",") !== "@types/node,typescript") {
    fail(`${dir}: unexpected dev dependencies: ${devDeps.sort().join(",")}`);
  }
  for (const [dep, version] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
    if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
      fail(`${dir}: ${dep} must be pinned exactly, got ${version}`);
    }
  }
  const lock = readJson(join(dir, "package-lock.json"));
  if (!lock) continue;
  if (lock.lockfileVersion !== 3) fail(`${dir}: package-lock lockfileVersion must be 3`);
  const lockPackages = Object.keys(lock.packages ?? {})
    .filter((key) => key.startsWith("node_modules/"))
    .map((key) => key.slice(key.lastIndexOf("node_modules/") + "node_modules/".length));
  for (const required of ["grammy", "typescript", "@types/node"]) {
    if (!lockPackages.includes(required)) fail(`${dir}: package-lock missing ${required}`);
  }
  checkSbom(join(dir, "sbom.cdx.json"), ["grammy", "typescript"]);
}

const rustRoot = join(root, "examples/rust");
const allowedRustDeps = new Set([
  "async-trait",
  "env_logger",
  "log",
  "chrono",
  "thiserror",
  "tokio",
  "axum",
  "teloxide",
  "url",
  "rusqlite",
  "reqwest",
  "regex",
  "serde_json",
]);
for (const name of readdirSync(rustRoot)) {
  const dir = join(rustRoot, name);
  const cargoPath = join(dir, "Cargo.toml");
  if (!existsSync(cargoPath)) continue;
  checked += 1;
  const cargo = readFileSync(cargoPath, "utf8");
  const lines = cargo.split(/\r?\n/);
  const startIndex = lines.findIndex((line) => line.trim() === "[dependencies]");
  const deps = [];
  for (let index = startIndex + 1; startIndex >= 0 && index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.startsWith("[")) break;
    if (!line || line.startsWith("#")) continue;
    deps.push(line.split("=")[0].trim());
  }
  for (const dep of deps) {
    if (!allowedRustDeps.has(dep)) fail(`${dir}: unexpected Rust dependency ${dep}`);
  }
  if (!deps.includes("teloxide") || !deps.includes("tokio")) {
    fail(`${dir}: core runtime deps missing`);
  }
  const lockPath = join(dir, "Cargo.lock");
  if (!existsSync(lockPath)) {
    fail(`${dir}: missing Cargo.lock`);
  } else {
    const lock = readFileSync(lockPath, "utf8");
    if (!lock.includes(`name = "${pkgName(cargo, name)}"`)) {
      fail(`${dir}: Cargo.lock does not pin the root package`);
    }
    checkSbom(join(dir, "sbom.cdx.json"), ["teloxide", "tokio"]);
  }
}

function pkgName(cargo, fallback) {
  return cargo.match(/^name\s*=\s*"([^"]+)"/m)?.[1] ?? fallback;
}

const dockerChecks = [
  ["examples/python/welcome-multi/Dockerfile", "requirements.lock"],
  ["examples/typescript/welcome-multi/Dockerfile", "npm ci"],
  ["examples/rust/welcome-multi/Dockerfile", "--locked"],
];
for (const [relative, needle] of dockerChecks) {
  const path = join(root, relative);
  if (!existsSync(path)) {
    fail(`missing ${relative}`);
    continue;
  }
  if (!readFileSync(path, "utf8").includes(needle)) {
    fail(`${relative}: expected lockfile-aware Dockerfile marker ${needle}`);
  }
}

if (failures.length > 0) {
  console.error(`Template supply-chain checks failed (${failures.length}):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(
  `Template supply-chain checks passed for ${checked} generated examples (pins, lockfiles, SBOMs, Dockerfiles).`,
);
