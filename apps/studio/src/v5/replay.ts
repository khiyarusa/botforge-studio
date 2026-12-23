import {
  createSimulatorState,
  runSimulation,
  type ChatButton,
  type SimulatorInput,
  type SimulatorState,
} from "../simulator/engine";
import type { ProjectIr } from "../ir/types";
import type { ProjectScenario, ScenarioStep } from "../simulator/scenario";

export interface RecordedUpdate {
  input: string;
  button?: ChatButton;
  miniAppData?: string;
  expectText?: string;
}

export interface RecordedSession {
  format: "botforge.session.v1";
  id: string;
  updates: RecordedUpdate[];
}

export const SESSION_STORAGE_KEY = "botforge.v5.recorded-session.v1";

export function createSession(updates: readonly RecordedUpdate[] = []): RecordedSession {
  return {
    format: "botforge.session.v1",
    id: "session-1",
    updates: updates.map((update) => ({ ...update })),
  };
}

export function recordUpdate(session: RecordedSession, update: RecordedUpdate): RecordedSession {
  return { ...session, updates: [...session.updates, { ...update }] };
}

export function saveSession(session: RecordedSession): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}

export function loadSession(): RecordedSession | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (record.format !== "botforge.session.v1" || !Array.isArray(record.updates)) return null;
    const updates = record.updates
      .filter(
        (item): item is RecordedUpdate =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as RecordedUpdate).input === "string",
      )
      .map((item) => ({ ...item }));
    return {
      format: "botforge.session.v1",
      id: typeof record.id === "string" ? record.id : "session-1",
      updates,
    };
  } catch {
    return null;
  }
}

export function replaySession(
  ir: ProjectIr,
  session: RecordedSession,
  options: {
    groupMode?: boolean;
    admin?: boolean;
    fakeUserId?: number;
    initialState?: SimulatorState;
  } = {},
): { finalState: SimulatorState; signature: string; replies: string[][] } {
  let state = options.initialState
    ? (JSON.parse(JSON.stringify(options.initialState)) as SimulatorState)
    : createSimulatorState();
  const replies: string[][] = [];
  for (const update of session.updates) {
    const input: SimulatorInput = {
      text: update.input,
      ...(update.button ? { button: update.button } : {}),
      ...(update.miniAppData !== undefined ? { miniAppData: update.miniAppData } : {}),
    };
    const result = runSimulation(ir, input, {
      groupMode: options.groupMode,
      admin: options.admin,
      fakeUserId: options.fakeUserId,
      previousState: state,
    });
    state = result.finalState;
    replies.push(
      result.newMessages
        .filter((message) => message.sender === "bot")
        .map((message) => message.text),
    );
  }
  return { finalState: state, signature: sessionSignature(state, replies), replies };
}

function stableSort(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableSort);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, child]) => [key, stableSort(child)]),
    );
  }
  return value;
}

export function sessionSignature(state: SimulatorState, replies: string[][]): string {
  return JSON.stringify(
    stableSort({
      state: {
        variables: state.variables,
        tables: state.tables,
        data: state.data,
        game: state.game,
      },
      replies,
    }),
  );
}

export function sessionToScenario(
  session: RecordedSession,
  results: readonly { input: string; replies: string[] }[],
): ProjectScenario {
  const steps: ScenarioStep[] = session.updates.map((update, index) => {
    const reply = results[index]?.replies[0] ?? "anything";
    return {
      id: `recorded-${index + 1}`,
      input: update.input,
      expect: reply,
      ...(update.button ? { button: update.button.text } : {}),
    };
  });
  return { id: "recorded-regression", name: "Recorded bug replay", steps };
}

export function bugReportToScenario(
  report: { input: string; expected?: string; actual?: string },
  id = "bug-regression",
): ProjectScenario {
  return {
    id,
    name: "Bug report regression",
    steps: [
      {
        id: "repro-1",
        input: report.input.trim() || "/start",
        expect: report.expected?.trim() || report.actual?.trim() || "reply",
      },
    ],
  };
}

export function scenarioToTestCode(scenario: ProjectScenario): string {
  const body = scenario.steps
    .map(
      (step) =>
        `  { id: ${JSON.stringify(step.id)}, input: ${JSON.stringify(step.input)}, expect: ${JSON.stringify(step.expect)}${step.button ? `, button: ${JSON.stringify(step.button)}` : ""} },`,
    )
    .join("\n");
  return `export const scenario = {\n  id: ${JSON.stringify(scenario.id)},\n  name: ${JSON.stringify(scenario.name)},\n  steps: [\n${body}\n  ],\n};\n`;
}
