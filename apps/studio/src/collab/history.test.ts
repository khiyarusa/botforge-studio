import { afterEach, describe, expect, it } from "vitest";

import type { ProjectIr } from "../ir/types";
import {
  addComment,
  deleteComment,
  loadComments,
  setCommentResolved,
  COMMENTS_STORAGE_PREFIX,
} from "./comments";
import {
  HISTORY_STORAGE_PREFIX,
  MAX_SNAPSHOTS,
  addSnapshot,
  diffSnapshots,
  loadHistory,
  saveHistory,
} from "./history";

function ir(blocks: ProjectIr["blocks"]): ProjectIr {
  return { irVersion: 1, projectId: "p1", name: "Project", blocks };
}

afterEach(() => {
  window.localStorage.clear();
});

describe("version history, diffs and block comments (stage 16)", () => {
  it("saves deduplicated snapshots, caps history and restores stored data safely", () => {
    const first = ir([{ id: "e", type: "event_command", fields: { command: "/start" } }]);
    const added = addSnapshot(
      "p1",
      { label: "First", ir: first, workspace: { blocks: [] } },
      new Date("2026-12-20T10:00:00Z"),
    );
    expect(added.duplicate).toBe(false);
    const duplicate = addSnapshot(
      "p1",
      { label: "First", ir: first, workspace: { blocks: [] } },
      new Date("2026-12-20T10:01:00Z"),
    );
    expect(duplicate.duplicate).toBe(true);
    const relabeled = addSnapshot(
      "p1",
      { label: "Backup", ir: first, workspace: { blocks: [] } },
      new Date("2026-12-20T10:02:00Z"),
    );
    expect(relabeled.duplicate).toBe(false);
    expect(loadHistory("p1")).toHaveLength(2);

    for (let index = 0; index < MAX_SNAPSHOTS + 5; index += 1) {
      addSnapshot(
        "p1",
        {
          label: `v${index}`,
          ir: ir([{ id: `e${index}`, type: "event_command", fields: { command: `/c${index}` } }]),
          workspace: { blocks: [index] },
        },
        new Date(2026, 11, 20, 10, index),
      );
    }
    const history = loadHistory("p1");
    expect(history).toHaveLength(MAX_SNAPSHOTS);
    expect(history.at(-1)?.label).toBe(`v${MAX_SNAPSHOTS + 4}`);
    expect(history[0]?.label).not.toBe("First");

    window.localStorage.setItem(`${HISTORY_STORAGE_PREFIX}p1`, "{broken");
    expect(loadHistory("p1")).toEqual([]);
    window.localStorage.setItem(
      `${HISTORY_STORAGE_PREFIX}p1`,
      JSON.stringify([history[0], { bad: true }, null]),
    );
    expect(loadHistory("p1")).toHaveLength(1);
    expect(saveHistory("p1", history)).toBe(true);
  });

  it("computes added, removed and changed blocks for visual diffs", () => {
    const older = ir([
      { id: "e", type: "event_command", fields: { command: "/start" }, next: "s" },
      { id: "s", type: "send_message", inputs: { text: "t" } },
      { id: "t", type: "text_literal", fields: { value: "Old" } },
      { id: "gone", type: "send_message", inputs: { text: "t" } },
    ]);
    const newer = ir([
      { id: "e", type: "event_command", fields: { command: "/go" }, next: "s" },
      { id: "s", type: "send_message", inputs: { text: "t" } },
      { id: "t", type: "text_literal", fields: { value: "New" } },
      { id: "extra", type: "send_message", inputs: { text: "t" } },
    ]);
    const diff = diffSnapshots(older, newer);
    expect(diff.added.map((block) => block.id)).toEqual(["extra"]);
    expect(diff.removed.map((block) => block.id)).toEqual(["gone"]);
    expect(diff.changed).toEqual([
      { id: "e", type: "event_command", changes: ["fields"] },
      { id: "t", type: "text_literal", changes: ["fields"] },
    ]);
    const same = diffSnapshots(newer, newer);
    expect(same.added).toHaveLength(0);
    expect(same.removed).toHaveLength(0);
    expect(same.changed).toHaveLength(0);
  });

  it("adds, resolves, deletes and persists block comments safely", () => {
    const added = addComment(
      "p1",
      { blockId: "s", blockType: "send_message", author: "Mina", text: "  Make this shorter  " },
      new Date("2026-12-20T12:00:00Z"),
    );
    expect(added.comment).toMatchObject({
      blockId: "s",
      author: "Mina",
      text: "Make this shorter",
      resolved: false,
    });
    expect(loadComments("p1")).toHaveLength(1);
    expect(
      addComment("p1", { blockId: "s", blockType: "send_message", author: "x", text: " " }).error,
    ).toBe("empty-text");
    expect(
      addComment("p1", { blockId: "", blockType: "send_message", author: "x", text: "x" }).error,
    ).toBe("empty-block");
    expect(
      addComment("p1", {
        blockId: "s",
        blockType: "send_message",
        author: "x",
        text: "a".repeat(501),
      }).error,
    ).toBe("too-long");
    const resolved = setCommentResolved("p1", added.comment!.id, true);
    expect(resolved[0]?.resolved).toBe(true);
    expect(deleteComment("p1", added.comment!.id)).toEqual([]);
    window.localStorage.setItem(`${COMMENTS_STORAGE_PREFIX}p1`, "{bad");
    expect(loadComments("p1")).toEqual([]);
  });
});
