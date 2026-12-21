import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ProjectFileError,
  createProjectFile,
  downloadProjectFile,
  fileToProjectSummary,
  loadMigrationBackup,
  loadProjectDocument,
  migrationBackupKey,
  parseProjectFile,
  parseProjectFileDetailed,
  projectDocumentStorageKey,
  restoreProjectBackup,
  sanitizeFileName,
  saveProjectDocument,
  serializeProjectFile,
  type BotForgeProjectFile,
} from "./project-file";
import type { ProjectSummary } from "./projects";
import { readFixture } from "./test-fixtures";

const legacyBotforge = readFixture("project/v1-editor-only.botforge");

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
        next: {
          block: {
            type: "send_message",
            id: "block-2",
            inputs: {
              text: {
                block: {
                  type: "text_literal",
                  id: "block-3",
                  fields: { value: "Hi" },
                },
              },
            },
          },
        },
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

describe("BotForge project file v3", () => {
  it("round-trips the versioned envelope, IR, scenarios and workspace", () => {
    const file = createProjectFile(
      summary,
      workspace,
      [
        {
          id: "scenario-1",
          name: "First test",
          steps: [{ id: "step-1", input: "/start", expect: "Hi" }],
        },
      ],
      "2026-12-20T10:05:00.000Z",
    );
    const raw = serializeProjectFile(file);
    const parsed = parseProjectFile(raw);

    expect(parsed).toEqual(file);
    expect(parsed.editor.workspace).toEqual(workspace);
    expect(parsed.ir.irVersion).toBe(1);
    expect(parsed.ir.blocks.map((block) => block.id)).toEqual(["block-1", "block-2", "block-3"]);
    expect(parsed.ir.blocks[0]?.next).toBe("block-2");
    expect(parsed.ir.blocks[1]?.inputs?.text).toBe("block-3");
    expect(parsed.tests.scenarios[0]?.steps[0]?.expect).toBe("Hi");
    expect(JSON.parse(raw)).toMatchObject({
      format: "botforge-project",
      formatVersion: 3,
      id: "project-1",
      name: "My bot",
      editor: { kind: "blockly", workspace },
    });
    expect(fileToProjectSummary(parsed)).toMatchObject({ id: "project-1", name: "My bot" });
  });

  it("persists stage 24 state machine designs and scenario expectations", () => {
    const file = createProjectFile(
      summary,
      workspace,
      [
        {
          id: "scenario-24",
          name: "Button flow",
          steps: [
            {
              id: "step-24",
              input: "About",
              expect: "About",
              expectError: "",
              button: "About",
            },
            {
              id: "step-25",
              input: "/boom",
              expect: "",
              expectError: "check failed",
            },
          ],
        },
      ],
      "2026-12-20T10:06:00.000Z",
      undefined,
      [],
      undefined,
      {
        entryTrigger: "/go",
        initialStateId: "menu",
        states: [
          {
            id: "menu",
            name: "Menu",
            reply: "Hi",
            setVariable: "visits",
            setValue: 2,
            transitions: [{ id: "t1", label: "Next", trigger: "button", to: "menu" }],
          },
        ],
      },
    );
    const parsed = parseProjectFile(serializeProjectFile(file));
    expect(parsed.stateMachine?.entryTrigger).toBe("/go");
    expect(parsed.stateMachine?.states[0]?.setValue).toBe(2);
    expect(parsed.tests.scenarios[0]?.steps[0]).toMatchObject({ button: "About" });
    expect(parsed.tests.scenarios[0]?.steps[1]?.expectError).toBe("check failed");
    expect(JSON.parse(serializeProjectFile(file))).toMatchObject({
      stateMachine: { entryTrigger: "/go", states: [{ name: "Menu" }] },
    });
    const invalidMachine = parseProjectFile(
      serializeProjectFile({ ...file, stateMachine: undefined }),
    );
    expect(invalidMachine.stateMachine).toBeUndefined();
  });

  it("migrates old v1 editor-only projects to v3 with IR and keeps a backup", () => {
    const detailed = parseProjectFileDetailed(legacyBotforge);
    expect(detailed.migratedFrom).toBe(1);
    expect(detailed.file.formatVersion).toBe(3);
    expect(detailed.file.ir.blocks.map((block) => block.type)).toEqual([
      "event_command",
      "send_message",
      "text_literal",
    ]);
    expect(detailed.file.ir.blocks[0]?.next).toBe("send-1");
    expect(detailed.file.ir.blocks[1]?.inputs?.text).toBe("txt-1");
    expect(detailed.file.tests.scenarios).toEqual([]);

    window.localStorage.setItem(projectDocumentStorageKey("legacy-project"), legacyBotforge);
    const loaded = loadProjectDocument("legacy-project");
    expect(loaded.status).toBe("ok");
    if (loaded.status === "ok") {
      expect(loaded.migratedFrom).toBe(1);
      expect(loaded.backupKey).toBe(migrationBackupKey("legacy-project"));
      expect(loaded.file.ir.blocks[0]?.id).toBe("evt-1");
    }
    expect(loadMigrationBackup("legacy-project")).toBe(legacyBotforge);

    expect(restoreProjectBackup("legacy-project")).toBe(true);
    expect(window.localStorage.getItem(projectDocumentStorageKey("legacy-project"))).toBe(
      legacyBotforge,
    );
  });

  it("opens the golden v1 and v2 project fixtures forward into v3 with backups", () => {
    const v1 = parseProjectFileDetailed(legacyBotforge);
    expect(v1.migratedFrom).toBe(1);
    expect(v1.file.formatVersion).toBe(3);
    expect(v1.file.ir.blocks.map((block) => block.type)).toEqual([
      "event_command",
      "send_message",
      "text_literal",
    ]);
    const v2Raw = readFixture("project/v2-database.botforge");
    const v2 = parseProjectFileDetailed(v2Raw);
    expect(v2.migratedFrom).toBe(2);
    expect(v2.file.formatVersion).toBe(3);
    expect(v2.file.ir.database?.tables[0]?.name).toBe("players");
    expect(v2.file.ir.miniApp?.title).toBe("Tap");
    expect(v2.file.tests.scenarios[0]?.steps[0]?.expect).toBe("Hello from v2");
    expect(serializeProjectFile(v2.file)).toContain('"formatVersion": 3');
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
            formatVersion: 4,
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
            formatVersion: 2,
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
            formatVersion: 2,
            id: "x",
            name: "Bot",
            createdAt: "now",
            updatedAt: "now",
            sourceKind: "blank",
            sourceId: null,
            ir: { irVersion: 1, projectId: "x", name: "Bot", blocks: [] },
            tests: { scenarios: "nope" },
            editor: { kind: "blockly", workspace: {} },
          }),
        ),
      "invalid-fields",
    );
  });

  it("migrates v2 project files to v3 and round-trips database designs", () => {
    const v2File = {
      format: "botforge-project",
      formatVersion: 2,
      id: "v2-project",
      name: "Version two",
      createdAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-20T10:00:00.000Z",
      sourceKind: "blank",
      sourceId: null,
      ir: {
        irVersion: 1,
        projectId: "v2-project",
        name: "Version two",
        blocks: [{ id: "evt", type: "event_command", fields: { command: "/start" } }],
      },
      tests: { scenarios: [] },
      editor: { kind: "blockly", workspace: { blocks: { languageVersion: 0, blocks: [] } } },
    };
    const migrated = parseProjectFileDetailed(JSON.stringify(v2File));
    expect(migrated.migratedFrom).toBe(2);
    expect(migrated.file.formatVersion).toBe(3);
    expect(migrated.file.ir.blocks[0]?.id).toBe("evt");

    const database = {
      engine: "sqlite" as const,
      schemaVersion: 1,
      tables: [
        {
          id: "table-1",
          name: "players",
          columns: [
            { id: "col-1", name: "id", type: "text" as const, primaryKey: true },
            { id: "col-2", name: "name", type: "text" as const },
          ],
        },
      ],
      relations: [],
      migrations: [
        {
          id: "mig-1",
          version: 1,
          createdAt: "2026-12-20T10:00:00.000Z",
          description: "Create players",
          ops: [
            {
              kind: "create_table" as const,
              table: {
                id: "table-1",
                name: "players",
                columns: [
                  { id: "col-1", name: "id", type: "text" as const, primaryKey: true },
                  { id: "col-2", name: "name", type: "text" as const },
                ],
              },
            },
          ],
        },
      ],
      sampleData: { players: [{ id: "p1", name: "Mina" }] },
    };
    const withDatabase = createProjectFile(
      summary,
      workspace,
      [],
      "2026-12-20T11:00:00.000Z",
      database,
    );
    const parsed = parseProjectFile(serializeProjectFile(withDatabase));
    expect(parsed.ir.database).toEqual(database);
    expect(JSON.parse(serializeProjectFile(withDatabase))).toMatchObject({
      formatVersion: 3,
      ir: { database: { engine: "sqlite", tables: [{ name: "players" }] } },
    });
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
