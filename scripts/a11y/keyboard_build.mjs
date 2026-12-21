#!/usr/bin/env node
/* global window, document */
// Keyboard-only build of a working welcome bot. Every action uses Tab, Enter,
// arrow keys and typing; the result is verified from the saved project IR.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  REDUCED_SETTINGS,
  launchStudioBrowser,
  readLocale,
  startStudioServer,
} from "../lib/studio-harness.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const outIndex = process.argv.indexOf("--out");
const outPath =
  outIndex >= 0 ? resolve(root, process.argv[outIndex + 1] ?? "keyboard-build-report.json") : null;
const en = readLocale(root, "en");

const server = await startStudioServer(root);
const browser = await launchStudioBrowser();
let result = null;
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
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
  await page.getByRole("heading", { name: en.app.homeTitle }).waitFor();

  async function activeInfo() {
    return await page.evaluate(() => {
      const el = document.activeElement;
      return {
        tag: el?.tagName ?? "",
        id: el?.id ?? "",
        role: el?.getAttribute("role") ?? "",
        label: el?.getAttribute("aria-label") ?? "",
        text: (el?.textContent ?? "").trim().slice(0, 120),
        value: el?.value ?? "",
        blockId: el?.getAttribute("data-keyboard-block") ?? "",
      };
    });
  }

  async function tabUntil(predicate, description, { shift = false, max = 160 } = {}) {
    for (let i = 0; i < max; i += 1) {
      await page.keyboard.press(shift ? "Shift+Tab" : "Tab");
      const info = await activeInfo();
      if (predicate(info)) return info;
    }
    throw new Error(`Could not reach ${description} using keyboard tabs`);
  }

  async function clearFocusedInput() {
    const length = await page.evaluate(() => (document.activeElement?.value ?? "").length);
    await page.keyboard.press("End");
    for (let i = 0; i < length; i += 1) {
      await page.keyboard.press("Backspace");
    }
    const remaining = await page.evaluate(() => document.activeElement?.value ?? "");
    if (remaining !== "") throw new Error(`Could not clear field: ${remaining}`);
  }

  async function tabToId(id, options) {
    return tabUntil((info) => info.id === id, `#${id}`, options);
  }

  async function chooseSelectOption(selectId, optionText) {
    await tabToId(selectId);
    const { current, target } = await page.evaluate(
      ({ id, wanted }) => {
        const select = document.getElementById(id);
        const options = Array.from(select.options);
        const index = options.findIndex(
          (option) => option.textContent?.trim() === wanted || option.textContent?.includes(wanted),
        );
        return { current: select.selectedIndex, target: index };
      },
      { id: selectId, wanted: optionText },
    );
    if (target < 0) throw new Error(`Option ${optionText} not found in #${selectId}`);
    const key = target >= current ? "ArrowDown" : "ArrowUp";
    for (let i = 0; i < Math.abs(target - current); i += 1) {
      await page.keyboard.press(key);
    }
    const selected = await page.evaluate(
      (id) => document.getElementById(id)?.selectedOptions[0]?.textContent?.trim(),
      selectId,
    );
    if (!selected || !selected.includes(optionText)) {
      throw new Error(`Keyboard selection failed for ${optionText}: got ${selected}`);
    }
  }

  // 1. Home -> New project card
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.cards.newTitle),
    "new project card",
  );
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: en.newProject.title }).waitFor();

  // 2. Name and create the bot
  await tabToId("bot-name");
  await page.keyboard.press("Control+A");
  await page.keyboard.type("Keyboard welcome");
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.newProject.create),
    "create button",
  );
  await page.keyboard.press("Enter");
  await page.locator(".editor-header").waitFor();
  await page.getByRole("heading", { name: "Keyboard welcome" }).waitFor();

  // 3. Open the keyboard canvas
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.label === en.accessibility.openKeyboardCanvas,
    "keyboard canvas toolbar button",
  );
  await page.keyboard.press("Enter");
  await page.getByTestId("keyboard-canvas").waitFor();

  // 4. Add /start event block and edit its command field
  if ((await activeInfo()).id !== "keyboard-add-block") {
    await tabToId("keyboard-add-block");
  }
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.accessibility.addBlockButton),
    "add block button",
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-keyboard-block"));
  const firstInput = await tabUntil(
    (info) => info.tag === "INPUT" && info.id.startsWith("keyboard-field-"),
    "command field",
  );
  if (!firstInput.id.endsWith("-command"))
    throw new Error(`Expected command field, got ${firstInput.id}`);
  await clearFocusedInput();
  await page.keyboard.type("/start", { delay: 25 });
  const typedCommand = await page.evaluate(() => document.activeElement?.value ?? "");
  if (typedCommand !== "/start") throw new Error(`Command typing failed: ${typedCommand}`);
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.accessibility.applyField),
    "apply field button",
  );
  await page.keyboard.press("Enter");

  // 5. Add send_message block
  await chooseSelectOption("keyboard-add-block", en.blocks.send_message.name);
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.accessibility.addBlockButton),
    "add block button",
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () =>
      document.querySelectorAll("[data-keyboard-block]").length >= 2 &&
      document.activeElement?.hasAttribute("data-keyboard-block"),
  );

  // 6. Select event_command, connect it to send_message
  await page.keyboard.press("Shift+Tab");
  const eventButton = await activeInfo();
  if (!eventButton.text.includes(en.blocks.event_command.name)) {
    throw new Error(`Expected to reach event block button, got ${JSON.stringify(eventButton)}`);
  }
  await page.keyboard.press("Enter");
  await page
    .getByTestId("keyboard-canvas")
    .locator(".keyboard-selected-name")
    .filter({ hasText: en.blocks.event_command.name })
    .waitFor();
  await chooseSelectOption("keyboard-connect-target", en.blocks.send_message.name);
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.accessibility.connectButton),
    "connect button",
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => {
    const status = document.querySelector('[data-testid="keyboard-canvas"] [role="status"]');
    return Boolean(status?.textContent?.includes("connects to"));
  });
  const connectedText = await page.getByTestId("keyboard-canvas").getByRole("status").textContent();
  if (!connectedText?.includes(en.blocks.send_message.name)) {
    throw new Error(`Connection announcement missing: ${connectedText}`);
  }

  // 7. Add text_literal, set "Welcome!" and connect it to send_message text input
  await chooseSelectOption("keyboard-add-block", en.blocks.text_literal.name);
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.accessibility.addBlockButton),
    "add block button",
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () =>
      document.querySelectorAll("[data-keyboard-block]").length >= 3 &&
      document.activeElement?.hasAttribute("data-keyboard-block"),
  );
  const textInput = await tabUntil(
    (info) => info.tag === "INPUT" && info.id.startsWith("keyboard-field-"),
    "text field",
  );
  if (!textInput.id.endsWith("-value"))
    throw new Error(`Expected text value field, got ${textInput.id}`);
  await clearFocusedInput();
  await page.keyboard.type("Welcome!", { delay: 25 });
  const typed = await page.evaluate(() => document.activeElement?.value ?? "");
  if (typed !== "Welcome!") throw new Error(`Typing dropped characters: ${typed}`);
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.accessibility.applyField),
    "apply field button",
  );
  await page.keyboard.press("Enter");

  await chooseSelectOption("keyboard-connect-target", en.blocks.send_message.name);
  await tabUntil(
    (info) => info.tag === "BUTTON" && info.text.includes(en.accessibility.connectButton),
    "connect button",
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-testid="keyboard-canvas"] [role="status"]')
        ?.textContent?.includes("connects to") === true,
  );

  // 8. Verify saved project IR
  await page.waitForTimeout(700);
  const saved = await page.evaluate(() => {
    const projects = JSON.parse(window.localStorage.getItem("botforge.recent-projects.v1") || "[]");
    const project = projects.find((item) => item.name === "Keyboard welcome") ?? projects[0];
    if (!project) return null;
    const document = JSON.parse(
      window.localStorage.getItem(`botforge.project.v1.${project.id}`) || "null",
    );
    return document;
  });
  if (!saved) throw new Error("Project was not saved to localStorage");
  const blocks = saved.ir?.blocks ?? [];
  const event = blocks.find((block) => block.type === "event_command");
  const send = blocks.find((block) => block.type === "send_message");
  const text = blocks.find((block) => block.type === "text_literal");
  if (!event || !send || !text) {
    throw new Error(`Missing blocks in saved IR: ${JSON.stringify(blocks.map((b) => b.type))}`);
  }
  if (event.fields?.command !== "/start")
    throw new Error(`Unexpected command: ${JSON.stringify(event.fields)}`);
  if (text.fields?.value !== "Welcome!")
    throw new Error(`Unexpected text: ${JSON.stringify(text.fields)}`);
  if (event.next !== send.id) {
    throw new Error(`Event is not connected to send_message: ${JSON.stringify(event)}`);
  }
  if (send.inputs?.text !== text.id) {
    throw new Error(`send_message text is not connected to text literal: ${JSON.stringify(send)}`);
  }
  result = {
    ok: true,
    project: saved.name,
    blocks: blocks.map((block) => block.type),
    command: event.fields.command,
    reply: text.fields.value,
    eventNext: event.next,
    sendTextInput: send.inputs.text,
  };
  console.error(`[keyboard] built welcome bot with keyboard only: ${result.blocks.join(" -> ")}`);
} finally {
  await browser.close();
  await server.close();
}
if (outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`);
}
console.log(JSON.stringify(result, null, 2));
