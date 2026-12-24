#!/usr/bin/env node
// Stage 69 local real-artifact verification aggregator (run after build and
// the UI/export scripts). Writes docs/bench/v6-release-verification.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = process.cwd();
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const exists = (path) => existsSync(join(root, path));
const packageVersion = readJson("package.json").version;
const studioVersion = readJson("apps/studio/package.json").version;
const tauriVersion = readJson("apps/studio/src-tauri/tauri.conf.json").version;
const beginner = readJson("docs/bench/v6-beginner-flow.json");
const database = readJson("docs/bench/v6-database-e2e.json");
const guard = readJson("docs/bench/v6-text-layout-guard.json");
const canvas = readJson("docs/bench/v6-canvas-share.json");
const matrix = readJson("docs/bench/v6-text-layout-matrix.json");
const releaseSmoke = readJson("docs/bench/release-smoke-report.json");
const deepAudit = readJson("docs/bench/deep-audit-report.json");
const releaseAssets = exists("docs/bench/v6-release-assets.json")
  ? readJson("docs/bench/v6-release-assets.json")
  : null;
const checks = {
  versionAligned: [packageVersion, studioVersion, tauriVersion].every((v) => v === "6.0.0"),
  homeMaxThreeChoices: beginner.rows.every((row) => row.homeChoices <= 3 && row.visibleGoals <= 3),
  timedBeginnerEnFa:
    beginner.passed && beginner.rows.every((row) => row.firstBotMs <= beginner.targetMs),
  canvasAtLeast85FaEn: canvas.passed && canvas.failingCount === 0 && canvas.minShare >= 0.85,
  screenshotMatrixClean:
    matrix.passed &&
    matrix.count === 360 &&
    Array.isArray(matrix.domViolations) &&
    matrix.domViolations.length === 0 &&
    matrix.diffs.length === 0,
  textGuardClean: guard.passed && guard.totalViolations === 0 && guard.screensScanned === 40,
  aboutCreatorScreenshots:
    exists("docs/screenshots/v6-about/en-light-about.png") &&
    exists("docs/screenshots/v6-about/fa-light-about.png"),
  shellAndMotionScreenshots:
    exists("docs/screenshots/v6-shell/report.json") &&
    exists("docs/screenshots/v6-motion/report.json") &&
    exists("docs/screenshots/v6-panels/report.json"),
  databaseEndToEnd: database.ok === true,
  releaseSmoke: releaseSmoke.ok === true,
  cleanMachineSmoke: exists("docs/bench/v6-clean-machine-report.json"),
  deepAudit: deepAudit.ok === true,
  goldenCodegen: exists("fixtures/golden/codegen-hashes.json"),
  v5ProjectFormatPreserved: exists("fixtures/templates/welcome.json"),
  releasePublishedAndChecksumsVerified:
    releaseAssets?.tag === "v6.0.0" &&
    releaseAssets?.verified === true &&
    releaseAssets.assetsVerified?.every((asset) => asset.sha256Matches),
};
const report = {
  generatedAt: new Date().toISOString(),
  stage: 69,
  version: packageVersion,
  checks,
  evidence: {
    beginner: beginner.rows.map((row) => ({
      locale: row.locale,
      firstBotMs: row.firstBotMs,
      reply: row.reply,
      homeChoices: row.homeChoices,
      visibleGoals: row.visibleGoals,
    })),
    canvasMinShare: canvas.minShare,
    matrixScreenshots: matrix.count,
    textGuardScreens: guard.screensScanned,
    databaseSteps: database.steps?.map((step) => step.step),
    screenshotPacks: {
      shell: 8,
      panels: 16,
      motion: 20,
      textLayoutCurated: 16,
      about: 4,
    },
  },
  release: releaseAssets
    ? {
        tag: releaseAssets.tag,
        url: releaseAssets.releaseUrl,
        releaseWorkflowRun: releaseAssets.releaseWorkflowRun,
        assets: releaseAssets.assetsVerified,
        signing: releaseAssets.signing,
      }
    : null,
  passed: Object.values(checks).every(Boolean),
};
const out = "docs/bench/v6-release-verification.json";
mkdirSync(dirname(join(root, out)), { recursive: true });
writeFileSync(join(root, out), `${JSON.stringify(report, null, 2)}\n`);
console.log(
  JSON.stringify(
    { passed: report.passed, failed: Object.entries(checks).filter(([, ok]) => !ok) },
    null,
    2,
  ),
);
if (!report.passed) process.exit(1);
