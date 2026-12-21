import { describe, expect, it } from "vitest";

import { blocklyStateToIr } from "../ir/from-blockly";
import { validateIr } from "../ir/validate";
import en from "../locales/en.json";
import type { Messages } from "../i18n";
import { parseProjectFile, serializeProjectFile, createProjectFile } from "../project-file";
import { Blockly, setBlocklyLocale } from "./blockly-runtime";
import { registerBotForgeBlocks, setBlocklyBlockMessages } from "./blockly-setup";
import { BotForgeConnectionChecker } from "./connection-checker";

const BLOCK_COUNT = 5000;

function largeWorkspaceState(count: number) {
  return {
    blocks: {
      languageVersion: 0,
      blocks: Array.from({ length: count }, (_value, index) => {
        const isMessage = index % 2 === 1;
        return isMessage
          ? {
              type: "send_message",
              id: `block-${index}`,
              x: (index % 50) * 180,
              y: Math.floor(index / 50) * 90,
            }
          : {
              type: "event_command",
              id: `block-${index}`,
              x: (index % 50) * 180,
              y: Math.floor(index / 50) * 90,
              fields: { command: "/start" },
            };
      }),
    },
  };
}

describe("large workspace performance", () => {
  it("loads, saves and round-trips a 5,000-block project quickly", () => {
    setBlocklyBlockMessages(en as Messages);
    setBlocklyLocale("en");
    registerBotForgeBlocks();
    const workspace = new Blockly.Workspace();
    const state = largeWorkspaceState(BLOCK_COUNT);

    try {
      const loadStart = performance.now();
      Blockly.serialization.workspaces.load(state, workspace);
      const loadMs = performance.now() - loadStart;
      expect(workspace.getAllBlocks(false)).toHaveLength(BLOCK_COUNT);

      const saveStart = performance.now();
      const saved = Blockly.serialization.workspaces.save(workspace) as {
        blocks: { blocks: Array<{ type: string }> };
      };
      const saveMs = performance.now() - saveStart;
      expect(saved.blocks.blocks).toHaveLength(BLOCK_COUNT);

      const file = createProjectFile(
        {
          id: "large-project",
          name: "Large project",
          sourceKind: "blank",
          sourceId: null,
          createdAt: "2026-12-20T00:00:00.000Z",
          updatedAt: "2026-12-20T00:00:00.000Z",
        },
        saved as unknown as Record<string, unknown>,
      );
      const serializeStart = performance.now();
      const raw = serializeProjectFile(file);
      const parsed = parseProjectFile(raw);
      const fileMs = performance.now() - serializeStart;
      expect(parsed.editor.workspace).toEqual(file.editor.workspace);

      console.info(
        `[benchmark] ${BLOCK_COUNT} blocks: load ${loadMs.toFixed(1)} ms, save ${saveMs.toFixed(1)} ms, .botforge round-trip ${fileMs.toFixed(1)} ms`,
      );

      expect(loadMs).toBeLessThan(5000);
      expect(saveMs).toBeLessThan(3000);
      expect(fileMs).toBeLessThan(4000);
    } finally {
      workspace.dispose();
    }
  });

  it("converts and validates a 5,000-block workspace into IR quickly", () => {
    const workspaceState = largeWorkspaceState(BLOCK_COUNT);
    const start = performance.now();
    const ir = blocklyStateToIr(workspaceState, { id: "large", name: "Large project" });
    const convertedMs = performance.now() - start;

    const validationStart = performance.now();
    const report = validateIr(ir);
    const validationMs = performance.now() - validationStart;

    console.info(
      `[benchmark] ${BLOCK_COUNT} blocks IR convert ${convertedMs.toFixed(1)} ms, validate ${validationMs.toFixed(1)} ms (${report.diagnostics.length} diagnostics)`,
    );
    expect(ir.blocks).toHaveLength(BLOCK_COUNT);
    expect(report.valid).toBe(false);
    expect(convertedMs + validationMs).toBeLessThan(3000);
  });

  it("keeps incremental socket checks constant-time on a large workspace", () => {
    setBlocklyBlockMessages(en as Messages);
    setBlocklyLocale("en");
    registerBotForgeBlocks();
    const workspace = new Blockly.Workspace();
    const checker = new BotForgeConnectionChecker();
    workspace.connectionChecker = checker;

    try {
      Blockly.serialization.workspaces.load(largeWorkspaceState(4000), workspace);
      const text = workspace.newBlock("text_literal");
      const math = workspace.newBlock("math_add");
      const wanted = math.getInput("a")?.connection;
      const offered = text.outputConnection;

      if (!wanted || !offered) {
        throw new Error("Expected typed connections");
      }

      const start = performance.now();
      for (let index = 0; index < 20000; index += 1) {
        checker.canConnect(offered, wanted, true, 28);
        checker.takeLastIssue();
      }
      const checkMs = performance.now() - start;
      console.info(
        `[benchmark] 20,000 typed socket checks with 4,000 blocks in workspace: ${checkMs.toFixed(1)} ms`,
      );
      expect(checkMs).toBeLessThan(1500);
    } finally {
      workspace.dispose();
    }
  });

  it("loads and saves 10,000 blocks within the generous stage 19 budget", () => {
    setBlocklyBlockMessages(en as Messages);
    setBlocklyLocale("en");
    registerBotForgeBlocks();
    const workspace = new Blockly.Workspace();
    const count = 10000;
    try {
      const loadStart = performance.now();
      Blockly.serialization.workspaces.load(largeWorkspaceState(count), workspace);
      const loadMs = performance.now() - loadStart;
      expect(workspace.getAllBlocks(false)).toHaveLength(count);
      const saveStart = performance.now();
      const saved = Blockly.serialization.workspaces.save(workspace) as {
        blocks: { blocks: unknown[] };
      };
      const saveMs = performance.now() - saveStart;
      expect(saved.blocks.blocks).toHaveLength(count);
      console.info(
        `[benchmark] ${count} blocks: load ${loadMs.toFixed(1)} ms, save ${saveMs.toFixed(1)} ms`,
      );
      expect(loadMs).toBeLessThan(10000);
      expect(saveMs).toBeLessThan(6000);
    } finally {
      workspace.dispose();
    }
  });
});
