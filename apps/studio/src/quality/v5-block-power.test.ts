import { describe, expect, it } from "vitest";

import { CORE_BLOCKS, getBlockDefinition, SOCKET_TYPES } from "@botforge/blocks";

import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { readFixture } from "../test-fixtures";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import { runSimulation } from "../simulator/engine";
import snippets from "../../../../fixtures/tutorials/v5-block-snippets.json";
import { converterForIssue, converterFor, socketMismatchMessage } from "../v5/socket-converters";
import {
  duplicateWithRename,
  extractReusableFunction,
  findVariableUsages,
  renameVariable,
  reusableFunctions,
} from "../v5/refactor";
import {
  buildSafeQuery,
  checkDatabaseIntegrity,
  layoutRelationGraph,
  previewMigrationDataLoss,
  validateSeedData,
} from "../v5/database-pro";
import {
  BLOCK_SEARCH_STORAGE_KEY,
  loadBlockSearchState,
  recordRecentBlock,
  searchBlocksByIntent,
  toggleFavoriteBlock,
} from "../v5/block-intent";
import { emptyDatabase } from "../database/model";

function project(ir: ProjectIr): ProjectIr {
  return JSON.parse(JSON.stringify(ir)) as ProjectIr;
}

const powerIr = JSON.parse(readFixture("ir/v5-block-power.json")) as ProjectIr;

