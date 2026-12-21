import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import type { Messages } from "../i18n";
import { Blockly, setBlocklyLocale } from "../editor/blockly-runtime";
import { registerBotForgeBlocks, setBlocklyBlockMessages } from "../editor/blockly-setup";
import {
  BLOCK_LIBRARIES_STORAGE_KEY,
  MAX_BLOCK_LIBRARIES,
  addBlockLibrary,
  captureBlockState,
  countBlocksInState,
  insertLibraryIntoWorkspace,
  loadBlockLibraries,
  normalizeBlockLibraries,
  removeBlockLibrary,
  saveBlockLibraries,
} from "./libraries";
import {
  MAX_WORKSPACE_TABS,
  WORKSPACE_TABS_STORAGE_KEY,
  addWorkspaceTab,
  loadWorkspaceTabs,
  nextActiveTabAfterClose,
  normalizeWorkspaceTabs,
  removeWorkspaceTab,
  saveWorkspaceTabs,
} from "./tabs";
import type { ProjectSummary } from "../projects";

const projects: ProjectSummary[] = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({
  id,
  name: `Project ${id}`,
  sourceKind: "blank",
  sourceId: null,
  createdAt: "2026-12-21T00:00:00.000Z",
  updatedAt: "2026-12-21T00:00:00.000Z",
}));

describe("stage 23 workspace tabs and shared libraries", () => {
  it("normalizes, bounds, persists and closes workspace tabs safely", () => {
    expect(normalizeWorkspaceTabs(null, ["a"])).toEqual([]);
    expect(normalizeWorkspaceTabs(["a", "a", "missing", 7, "b"], ["a", "b"])).toEqual(["a", "b"]);
    expect(
      normalizeWorkspaceTabs(
        projects.map((p) => p.id),
        projects.map((p) => p.id),
      ),
    ).toHaveLength(MAX_WORKSPACE_TABS);
    let tabs: string[] = [];
    for (const project of projects) {
      tabs = addWorkspaceTab(tabs, project.id);
    }
    expect(tabs).toHaveLength(MAX_WORKSPACE_TABS);
    expect(tabs).toEqual(["b", "c", "d", "e", "f", "g"]);
    expect(addWorkspaceTab(tabs, "c")).toEqual(tabs);
    expect(removeWorkspaceTab(tabs, "c")).not.toContain("c");
    expect(nextActiveTabAfterClose(["a", "b", "c"], "b", "b")).toBe("c");
    expect(nextActiveTabAfterClose(["a", "b", "c"], "c", "c")).toBe("b");
    expect(nextActiveTabAfterClose(["a"], "a", "a")).toBeNull();
    expect(nextActiveTabAfterClose(["a", "b"], "a", "b")).toBe("b");

    saveWorkspaceTabs(["a", "b"]);
    expect(JSON.parse(window.localStorage.getItem(WORKSPACE_TABS_STORAGE_KEY) ?? "[]")).toEqual([
      "a",
      "b",
    ]);
    expect(loadWorkspaceTabs(projects)).toEqual(["a", "b"]);
    window.localStorage.setItem(WORKSPACE_TABS_STORAGE_KEY, "{bad");
    expect(loadWorkspaceTabs(projects)).toEqual([]);
  });

  it("counts blocks in serialized stacks and ignores malformed stored libraries", () => {
    const state = {
      type: "event_command",
      fields: { command: "/start" },
      next: {
        block: {
          type: "send_message",
          inputs: { text: { block: { type: "text_literal", fields: { value: "Hi" } } } },
        },
      },
    };
    expect(countBlocksInState(state)).toBe(3);
    expect(
      countBlocksInState({
        blocks: { languageVersion: 0, blocks: [state, { type: "event_message" }] },
      }),
    ).toBe(4);
    const good = {
      id: "lib-1",
      name: "Greeting",
      state,
      blockCount: 3,
      createdAt: "2026-12-21T00:00:00.000Z",
      updatedAt: "2026-12-21T00:00:00.000Z",
    };
    expect(
      normalizeBlockLibraries([
        good,
        { ...good, id: "lib-2", name: "Greeting" },
        { ...good, id: "lib-3", name: "Bad", state: {} },
        null,
        "nope",
      ]),
    ).toHaveLength(1);
    expect(loadBlockLibraries()).toEqual([]);
    saveBlockLibraries([good]);
    expect(window.localStorage.getItem(BLOCK_LIBRARIES_STORAGE_KEY)).toContain("Greeting");
    window.localStorage.setItem(BLOCK_LIBRARIES_STORAGE_KEY, "{bad");
    expect(loadBlockLibraries()).toEqual([]);
  });

  it("copies a real block stack from one project workspace into another", () => {
    setBlocklyBlockMessages(en as Messages);
    setBlocklyLocale("en");
    registerBotForgeBlocks();
    const source = new Blockly.Workspace();
    const target = new Blockly.Workspace();
    try {
      const sourceBlock = Blockly.serialization.blocks.append(
        {
          type: "event_command",
          id: "src-evt",
          fields: { command: "/copy" },
          next: {
            block: {
              type: "send_message",
              id: "src-send",
              inputs: {
                text: {
                  block: { type: "text_literal", id: "src-text", fields: { value: "Copied!" } },
                },
              },
            },
          },
        },
        source,
      );
      const state = captureBlockState(sourceBlock)!;
      expect(countBlocksInState(state)).toBe(3);
      expect(JSON.stringify(state)).not.toContain("src-evt");

      let libraries = addBlockLibrary([], "Greeting", state).libraries;
      expect(libraries[0]?.blockCount).toBe(3);
      const duplicateName = addBlockLibrary(libraries, "Greeting", state);
      expect(duplicateName.ok).toBe(true);
      libraries = duplicateName.libraries;
      expect(addBlockLibrary(libraries, "x", {} as never).ok).toBe(false);
      expect(addBlockLibrary(libraries, "  ", state).ok).toBe(false);

      const inserted = insertLibraryIntoWorkspace(target, libraries[0]!.state, { x: 12, y: 34 });
      expect(inserted).not.toBeNull();
      expect(target.getAllBlocks(false)).toHaveLength(3);
      expect(target.getTopBlocks(false)[0]?.getRelativeToSurfaceXY()).toMatchObject({
        x: 12,
        y: 34,
      });
      expect(target.getTopBlocks(false)[0]?.getFieldValue("command")).toBe("/copy");
      expect(
        target
          .getAllBlocks(false)
          .map((block) => block.type)
          .sort(),
      ).toEqual(["event_command", "send_message", "text_literal"]);

      for (let index = libraries.length; index < MAX_BLOCK_LIBRARIES; index += 1) {
        libraries = addBlockLibrary(libraries, `Extra ${index}`, state).libraries;
      }
      expect(addBlockLibrary(libraries, "Overflow", state)).toMatchObject({
        ok: false,
        error: "full",
      });
      expect(removeBlockLibrary(libraries, libraries[0]!.id)).toHaveLength(MAX_BLOCK_LIBRARIES - 1);
    } finally {
      source.dispose();
      target.dispose();
    }
  });
});
