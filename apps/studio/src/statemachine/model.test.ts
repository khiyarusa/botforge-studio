import { describe, expect, it } from "vitest";

import fixture from "../../../../fixtures/statemachine/welcome-flow.json";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import { runSimulation, type ChatButton } from "../simulator/engine";
import { createScenario, runScenario } from "../simulator/scenario";
import {
  STATE_VARIABLE,
  compileStateMachineToIr,
  demoStateMachine,
  normalizeStateMachine,
  removeState,
  removeTransition,
  addTransition,
  addState,
  updateTransition,
} from "./model";

function blockVersionBot(): ProjectIr {
  return {
    irVersion: 5,
    projectId: "state-machine-demo",
    name: "Welcome flow",
    blocks: [
      { id: "b-entry", type: "event_command", fields: { command: "/start" }, next: "b-menu-state" },
      {
        id: "b-menu-state",
        type: "number_set",
        fields: { name: STATE_VARIABLE },
        inputs: { value: "b-one" },
        next: "b-menu-send",
      },
      { id: "b-one", type: "number_literal", fields: { value: 1 } },
      {
        id: "b-menu-send",
        type: "send_buttons",
        inputs: { text: "b-menu-text" },
        fields: { button1: "About", button2: "Help" },
      },
      { id: "b-menu-text", type: "text_literal", fields: { value: "Welcome! Pick an option." } },

      {
        id: "b-evt-about",
        type: "event_button",
        fields: { payload: "About" },
        next: "b-about-guard",
      },
      {
        id: "b-about-guard",
        type: "logic_if",
        inputs: { condition: "b-about-cmp" },
        statements: { do: "b-about-state" },
      },
      {
        id: "b-about-cmp",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "b-about-get1", b: "b-about-one2" },
      },
      { id: "b-about-get1", type: "number_get", fields: { name: STATE_VARIABLE } },
      { id: "b-about-one2", type: "number_literal", fields: { value: 1 } },
      {
        id: "b-about-state",
        type: "number_set",
        fields: { name: STATE_VARIABLE },
        inputs: { value: "b-two" },
        next: "b-about-send",
      },
      { id: "b-two", type: "number_literal", fields: { value: 2 } },
      {
        id: "b-about-send",
        type: "send_buttons",
        inputs: { text: "b-about-text" },
        fields: { button1: "Back", button2: "About" },
      },
      {
        id: "b-about-text",
        type: "text_literal",
        fields: { value: "This bot is built with blocks in BotForge Studio." },
      },

      { id: "b-evt-help", type: "event_button", fields: { payload: "Help" }, next: "b-help-guard" },
      {
        id: "b-help-guard",
        type: "logic_if",
        inputs: { condition: "b-help-cmp" },
        statements: { do: "b-help-state" },
      },
      {
        id: "b-help-cmp",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "b-help-get1", b: "b-help-one2" },
      },
      { id: "b-help-get1", type: "number_get", fields: { name: STATE_VARIABLE } },
      { id: "b-help-one2", type: "number_literal", fields: { value: 1 } },
      {
        id: "b-help-state",
        type: "number_set",
        fields: { name: STATE_VARIABLE },
        inputs: { value: "b-three" },
        next: "b-help-send",
      },
      { id: "b-three", type: "number_literal", fields: { value: 3 } },
      {
        id: "b-help-send",
        type: "send_buttons",
        inputs: { text: "b-help-text" },
        fields: { button1: "Back", button2: "About" },
      },
      { id: "b-help-text", type: "text_literal", fields: { value: "Ask a group admin for help." } },

      // Back from About (state 2) to Menu (state 1)
      { id: "b-evt-back", type: "event_button", fields: { payload: "Back" }, next: "b-back-guard" },
      {
        id: "b-back-guard",
        type: "logic_if",
        inputs: { condition: "b-back-cmp" },
        statements: { do: "b-back-state" },
      },
      {
        id: "b-back-cmp",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "b-back-get", b: "b-back-two" },
      },
      { id: "b-back-get", type: "number_get", fields: { name: STATE_VARIABLE } },
      { id: "b-back-two", type: "number_literal", fields: { value: 2 } },
      {
        id: "b-back-state",
        type: "number_set",
        fields: { name: STATE_VARIABLE },
        inputs: { value: "b-back-one" },
        next: "b-back-send",
      },
      { id: "b-back-one", type: "number_literal", fields: { value: 1 } },
      {
        id: "b-back-send",
        type: "send_buttons",
        inputs: { text: "b-back-text" },
        fields: { button1: "About", button2: "Help" },
      },
      { id: "b-back-text", type: "text_literal", fields: { value: "Welcome! Pick an option." } },

      // Back from Help (state 3) to Menu (state 1)
      {
        id: "b-evt-help-back",
        type: "event_button",
        fields: { payload: "Back" },
        next: "b-hback-guard",
      },
      {
        id: "b-hback-guard",
        type: "logic_if",
        inputs: { condition: "b-hback-cmp" },
        statements: { do: "b-hback-state" },
      },
      {
        id: "b-hback-cmp",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "b-hback-get", b: "b-hback-three" },
      },
      { id: "b-hback-get", type: "number_get", fields: { name: STATE_VARIABLE } },
      { id: "b-hback-three", type: "number_literal", fields: { value: 3 } },
      {
        id: "b-hback-state",
        type: "number_set",
        fields: { name: STATE_VARIABLE },
        inputs: { value: "b-hback-one" },
        next: "b-hback-send",
      },
      { id: "b-hback-one", type: "number_literal", fields: { value: 1 } },
      {
        id: "b-hback-send",
        type: "send_buttons",
        inputs: { text: "b-hback-text" },
        fields: { button1: "About", button2: "Help" },
      },
      { id: "b-hback-text", type: "text_literal", fields: { value: "Welcome! Pick an option." } },

      // About while already in About stays and repeats
      {
        id: "b-evt-about-again",
        type: "event_button",
        fields: { payload: "About" },
        next: "b-about-again-guard",
      },
      {
        id: "b-about-again-guard",
        type: "logic_if",
        inputs: { condition: "b-about-again-cmp" },
        statements: { do: "b-about-again-state" },
      },
      {
        id: "b-about-again-cmp",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "b-about-again-get", b: "b-about-again-two" },
      },
      { id: "b-about-again-get", type: "number_get", fields: { name: STATE_VARIABLE } },
      { id: "b-about-again-two", type: "number_literal", fields: { value: 2 } },
      {
        id: "b-about-again-state",
        type: "number_set",
        fields: { name: STATE_VARIABLE },
        inputs: { value: "b-about-again-two-b" },
        next: "b-about-again-send",
      },
      { id: "b-about-again-two-b", type: "number_literal", fields: { value: 2 } },
      {
        id: "b-about-again-send",
        type: "send_buttons",
        inputs: { text: "b-about-again-text" },
        fields: { button1: "Back", button2: "About" },
      },
      {
        id: "b-about-again-text",
        type: "text_literal",
        fields: { value: "This bot is built with blocks in BotForge Studio." },
      },

      // About from Help (state 3) goes to About (state 2)
      {
        id: "b-evt-about-3",
        type: "event_button",
        fields: { payload: "About" },
        next: "b-about-3-guard",
      },
      {
        id: "b-about-3-guard",
        type: "logic_if",
        inputs: { condition: "b-about-3-cmp" },
        statements: { do: "b-about-3-state" },
      },
      {
        id: "b-about-3-cmp",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "b-about-3-get", b: "b-about-3-three" },
      },
      { id: "b-about-3-get", type: "number_get", fields: { name: STATE_VARIABLE } },
      { id: "b-about-3-three", type: "number_literal", fields: { value: 3 } },
      {
        id: "b-about-3-state",
        type: "number_set",
        fields: { name: STATE_VARIABLE },
        inputs: { value: "b-about-3-two" },
        next: "b-about-3-send",
      },
      { id: "b-about-3-two", type: "number_literal", fields: { value: 2 } },
      {
        id: "b-about-3-send",
        type: "send_buttons",
        inputs: { text: "b-about-3-text" },
        fields: { button1: "Back", button2: "About" },
      },
      {
        id: "b-about-3-text",
        type: "text_literal",
        fields: { value: "This bot is built with blocks in BotForge Studio." },
      },
    ],
  };
}

