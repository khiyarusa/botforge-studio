import { describe, expect, it } from "vitest";

import { readFixture } from "../test-fixtures";
import { validateIr } from "../ir/validate";
import type { ProjectIr } from "../ir/types";
import { createSimulatorState, runSimulation } from "./engine";

interface ExpectedStep {
  input: string;
  replies: string[];
  buttons: string[][];
  variables: Record<string, number>;
  tables: Record<string, string>;
}

describe("stage 25 conformance suite", () => {
  it("runs 240 deterministic programs with expected observable behavior", () => {
    const ir = JSON.parse(readFixture("ir/conformance-suite.json")) as ProjectIr;
    const scenario = JSON.parse(readFixture("behavior/conformance-scenario.json")) as {
      steps: Array<{ input: string; expect: string | null }>;
    };
    const expected = JSON.parse(
      readFixture("behavior/conformance-expected.json"),
    ) as ExpectedStep[];
    expect(scenario.steps.length).toBe(240);
    expect(expected).toHaveLength(240);
    expect(new Set(scenario.steps.map((step) => step.input)).size).toBe(240);
    const report = validateIr(ir);
    expect(report.diagnostics).toEqual([]);
    expect(report.valid).toBe(true);

    let state = createSimulatorState();
    const results: ExpectedStep[] = [];
    for (const step of scenario.steps) {
      const result = runSimulation(
        ir,
        { text: step.input },
        { previousState: state, fakeUserName: "Mina" },
      );
      state = result.finalState;
      const botMessages = result.newMessages.filter((message) => message.sender === "bot");
      const sorted = <T>(object: Record<string, T>) =>
        Object.fromEntries(
          Object.keys(object)
            .sort()
            .map((key) => [key, object[key]]),
        ) as Record<string, T>;
      results.push({
        input: step.input,
        replies: botMessages.map((message) => message.text),
        buttons: botMessages.map((message) => (message.buttons ?? []).map((button) => button.text)),
        variables: sorted(state.variables),
        tables: sorted(state.tables),
      });
    }
    expect(results).toEqual(expected);
    expect(state.variables.v002).toBe(8);
    expect(state.variables.r006).toBe(2);
    expect(state.tables["dead_letter:1"]).toBe("order-005|check 005 failed");
    expect(state.tables.t236).toBe("v236");
  });
});
