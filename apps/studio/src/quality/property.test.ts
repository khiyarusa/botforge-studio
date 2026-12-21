import { describe, expect, it } from "vitest";

import { migrateIrObject } from "../ir/migrate";
import type { IrBlock, ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import { runSimulation } from "../simulator/engine";

class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state;
  }
  int(max: number): number {
    return this.next() % Math.max(1, max);
  }
}

function randomProgram(
  rng: Rng,
  index: number,
): { ir: ProjectIr; input: string; expected: string } {
  const kind = rng.int(3);
  const suffix = rng.int(1000);
  const message = `Hello property ${index}-${suffix}`;
  const blocks: IrBlock[] = [
    {
      id: "evt",
      type: kind === 0 ? "event_command" : kind === 1 ? "event_message" : "event_join",
      ...(kind === 0 ? { fields: { command: `/p${suffix}` } } : {}),
      next: "send",
    },
    { id: "send", type: "send_message", inputs: { text: "text" } },
    { id: "text", type: "text_literal", fields: { value: message } },
  ];
  return {
    ir: { irVersion: 1, projectId: `prop-${index}`, name: `Property ${index}`, blocks },
    input: kind === 0 ? `/p${suffix}` : kind === 1 ? "anything" : "[join]",
    expected: message,
  };
}

describe("property-based simulator and IR invariants (stage 20)", () => {
  it("random valid programs validate, migrate, simulate and survive JSON round-trips", () => {
    const rng = new Rng(0x19a2b3c4);
    for (let index = 0; index < 120; index += 1) {
      const { ir, input, expected } = randomProgram(rng, index);
      const report = validateIr(ir);
      expect(report.valid, JSON.stringify(report.diagnostics)).toBe(true);
      const roundTrip = migrateIrObject(JSON.parse(JSON.stringify(ir)));
      expect(roundTrip.blocks.map((block) => block.type)).toEqual(
        ir.blocks.map((block) => block.type),
      );
      const result = runSimulation(roundTrip, { text: input });
      expect(result.matchedEvent).toBe(true);
      expect(result.newMessages.map((message) => message.text)).toEqual([expected]);
    }
  });

  it("random invalid projects never throw from validation or simulation", () => {
    const rng = new Rng(0x0badc0de);
    for (let index = 0; index < 200; index += 1) {
      const blocks = Array.from({ length: rng.int(8) }, (_value, blockIndex) => ({
        id: rng.int(3) === 0 ? "" : `b-${blockIndex}`,
        type: ["event_command", "send_message", "text_literal", "unknown_x"][rng.int(4)]!,
        ...(rng.int(2) === 0 ? { fields: { command: 42, value: { bad: true } } } : {}),
        ...(rng.int(2) === 0 ? { next: "missing-target" } : {}),
      })) as unknown as IrBlock[];
      const ir = { irVersion: 1, projectId: "bad", name: "Bad", blocks } as unknown as ProjectIr;
      const report = validateIr(ir);
      expect(typeof report.valid).toBe("boolean");
      expect(Array.isArray(report.diagnostics)).toBe(true);
      expect(() => runSimulation(ir, { text: "/start" })).not.toThrow();
    }
  });
});
