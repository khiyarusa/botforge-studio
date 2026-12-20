import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import { Blockly } from "./blockly-runtime";
import { registerBotForgeBlocks, setBlocklyBlockMessages } from "./blockly-setup";
import { BotForgeConnectionChecker } from "./connection-checker";
import { describeConnectionIssue } from "./connection-messages";

function setup() {
  setBlocklyBlockMessages(en as Messages);
  registerBotForgeBlocks();
  const workspace = new Blockly.Workspace();
  const checker = new BotForgeConnectionChecker();
  workspace.connectionChecker = checker;
  return { workspace, checker };
}

describe("typed socket connection checker", () => {
  it("rejects text into a number socket with a clear reason", () => {
    const { workspace, checker } = setup();
    try {
      const text = workspace.newBlock("text_literal");
      const math = workspace.newBlock("math_add");
      const wantedConnection = math.getInput("a")?.connection;
      const offeredConnection = text.outputConnection;

      if (!wantedConnection || !offeredConnection) {
        throw new Error("Expected connections");
      }
      expect(checker.canConnect(offeredConnection, wantedConnection, true, 28)).toBe(false);

      expect(checker.takeLastIssue()).toEqual({
        kind: "wrong-type",
        wanted: "number",
        offered: "text",
      });
    } finally {
      workspace.dispose();
    }
  });

  it("accepts matching sockets and reports nothing", () => {
    const { workspace, checker } = setup();
    try {
      const number = workspace.newBlock("number_literal");
      const math = workspace.newBlock("math_add");
      const wantedConnection = math.getInput("a")?.connection;
      const offeredConnection = number.outputConnection;

      if (!wantedConnection || !offeredConnection) {
        throw new Error("Expected connections");
      }
      expect(checker.canConnect(offeredConnection, wantedConnection, false)).toBe(true);
      expect(checker.takeLastIssue()).toBeNull();
    } finally {
      workspace.dispose();
    }
  });

  it("explains shape mismatches and self connections kindly", () => {
    const { workspace, checker } = setup();
    try {
      const send = workspace.newBlock("send_message");
      const number = workspace.newBlock("number_literal");
      expect(checker.canConnect(send.nextConnection, number.outputConnection, true, 28)).toBe(
        false,
      );
      expect(checker.takeLastIssue()).toEqual({ kind: "wrong-shape" });

      expect(checker.canConnect(number.outputConnection, number.outputConnection, true, 28)).toBe(
        false,
      );
      expect(checker.takeLastIssue()).toEqual({ kind: "self" });
    } finally {
      workspace.dispose();
    }
  });

  it("renders friendly English and Persian messages with the wanted fix", () => {
    const issue = {
      kind: "wrong-type" as const,
      wanted: "number" as const,
      offered: "text" as const,
    };
    const enMessage = describeConnectionIssue(issue, en as Messages);
    const faMessage = describeConnectionIssue(issue, fa as Messages);

    expect(enMessage.title).toBe(en.editor.connectionErrorTitle);
    expect(enMessage.message).toContain("number");
    expect(enMessage.message).toContain("text");
    expect(faMessage.title).toBe(fa.editor.connectionErrorTitle);
    expect(faMessage.message).toContain("عدد");
    expect(faMessage.message).toContain("متن");

    for (const kind of ["wrong-shape", "occupied", "self", "unknown"] as const) {
      expect(describeConnectionIssue({ kind }, en as Messages).message.length).toBeGreaterThan(0);
      expect(describeConnectionIssue({ kind }, fa as Messages).message.length).toBeGreaterThan(0);
    }
  });
});
