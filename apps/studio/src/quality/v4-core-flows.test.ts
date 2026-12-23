import { beforeEach, describe, expect, it } from "vitest";

import { collectProjectBackup, restoreProjectBackupPayload } from "../backup/backup";
import { addSnapshot, loadHistory, MAX_SNAPSHOTS } from "../collab/history";
import {
  applySchemaChange,
  createDraftColumn,
  createDraftTable,
  emptyDatabase,
  migrationIsRollbackSafe,
  parseDatabaseBackup,
  serializeDatabaseBackup,
  validateDatabase,
} from "../database/model";
import { validateIr } from "../ir/validate";
import {
  createProjectFile,
  loadProjectDocument,
  loadMigrationBackup,
  projectDocumentStorageKey,
  projectJournalStorageKey,
  saveProjectDocument,
  serializeProjectFile,
} from "../project-file";
import { saveProjects } from "../projects";
import { runSimulation } from "../simulator/engine";
import { templateIr } from "../templates";

beforeEach(() => window.localStorage.clear());

const summary = {
  id: "core-flow",
  name: "جریان اصلی 🚀",
  sourceKind: "blank" as const,
  sourceId: null,
  createdAt: "2026-12-22T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
};

const workspace = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: "event_command",
        id: "evt",
        fields: { command: "/start" },
        next: {
          block: {
            type: "send_message",
            id: "send",
            inputs: {
              text: { block: { type: "text_literal", id: "txt", fields: { value: "سلام!" } } },
            },
          },
        },
      },
    ],
  },
};

describe("stage 44 core flow bug sweep", () => {
  it("recovers unsaved journal work, migrates old files and keeps backups", () => {
    const file = createProjectFile(summary, workspace);
    saveProjectDocument(file);
    expect(loadProjectDocument("core-flow")).toMatchObject({ status: "ok" });

    // Simulate a crash after writing the journal but before replacing main.
    const journal = serializeProjectFile({
      ...file,
      name: "نسخه نجات‌یافته",
    });
    window.localStorage.setItem(projectJournalStorageKey("core-flow"), journal);
    const recovered = loadProjectDocument("core-flow");
    expect(recovered.status).toBe("ok");
    if (recovered.status === "ok") {
      expect(recovered.recoveredFromJournal).toBe(true);
      expect(recovered.file.name).toBe("نسخه نجات‌یافته");
    }

    // A v1 project document migrates from workspace and keeps a raw backup.
    const legacy = JSON.parse(serializeProjectFile(file)) as Record<string, unknown>;
    legacy.formatVersion = 1;
    delete legacy.ir;
    delete legacy.tests;
    window.localStorage.setItem(projectDocumentStorageKey("core-flow"), JSON.stringify(legacy));
    const migrated = loadProjectDocument("core-flow");
    expect(migrated).toMatchObject({ status: "ok", migratedFrom: 1 });
    expect(loadMigrationBackup("core-flow")).toContain('"formatVersion":1');

    // Backup collect + restore replace keeps the project and its IR.
    window.localStorage.clear();
    saveProjects([{ ...summary }]);
    saveProjectDocument(file);
    const payload = collectProjectBackup();
    expect(payload.projects).toHaveLength(1);
    window.localStorage.clear();
    const restored = restoreProjectBackupPayload(payload, "replace");
    expect(restored.restored).toBe(1);
    const loaded = loadProjectDocument("core-flow");
    expect(loaded.status).toBe("ok");
  });

  it("keeps undo history capped and restores exact workspace snapshots", () => {
    const ir = templateIr("welcome")!;
    for (let i = 0; i < 25; i += 1) {
      addSnapshot("history-flow", {
        label: `Step ${i}`,
        ir: { ...ir, name: `Bot ${i}` },
        workspace: { step: i },
      });
    }
    const snapshots = loadHistory("history-flow");
    expect(snapshots).toHaveLength(MAX_SNAPSHOTS);
    expect(snapshots[snapshots.length - 1]?.label).toBe("Step 24");
    const restored = snapshots[snapshots.length - 1]!;
    expect(restored.ir.name).toBe("Bot 24");
    expect(restored.workspace).toEqual({ step: 24 });
  });

  it("runs welcome flow end-to-end in simulator and scenario runner", () => {
    const ir = templateIr("welcome")!;
    expect(validateIr(ir).valid).toBe(true);
    const result = runSimulation(ir, { text: "/start" });
    expect(result.matchedEvent).toBe(true);
    expect(result.newMessages.length).toBeGreaterThan(0);
    expect(result.errors).toEqual([]);
  });

  it("keeps database designer migrations, rollback safety and backups intact", () => {
    const base = emptyDatabase();
    const table = createDraftTable(base.tables, "members");
    table.columns.push(createDraftColumn(table.columns));
    const created = applySchemaChange(base, { tables: [table] }, "Create members");
    expect(created.migration?.rollbackSafe).toBe(true);
    expect(created.migration && migrationIsRollbackSafe(created.migration.ops)).toBe(true);
    expect(validateDatabase(created.database)).toEqual([]);

    const renamed = {
      ...created.database.tables[0]!,
      name: "users",
    };
    const changed = applySchemaChange(
      created.database,
      {
        tables: [renamed],
        sampleData: { members: [{ id: "1", name: "Sara" }] },
      },
      "Rename to users",
    );
    expect(changed.database.sampleData.users?.[0]?.name).toBe("Sara");
    expect(changed.database.sampleData.members).toBeUndefined();
    const serialized = serializeDatabaseBackup(changed.database);
    expect(parseDatabaseBackup(serialized)?.engine).toBe("sqlite");

    const destructive = applySchemaChange(changed.database, { tables: [] }, "Drop all tables");
    expect(destructive.migration?.rollbackSafe).toBe(false);
  });
});
