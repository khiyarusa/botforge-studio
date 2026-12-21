import type { ProjectIr } from "../ir/types";
import { createSimulatorState, runSimulation, type SimulatorState } from "./engine";

export interface ScenarioStep {
  id: string;
  input: string;
  expect: string;
  expectError?: string;
  button?: string;
}

export interface ProjectScenario {
  id: string;
  name: string;
  steps: ScenarioStep[];
}

export interface ScenarioStepResult {
  stepId: string;
  input: string;
  expected: string;
  expectedError?: string;
  actual: string[];
  errors: string[];
  passed: boolean;
}

export interface ScenarioResult {
  scenarioId: string;
  passed: boolean;
  steps: ScenarioStepResult[];
}

export interface ScenarioOptions {
  groupMode?: boolean;
  admin?: boolean;
  fakeUserName?: string;
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createScenarioStep(): ScenarioStep {
  return { id: makeId("step"), input: "", expect: "" };
}

export function createScenario(name: string): ProjectScenario {
  return {
    id: makeId("scenario"),
    name,
    steps: [createScenarioStep()],
  };
}

function normalizeText(value: string): string {
  return value.toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

export function runScenario(
  ir: ProjectIr,
  scenario: ProjectScenario,
  options: ScenarioOptions = {},
): ScenarioResult {
  let state: SimulatorState = createSimulatorState();
  const steps: ScenarioStepResult[] = [];

  for (const step of scenario.steps) {
    const input = step.input.trim();
    const expected = step.expect.trim();
    const expectedError = (step.expectError ?? "").trim();
    const buttonPayload = (step.button ?? "").trim();

    if (input.length === 0 || (expected.length === 0 && expectedError.length === 0)) {
      steps.push({
        stepId: step.id,
        input,
        expected,
        ...(expectedError.length > 0 ? { expectedError } : {}),
        actual: [],
        errors: [],
        passed: false,
      });
      continue;
    }

    const result = runSimulation(
      ir,
      {
        text: input,
        ...(buttonPayload.length > 0
          ? { button: { text: buttonPayload, payload: buttonPayload } }
          : {}),
      },
      {
        groupMode: options.groupMode,
        admin: options.admin,
        fakeUserName: options.fakeUserName,
        previousState: state,
      },
    );
    state = result.finalState;
    const actual = result.newMessages
      .filter((message) => message.sender === "bot")
      .map((message) => message.text);
    const normalizedExpected = normalizeText(expected);
    const normalizedExpectedError = normalizeText(expectedError);
    const messagePassed =
      normalizedExpected.length === 0 ||
      actual.some((text) => normalizeText(text).includes(normalizedExpected));
    const allErrors = [
      ...result.errors,
      ...(state.lastError.length > 0 && result.errors.length === 0 ? [state.lastError] : []),
    ];
    const errorPassed =
      normalizedExpectedError.length === 0 ||
      allErrors.some((text) => normalizeText(text).includes(normalizedExpectedError));
    const passed = messagePassed && errorPassed;

    steps.push({
      stepId: step.id,
      input,
      expected,
      ...(expectedError.length > 0 ? { expectedError } : {}),
      actual,
      errors: allErrors,
      passed,
    });
  }

  return {
    scenarioId: scenario.id,
    passed: steps.length > 0 && steps.every((step) => step.passed),
    steps,
  };
}