function click(payload: string): { text: string; button: ChatButton } {
  return { text: payload, button: { text: payload, payload } };
}

describe("stage 24 visual state machine compiler", () => {
  it("loads the shared fixture and compiles valid IR", () => {
    const normalized = normalizeStateMachine(fixture);
    expect(normalized).toBeDefined();
    expect(normalized!.states.map((state) => state.name)).toEqual(["Menu", "About", "Help"]);
    const ir = compileStateMachineToIr(normalized!, {
      id: "state-machine-demo",
      name: "Welcome flow",
    });
    const report = validateIr(ir);
    expect(report.diagnostics).toEqual([]);
    expect(report.valid).toBe(true);
    expect(ir.blocks.map((block) => block.type)).toContain("send_buttons");
    expect(ir.blocks.map((block) => block.type)).toContain("logic_if");
  });

  it("compiles the visual state machine to behavior identical to the block version", () => {
    const blockIr = blockVersionBot();
    expect(validateIr(blockIr).valid).toBe(true);
    const machineIr = compileStateMachineToIr(demoStateMachine(), {
      id: "state-machine-demo",
      name: "Welcome flow",
    });
    expect(validateIr(machineIr).valid).toBe(true);

    const inputs = [
      { text: "/start" },
      click("About"),
      click("About"),
      click("Back"),
      click("Help"),
      click("Back"),
      click("Unknown"),
      { text: "/start" },
    ];
    let blockState = runSimulation(blockIr, { text: "/start" }).finalState;
    let machineState = runSimulation(machineIr, { text: "/start" }).finalState;
    const visualize = (state: typeof blockState) =>
      state.messages.map((message) => ({
        sender: message.sender,
        text: message.text,
        buttons: message.buttons?.map((button) => button.payload) ?? [],
      }));
    expect(visualize(machineState)).toEqual(visualize(blockState));

    for (const input of inputs.slice(1)) {
      const blockResult = runSimulation(blockIr, input, { previousState: blockState });
      const machineResult = runSimulation(machineIr, input, { previousState: machineState });
      expect(visualize(machineResult.finalState)).toEqual(visualize(blockResult.finalState));
      expect(machineResult.finalState.variables).toEqual(blockResult.finalState.variables);
      expect(machineResult.newMessages.map((message) => message.text)).toEqual(
        blockResult.newMessages.map((message) => message.text),
      );
      blockState = blockResult.finalState;
      machineState = machineResult.finalState;
    }
    expect(machineState.variables[STATE_VARIABLE]).toBe(1);
  });

  it("runs button scenarios with the scenario runner inside the studio", () => {
    const ir = compileStateMachineToIr(demoStateMachine(), {
      id: "scenario-flow",
      name: "Scenario flow",
    });
    const scenario = createScenario("Click flow");
    scenario.steps = [
      { id: "s1", input: "/start", expect: "Welcome" },
      { id: "s2", input: "About", button: "About", expect: "built with blocks" },
      { id: "s3", input: "Back", button: "Back", expect: "Welcome" },
      { id: "s4", input: "Help", button: "Help", expect: "group admin" },
    ];
    const result = runScenario(ir, scenario);
    expect(result.passed).toBe(true);
    expect(result.steps.every((step) => step.passed)).toBe(true);

    const errorScenario = createScenario("Assert error");
    errorScenario.steps = [
      { id: "e1", input: "/start", expect: "Welcome", expectError: "does not happen" },
    ];
    expect(runScenario(ir, errorScenario).passed).toBe(false);
  });

  it("edits states and transitions safely without broken references", () => {
    let machine = demoStateMachine();
    machine = addState(machine);
    expect(machine.states).toHaveLength(4);
    const newState = machine.states[3]!;
    machine = addTransition(machine, newState.id);
    expect(machine.states[3]!.transitions).toHaveLength(1);
    const transitionId = machine.states[3]!.transitions[0]!.id;
    machine = updateTransition(machine, newState.id, transitionId, (transition) => ({
      ...transition,
      trigger: "command",
      label: "/hello",
      to: machine.states[0]!.id,
    }));
    expect(machine.states[3]!.transitions[0]!.trigger).toBe("command");
    machine = removeTransition(machine, newState.id, transitionId);
    expect(machine.states[3]!.transitions).toHaveLength(0);
    const stateId = newState.id;
    machine = removeState(machine, stateId);
    expect(machine.states).toHaveLength(3);
    const onlyOne = { ...machine, states: [machine.states[0]!] };
    expect(removeState(onlyOne, onlyOne.states[0]!.id)).toBe(onlyOne);
  });
});