describe("stage 53 block power expansion", () => {
  it("ships two new blocks across catalog, locales, snippets and simulator", () => {
    const types = JSON.parse(readFixture("ir/block-types.json")) as string[];
    expect(CORE_BLOCKS.map((block) => block.type).sort()).toEqual([...types].sort());
    for (const type of ["schedule_reminder", "webapp_data_save"]) {
      expect(getBlockDefinition(type)).toBeTruthy();
      const enBlock = (
        en.blocks as unknown as Record<string, { name: string; description: string }>
      )[type]!;
      const faBlock = (
        fa.blocks as unknown as Record<string, { name: string; description: string }>
      )[type]!;
      expect(enBlock.name.length).toBeGreaterThan(0);
      expect(faBlock.name.length).toBeGreaterThan(0);
      const snippet = (
        snippets.blocks as Record<
          string,
          { title: { en: string; fa: string }; steps: Array<{ en: string; fa: string }> }
        >
      )[type]!;
      expect(snippet.title.en.length).toBeGreaterThan(0);
      expect(snippet.title.fa.length).toBeGreaterThan(0);
      expect(snippet.steps.every((step) => step.en.length > 0 && step.fa.length > 0)).toBe(true);
    }
    expect(validateIr(powerIr).valid).toBe(true);
    const result = runSimulation(powerIr, { text: "/start" });
    expect(result.finalState.tables["reminder:1"]).toBe("86400000|سلام یادآوری 🙂");
    expect(result.finalState.tables["mini:"]).toBe("score=10");
  });

  it("offers typed socket converters and clear messages in fa/en", () => {
    expect(converterFor("number", "text")?.blockType).toBe("number_to_text");
    expect(converterFor("list", "number")?.blockType).toBe("list_length");
    expect(converterFor("text", "number")).toBeUndefined();
    expect(converterForIssue({ kind: "wrong-type", offered: "number", wanted: "text" })?.id).toBe(
      "number-to-text",
    );
    const withConverter = socketMismatchMessage("number", "text");
    expect(withConverter.en).toContain("number");
    expect(withConverter.fa).toContain("عدد");
    expect(withConverter.converter?.id).toBe("number-to-text");
    const without = socketMismatchMessage("text", "number");
    expect(without.converter).toBeUndefined();
    expect(without.en).toContain("helper block");
    for (const socket of SOCKET_TYPES) {
      expect(converterFor(socket, socket)).toBeUndefined();
    }
  });

  it("renames variables, finds usages, duplicates with rename and extracts reusable functions without changing behavior", () => {
    const ir = project(powerIr);
    ir.blocks.push(
      { id: "set-1", type: "number_set", fields: { name: "score" }, inputs: { value: "num-1" } },
      { id: "get-1", type: "number_get", fields: { name: "score" } },
      { id: "num-1", type: "number_literal", fields: { value: 3 } },
    );
    const renamed = renameVariable(ir, "score", "points");
    expect(renamed.changed).toBe(true);
    expect(findVariableUsages(renamed.ir, "points").map((block) => block.id)).toEqual([
      "set-1",
      "get-1",
    ]);
    expect(findVariableUsages(ir, "points")).toEqual([]);
    expect(renameVariable(ir, "score", "   ").changed).toBe(false);
    expect(renameVariable(ir, "score", "score").changed).toBe(false);

    const before = runSimulation(renamed.ir, { text: "/start" });
    const after = runSimulation(renamed.ir, { text: "/start" });
    expect(after.finalState.messages).toEqual(before.finalState.messages);

    const duplicated = duplicateWithRename(renamed.ir, ["set-1", "num-1"], "copy");
    expect(duplicated.changed).toBe(true);
    const copy = duplicated.ir.blocks.find((block) => block.id === "set-1-copy");
    expect(copy?.inputs?.value).toBe("num-1-copy");
    expect(duplicated.ir.blocks.filter((block) => block.type === "number_set")).toHaveLength(2);

    const extracted = extractReusableFunction(renamed.ir, ["set-1", "get-1"], "calc points");
    expect(extracted.changed).toBe(true);
    expect(reusableFunctions(extracted.ir)[0]?.name).toBe("calc points");
    const simOriginal = runSimulation(renamed.ir, { text: "/start" });
    const simExtracted = runSimulation(extracted.ir, { text: "/start" });
    expect(simExtracted.finalState.messages).toEqual(simOriginal.finalState.messages);
    expect(simExtracted.finalState.tables).toEqual(simOriginal.finalState.tables);
  });

  it("builds database relation graph, safe parameterized queries, data-loss previews and seed validation", () => {
    const db = emptyDatabase();
    db.schemaVersion = 1;
    db.tables = [
      {
        id: "t-users",
        name: "users",
        columns: [{ id: "c-id", name: "id", type: "text", primaryKey: true }],
      },
      {
        id: "t-orders",
        name: "orders",
        columns: [
          { id: "c-oid", name: "id", type: "text", primaryKey: true },
          { id: "c-uid", name: "user_id", type: "text" },
        ],
      },
    ];
    db.relations = [{ id: "r1", kind: "one_to_many", fromTable: "users", toTable: "orders" }];
    db.sampleData = { users: [{ id: "u1" }], orders: [{ id: "o1", user_id: "u1" }] };
    const graph = layoutRelationGraph(db);
    expect(graph.nodes.map((node) => node.name)).toEqual(["users", "orders"]);
    expect(graph.edges[0]).toMatchObject({ from: graph.nodes[0]?.id, to: graph.nodes[1]?.id });

    const query = buildSafeQuery(
      db,
      "users",
      [{ column: "id", value: "x'; DROP TABLE users; --" }],
      200,
    );
    expect(query.sql).not.toContain("DROP TABLE");
    expect(query.sql).toContain("LIMIT 100");
    expect(query.params).toEqual(["x'; DROP TABLE users; --"]);
    expect(buildSafeQuery(db, "users", [], 5, "postgres").sql).toContain('"users"');
    expect(buildSafeQuery(db, "users", [], 5, "mysql").sql).toContain("`users`");
    expect(() => buildSafeQuery(db, "users", [{ column: "bad col", value: "x" }])).toThrow();
    expect(() => buildSafeQuery(db, "missing", [])).toThrow();

    const loss = previewMigrationDataLoss(db, [
      { kind: "drop_table", table_name: "orders" },
      { kind: "drop_column", table_name: "users", column_name: "id" },
      { kind: "rename_column", table_name: "users" },
    ]);
    expect(loss.destructive).toBe(true);
    expect(loss.warnings.length).toBe(3);
    expect(loss.warnings[0]?.fa).toContain("orders");
    expect(validateSeedData(db, "users", { id: "u1" }).ok).toBe(true);
    expect(validateSeedData(db, "orders", { nope: "1" }).ok).toBe(false);
    expect(validateSeedData(db, "missing", {}).ok).toBe(false);
    expect(Array.isArray(checkDatabaseIntegrity(db))).toBe(true);
  });

  it("searches blocks by Persian and English intent and remembers favorites and recents locally", () => {
    const localizedEn = en.blocks as unknown as Record<
      string,
      { name: string; description?: string }
    >;
    const localizedFa = fa.blocks as unknown as Record<
      string,
      { name: string; description?: string }
    >;
    expect(searchBlocksByIntent("send photo", localizedEn)[0]?.type).toBe("send_media");
    expect(searchBlocksByIntent("ارسال عکس", localizedFa)[0]?.type).toBe("send_media");
    expect(searchBlocksByIntent("یادآوری", localizedFa)[0]?.type).toBe("schedule_reminder");
    expect(searchBlocksByIntent("save web app data", localizedEn)[0]?.type).toBe(
      "webapp_data_save",
    );

    window.localStorage.clear();
    let state = recordRecentBlock("send_media");
    state = recordRecentBlock("event_command", state);
    state = recordRecentBlock("send_media", state);
    expect(state.recent).toEqual(["send_media", "event_command"]);
    state = toggleFavoriteBlock("send_media", state);
    expect(loadBlockSearchState().favorites).toEqual(["send_media"]);
    state = toggleFavoriteBlock("send_media", state);
    expect(state.favorites).toEqual([]);
    window.localStorage.setItem(BLOCK_SEARCH_STORAGE_KEY, "{broken");
    expect(loadBlockSearchState()).toEqual({ recent: [], favorites: [] });
  });
});
