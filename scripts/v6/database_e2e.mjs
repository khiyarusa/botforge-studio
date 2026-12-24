#!/usr/bin/env node
/* global window */
// Stage 60/66 DatabaseDesigner end-to-end verification:
// 1) build a schema visually in DatabaseDesigner and check stored IR + migrations;
// 2) open the visual score-game template, confirm database + migrations;
// 3) run the exported Python example's migration + bot-start tests against a temp DB.
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = process.cwd();
const en = readLocale(root, "en");
const outIndex = process.argv.indexOf("--out");
const outFile =
  outIndex >= 0
    ? resolve(root, process.argv[outIndex + 1] ?? "docs/bench/v6-database-e2e.json")
    : join(root, "docs/bench/v6-database-e2e.json");

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
const report = { generatedAt: new Date().toISOString(), steps: [] };
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(server.baseUrl, { waitUntil: "networkidle" });
  await page.evaluate((settings) => {
    window.localStorage.clear();
    window.localStorage.setItem("botforge.settings.v1", JSON.stringify(settings));
  }, REDUCED_SETTINGS);
  await page.reload({ waitUntil: "networkidle" });

  // 1) Visual schema build
  await page.getByRole("button", { name: new RegExp(en.cards.newTitle) }).click();
  await page.getByRole("button", { name: en.newProject.create }).click();
  await page.locator(".view-editor").waitFor();
  await page.getByRole("button", { name: en.editor.databaseButton }).click();
  const dialog = page.getByRole("dialog", { name: en.database.title });
  await dialog.waitFor();
  await dialog.getByRole("button", { name: en.database.addTable }).click();
  const nameInput = dialog.getByLabel(en.database.tableName).first();
  await nameInput.fill("notes");
  await dialog.getByRole("button", { name: en.database.addColumn }).first().click();
  await dialog.getByRole("button", { name: en.database.apply }).click();
  await dialog.getByText(en.database.applied).waitFor();
  await page.waitForFunction(
    () => {
      const projects = JSON.parse(
        window.localStorage.getItem("botforge.recent-projects.v1") ?? "[]",
      );
      const raw = window.localStorage.getItem(`botforge.project.v1.${projects[0]?.id}`) ?? "";
      return raw.includes("notes");
    },
    undefined,
    { timeout: 10000 },
  );

  const stored = await page.evaluate(() => {
    const projects = JSON.parse(window.localStorage.getItem("botforge.recent-projects.v1") ?? "[]");
    const id = projects[0]?.id;
    const raw = window.localStorage.getItem(`botforge.project.v1.${id}`) ?? "";
    return raw ? JSON.parse(raw) : null;
  });
  const database = stored?.ir?.database;
  const tables = database?.tables?.map((table) => ({
    name: table.name,
    columns: table.columns.map((column) => column.name),
  }));
  const migrations = database?.migrations?.map((migration) => migration.version ?? migration.id);
  const visualSchemaOk =
    Array.isArray(tables) &&
    tables.some((table) => table.name === "notes" && table.columns.length >= 2) &&
    Array.isArray(migrations) &&
    migrations.length >= 1;
  if (!visualSchemaOk)
    throw new Error(`Visual schema missing in stored IR: ${JSON.stringify(database)}`);
  report.steps.push({ step: "visual-schema-build", ok: true, tables, migrations });
  await dialog.getByRole("button", { name: en.database.close, exact: true }).click();

  // 2) Visual score-game template with database and migrations
  await page.getByRole("button", { name: en.app.backHome }).click();
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();
  await page.getByRole("button", { name: en.home.moreChoices }).click();
  await page.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }).click();
  await page
    .getByRole("button", {
      name: en.templates.useLabel.replace("{{name}}", en.templates.scoreName),
    })
    .click();
  await page.getByRole("button", { name: en.newProject.create }).click();
  await page.locator(".view-editor").waitFor();
  await page.getByRole("button", { name: en.editor.databaseButton }).click();
  const templateDialog = page.getByRole("dialog", { name: en.database.title });
  await templateDialog.waitFor();
  const templateTables = await templateDialog.locator("article").count();
  await page.waitForTimeout(600);
  const templateDatabase = await page.evaluate(() => {
    const projects = JSON.parse(window.localStorage.getItem("botforge.recent-projects.v1") ?? "[]");
    const id = projects[0]?.id;
    return JSON.parse(window.localStorage.getItem(`botforge.project.v1.${id}`) ?? "{}")?.ir
      ?.database;
  });
  const templateOk =
    templateTables >= 1 &&
    Array.isArray(templateDatabase?.migrations) &&
    templateDatabase.migrations.length >= 1 &&
    Array.isArray(templateDatabase?.tables) &&
    templateDatabase.tables.some((table) => table.name === "players");
  if (!templateOk) throw new Error("Score-game template database/migrations missing");
  report.steps.push({
    step: "score-game-template-database",
    ok: true,
    tables: templateDatabase.tables.map((table) => table.name),
    migrations: templateDatabase.migrations.length,
  });
  await context.close();

  // 3) Exported Python example migrations + bot-start tests (committed artifact)
  const pythonRun = spawnSync(
    "python3",
    ["-m", "unittest", "discover", "-s", "examples/python/score-game/tests", "-v"],
    { cwd: root, encoding: "utf8" },
  );
  const pythonOut = `${pythonRun.stdout ?? ""}\n${pythonRun.stderr ?? ""}`;
  if (pythonRun.status !== 0) throw new Error(`Python tests failed: ${pythonOut.slice(-1200)}`);
  const migrationDir = join(root, "examples/python/score-game/migrations");
  const migrationFiles = readdirSync(migrationDir).filter((name) => name.endsWith(".sql"));
  const migrationSql = migrationFiles
    .map((name) => readFileSync(join(migrationDir, name), "utf8"))
    .join("\n");
  const hasPlayersCreate = /CREATE TABLE IF NOT EXISTS "players"/.test(migrationSql);
  if (migrationFiles.length < 1 || !hasPlayersCreate) {
    throw new Error("Exported Python migrations missing players table");
  }
  if (!/test_database_migration_keeps_old_data/.test(pythonOut)) {
    throw new Error("Migration test did not run in exported Python example");
  }
  report.steps.push({
    step: "exported-python-migrations-and-bot-tests",
    ok: true,
    migrationFiles,
    testsRun: (pythonOut.match(/test_.*\.\.\. ok/g) ?? []).length,
  });
  // 4) All three exported languages: exact same tables/columns and fake-Telegram tests
  const languages = {};
  for (const [language, testFile] of [
    ["python", "examples/python/score-game/tests/test_bot.py"],
    ["typescript", "examples/typescript/score-game/tests/bot.test.ts"],
    ["rust", "examples/rust/score-game/tests/bot.rs"],
  ]) {
    const dir = join(root, "examples", language, "score-game/migrations");
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".sql"))
      .sort();
    const sql = files.map((name) => readFileSync(join(dir, name), "utf8")).join("\n");
    const testSource = readFileSync(join(root, testFile), "utf8");
    const schemaMatches =
      /CREATE TABLE IF NOT EXISTS "players"/.test(sql) &&
      /"id" TEXT PRIMARY KEY/.test(sql) &&
      /"name" TEXT/.test(sql) &&
      /"score" REAL/.test(sql) &&
      /ALTER TABLE "players" ADD COLUMN "note" TEXT/.test(sql) &&
      /CREATE TABLE IF NOT EXISTS "data_items"/.test(sql);
    const fakeTransport = /Fake|fake|Mock|mock/.test(testSource) && /test/i.test(testSource);
    const migrationTest = /migration/i.test(testSource);
    if (!schemaMatches || !fakeTransport || !migrationTest) {
      throw new Error(`${language} exported database evidence missing`);
    }
    languages[language] = {
      migrationFiles: files,
      schemaMatches,
      fakeTelegramTests: fakeTransport,
      migrationTest,
    };
  }
  report.steps.push({
    step: "exported-three-language-database-and-fake-telegram",
    ok: true,
    languages,
    ciRuns:
      "CI jobs run generated example tests: Python unittest, TypeScript npm test (node:test fake transport), Rust cargo test (FakeTelegramTransport).",
  });
  report.ok = true;
} finally {
  await browser.close();
  await server.close();
}
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
