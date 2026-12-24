import { describe, expect, it } from "vitest";

import type { DatabaseColumn, DatabaseTable } from "../ir/types";
import { applySchemaChange, emptyDatabase } from "../database/model";

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe("stage 66 random visual schema -> migration exactness", () => {
  it("creates exactly the chosen tables and columns in additive migrations", () => {
    const random = makeRandom(0x6000_0066);
    const types: DatabaseColumn["type"][] = ["text", "integer", "real", "boolean"];
    for (let run = 0; run < 80; run += 1) {
      const tableCount = 1 + Math.floor(random() * 4);
      const tables: DatabaseTable[] = [];
      for (let t = 0; t < tableCount; t += 1) {
        const columnCount = 1 + Math.floor(random() * 4);
        const columns: DatabaseColumn[] = [];
        for (let c = 0; c < columnCount; c += 1) {
          columns.push({
            id: `c-${run}-${t}-${c}`,
            name: c === 0 ? "id" : `field_${c}`,
            type: types[Math.floor(random() * types.length)]!,
            primaryKey: c === 0,
            unique: c === 0,
          });
        }
        tables.push({ id: `t-${run}-${t}`, name: `table_${t}`, columns });
      }
      const result = applySchemaChange(
        emptyDatabase(),
        { tables, sampleData: {} },
        `Visual schema ${run}`,
        "2026-12-24T00:00:00.000Z",
      );
      expect(result.migration, `run ${run}`).not.toBeNull();
      expect(result.database.tables.map((table) => table.name)).toEqual(
        tables.map((table) => table.name),
      );
      for (const table of tables) {
        const stored = result.database.tables.find((item) => item.name === table.name);
        expect(stored?.columns.map((column) => column.name)).toEqual(
          table.columns.map((column) => column.name),
        );
      }
      const createOps = result.migration!.ops.filter((op) => op.kind === "create_table");
      expect(createOps).toHaveLength(tableCount);
      expect(createOps.map((op) => ("table" in op ? op.table.name : ""))).toEqual(
        tables.map((table) => table.name),
      );
    }
  });
});
