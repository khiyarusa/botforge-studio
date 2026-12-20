import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ProjectFileError,
  createProjectFile,
  downloadProjectFile,
  fileToProjectSummary,
  loadProjectDocument,
  parseProjectFile,
  projectDocumentStorageKey,
  sanitizeFileName,
  saveProjectDocument,
  serializeProjectFile,
  type BotForgeProjectFile,
} from "./project-file";
import type { ProjectSummary } from "./projects";

const summary: ProjectSummary = {
  id: "project-1",
  name: "My bot",
  sourceKind: "blank",
  sourceId: null,
  createdAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:00:00.000Z",
};

const workspace = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: "event_command",
        id: "block-1",
        x: 24,
        y: 32,
        fields: { command: "/start" },
      },
    ],
  },
};

function expectProjectError(action: () => void, code: string) {
  try {
    action();
    throw new Error("Expected ProjectFileError");
  } catch (error) {
    expect(error).toBeInstanceOf(ProjectFileError);
    expect((error as ProjectFileError).code).toBe(code);
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BotForge project file", () => {
  it("round-trips the versioned envelope and workspace without losing data", () => {
    const file = createProjectFile(summary, workspace, "2026-12-20T10:05:00.000Z");
    const raw = serializeProjectFile(file);
    const parsed = parseProjectFile(raw);

    expect(parsed).toEqual(file);
    expect(parsed.editor.workspace).toEqual(workspace);
    expect(JSON.parse(raw)).toMatchObject({
      format: "botforge-project",
      formatVersion: 1,
      id: "project-1",
      name: "My bot",
      editor: { kind: "blockly", workspace },
    });
    expect(fileToProjectSummary(parsed)).toMatchObject({ id: "project-1", name: "My bot" });
  });

  it("gives stable error codes for broken or newer files", () => {
    expectProjectError(() => parseProjectFile("{ nope"), "invalid-json");
    expectProjectError(
      () => parseProjectFile(JSON.stringify({ format: "something-else" })),
      "wrong-format",
    );
    expectProjectError(
      () =>
        parseProjectFile(
          JSON.stringify({
            format: "botforge-project",
            formatVersion: 2,
            id: "x",
            name: "x",
            createdAt: "now",
            updatedAt: "now",
            sourceKind: "blank",
            sourceId: null,
            editor: { kind: "blockly", workspace: {} },
          }),
        ),
      "unsupported-version",
    );
    expectProjectError(
      () =>
        parseProjectFile(
          JSON.stringify({
            format: "botforge-project",
            formatVersion: 1,
            id: "x",
          }),
        ),
      "invalid-fields",
    );
    expectProjectError(
      () =>
        parseProjectFile(
          JSON.stringify({
            format: "botforge-project",
            formatVersion: 1,
            id: "x",
            name: "Bot",
            createdAt: "now",
            updatedAt: "now",
            sourceKind: "blank",
            sourceId: null,
            editor: { kind: "blockly", workspace: [] },
          }),
        ),
      "invalid-fields",
    );
  });

  it("saves and loads project documents from local storage with recovery states", () => {
    const file = createProjectFile(summary, workspace);
    expect(saveProjectDocument(file)).toBe(true);
    expect(loadProjectDocument(summary.id)).toEqual({ status: "ok", file });
    expect(loadProjectDocument("missing")).toEqual({ status: "missing" });

    window.localStorage.setItem(projectDocumentStorageKey("broken"), "{oops");
    expect(loadProjectDocument("broken")).toEqual({ status: "invalid", code: "invalid-json" });
  });

  it("sanitizes file names and downloads .botforge files", async () => {
    expect(sanitizeFileName('  My: "bot"/name?  ')).toBe("My- -bot-name-");
    expect(sanitizeFileName("   ")).toBe("botforge-project");

    const createObjectURL = vi.fn(() => "blob:botforge");
    const revokeObjectURL = vi.fn();
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    const createdAnchors: HTMLAnchorElement[] = [];
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation(((tagName: string) => {
      const element = originalCreateElement(tagName);
      if (tagName === "a") {
        createdAnchors.push(element as HTMLAnchorElement);
        vi.spyOn(element as HTMLAnchorElement, "click").mockImplementation(() => undefined);
      }
      return element;
    }) as typeof document.createElement);

    try {
      const file: BotForgeProjectFile = createProjectFile(summary, workspace);
      expect(downloadProjectFile(file)).toBe(true);
      expect(createObjectURL).toHaveBeenCalledOnce();
      const anchor = createdAnchors[0];
      expect(anchor).toBeDefined();
      expect(anchor?.download).toBe("My bot.botforge");
      expect(anchor?.click).toHaveBeenCalled();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:botforge");
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});
