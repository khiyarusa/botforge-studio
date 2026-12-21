import { describe, expect, it, vi } from "vitest";

import type { ProjectSummary } from "../projects";
import {
  createProjectFile,
  loadProjectDocument,
  parseProjectFile,
  projectDocumentStorageKey,
  projectJournalStorageKey,
  saveProjectDocument,
  serializeProjectFile,
} from "../project-file";

const summary: ProjectSummary = {
  id: "journal-project",
  name: "Journal project",
  sourceKind: "blank",
  sourceId: null,
  createdAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:00:00.000Z",
};

const workspaceV1 = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: "event_command",
        id: "evt-1",
        fields: { command: "/start" },
        next: {
          block: {
            type: "send_message",
            id: "send-1",
            inputs: {
              text: { block: { type: "text_literal", id: "txt-1", fields: { value: "V1" } } },
            },
          },
        },
      },
    ],
  },
};

const workspaceV2 = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: "event_command",
        id: "evt-1",
        fields: { command: "/start" },
        next: {
          block: {
            type: "send_message",
            id: "send-1",
            inputs: {
              text: { block: { type: "text_literal", id: "txt-2", fields: { value: "V2" } } },
            },
          },
        },
      },
    ],
  },
};

function messageText(raw: string): string {
  const file = parseProjectFile(raw);
  const workspace = file.editor.workspace as {
    blocks?: {
      blocks?: Array<{
        next?: { block?: { inputs?: { text?: { block?: { fields?: { value?: unknown } } } } } };
      }>;
    };
  };
  return String(
    workspace.blocks?.blocks?.[0]?.next?.block?.inputs?.text?.block?.fields?.value ?? "",
  );
}

describe("autosave journal and kill safety (stage 20)", () => {
  it("recovers the newest save after a crash between journal and main write", () => {
    window.localStorage.clear();
    const v1 = createProjectFile(summary, workspaceV1);
    expect(saveProjectDocument(v1)).toBe(true);
    expect(window.localStorage.getItem(projectJournalStorageKey(summary.id))).toBeNull();

    const originalSetItem = Storage.prototype.setItem;
    let count = 0;
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      count += 1;
      if (key === projectDocumentStorageKey(summary.id) && count >= 2) {
        throw new Error("simulated kill before main save");
      }
      originalSetItem.call(this, key, value);
    });
    try {
      const v2 = createProjectFile(summary, workspaceV2, [], "2026-12-20T10:01:00.000Z");
      expect(saveProjectDocument(v2)).toBe(true);
      // main still v1, journal holds v2
      expect(messageText(window.localStorage.getItem(projectDocumentStorageKey(summary.id))!)).toBe(
        "V1",
      );
      expect(messageText(window.localStorage.getItem(projectJournalStorageKey(summary.id))!)).toBe(
        "V2",
      );
    } finally {
      spy.mockRestore();
    }
    const loaded = loadProjectDocument(summary.id);
    expect(loaded.status).toBe("ok");
    if (loaded.status === "ok") {
      expect(messageText(serializeProjectFile(loaded.file))).toBe("V2");
      expect(loaded.recoveredFromJournal).toBe(true);
    }
    expect(window.localStorage.getItem(projectJournalStorageKey(summary.id))).toBeNull();
  });

  it("never loses completed work for random kill points", () => {
    window.localStorage.clear();
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    const v1 = createProjectFile(summary, workspaceV1);
    expect(saveProjectDocument(v1)).toBe(true);
    for (let killAfter = 0; killAfter <= 4; killAfter += 1) {
      let operations = 0;
      const setSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
        this: Storage,
        key: string,
        value: string,
      ) {
        operations += 1;
        if (operations > killAfter) {
          throw new Error("simulated kill");
        }
        return originalSetItem.call(this, key, value);
      });
      const removeSpy = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (
        this: Storage,
        key: string,
      ) {
        operations += 1;
        if (operations > killAfter) {
          throw new Error("simulated kill");
        }
        return originalRemoveItem.call(this, key);
      });
      try {
        const next = createProjectFile(summary, workspaceV2, [], "2026-12-20T10:02:00.000Z");
        const saved = saveProjectDocument(next);
        void saved;
      } finally {
        setSpy.mockRestore();
        removeSpy.mockRestore();
      }
      const loaded = loadProjectDocument(summary.id);
      expect(loaded.status).toBe("ok");
      if (loaded.status === "ok") {
        const text = messageText(serializeProjectFile(loaded.file));
        expect(["V1", "V2"]).toContain(text);
      }
      // reset to V1 baseline for the next kill point
      window.localStorage.clear();
      expect(saveProjectDocument(v1)).toBe(true);
    }
  });

  it("ignores a corrupt journal and still opens the last valid main save", () => {
    window.localStorage.clear();
    const v1 = createProjectFile(summary, workspaceV1);
    expect(saveProjectDocument(v1)).toBe(true);
    window.localStorage.setItem(projectJournalStorageKey(summary.id), "{broken journal");
    const loaded = loadProjectDocument(summary.id);
    expect(loaded.status).toBe("ok");
    if (loaded.status === "ok") {
      expect(loaded.recoveredFromJournal).toBeUndefined();
    }
  });
});
