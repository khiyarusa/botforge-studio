import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import type { Messages } from "../i18n";
import { Blockly, setBlocklyLocale } from "./blockly-runtime";
import {
  buildBotForgeTheme,
  buildToolbox,
  registerBotForgeBlocks,
  setBlocklyBlockMessages,
} from "./blockly-setup";
import {
  addKeyboardBlock,
  applyKeyboardField,
  connectKeyboardBlocks,
  deleteKeyboardBlock,
  disconnectKeyboardBlock,
  moveKeyboardBlockUp,
  readKeyboardBlocks,
} from "./keyboard-canvas";

function createWorkspace() {
  setBlocklyBlockMessages(en as Messages);
  setBlocklyLocale("en");
  registerBotForgeBlocks();
  const host = document.createElement("div");
  document.body.appendChild(host);
  const workspace = Blockly.inject(host, {
    toolbox: buildToolbox(en as Messages),
    renderer: "zelos",
    theme: buildBotForgeTheme({ theme: "light", highContrast: false, font: "auto" }, "en"),
    sounds: false,
    zoom: { controls: false, wheel: true, startScale: 0.85, maxScale: 1.5, minScale: 0.35 },
  });
  return { host, workspace };
}

const names = {
  event_command: "When command",
  send_message: "Send message",
  text_literal: "Text",
};

describe("stage 27 keyboard canvas helpers", () => {
  it("builds a welcome bot without a mouse: add, edit, connect and inspect", () => {
    const { host, workspace } = createWorkspace();
    try {
      const event = addKeyboardBlock(workspace, "event_command");
      const send = addKeyboardBlock(workspace, "send_message");
      const text = addKeyboardBlock(workspace, "text_literal");
      expect(readKeyboardBlocks(workspace, names)).toHaveLength(3);

      expect(applyKeyboardField(workspace, event.id, "command", "/start")).toBe(true);
      expect(event.getFieldValue("command")).toBe("/start");
      expect(applyKeyboardField(workspace, text.id, "value", "Welcome!")).toBe(true);
      expect(applyKeyboardField(workspace, text.id, "value", "")).toBe(true);
      expect(applyKeyboardField(workspace, "missing", "value", "x")).toBe(false);

      expect(connectKeyboardBlocks(workspace, event.id, send.id)).toEqual({
        ok: true,
        reason: "ok",
      });
      expect(connectKeyboardBlocks(workspace, text.id, send.id)).toEqual({
        ok: true,
        reason: "ok",
      });
      expect(event.getNextBlock()?.id).toBe(send.id);
      expect(send.getInputTargetBlock("text")?.id).toBe(text.id);

      const listed = readKeyboardBlocks(workspace, names);
      expect(listed.map((block) => block.name)).toEqual(["When command", "Send message", "Text"]);
      expect(listed[0]?.nextName).toBe("Send message");
      expect(listed[1]?.nextId).toBeNull();
      expect(listed.find((block) => block.id === event.id)?.fields[0]).toMatchObject({
        name: "command",
        kind: "text",
        value: "/start",
      });
      expect(listed.find((block) => block.id === text.id)?.parentId).toBe(send.id);

      // self and cycle connections fail with plain reasons
      expect(connectKeyboardBlocks(workspace, event.id, event.id).reason).toBe("self");
      expect(connectKeyboardBlocks(workspace, event.id, "missing").reason).toBe("no-block");
      expect(connectKeyboardBlocks(workspace, send.id, event.id).ok).toBe(false);
      expect(connectKeyboardBlocks(workspace, text.id, event.id).ok).toBe(false);

      expect(moveKeyboardBlockUp(workspace, send.id)).toBe(false);
      expect(disconnectKeyboardBlock(workspace, text.id)).toBe(true);
      expect(send.getInputTargetBlock("text")).toBeNull();
      expect(moveKeyboardBlockUp(workspace, event.id)).toBe(true);
      expect(moveKeyboardBlockUp(workspace, text.id)).toBe(true);

      expect(deleteKeyboardBlock(workspace, send.id)).toBe(true);
      expect(workspace.getBlockById(send.id)).toBeNull();
      expect(deleteKeyboardBlock(workspace, "missing")).toBe(false);
    } finally {
      workspace.dispose();
      host.remove();
    }
  });

  it("rejects bad number fields without crashing", () => {
    const { host, workspace } = createWorkspace();
    try {
      const number = addKeyboardBlock(workspace, "number_literal");
      expect(applyKeyboardField(workspace, number.id, "value", "not-a-number")).toBe(false);
      expect(applyKeyboardField(workspace, number.id, "value", "42")).toBe(true);
      expect(number.getFieldValue("value")).toBe(42);
    } finally {
      workspace.dispose();
      host.remove();
    }
  });
});
