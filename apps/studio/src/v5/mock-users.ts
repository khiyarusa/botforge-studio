import {
  cloneSimulatorState,
  createSimulatorState,
  runSimulation,
  type ChatButton,
  type SimulatorState,
} from "../simulator/engine";
import type { ProjectIr } from "../ir/types";

export type MockRole = "admin" | "member" | "banned";

export interface MockPersona {
  id: number;
  name: string;
  username: string;
  role: MockRole;
  locale: "en" | "fa";
}

export const MOCK_PERSONAS: readonly MockPersona[] = [
  { id: 2001, name: "Mina", username: "mina", role: "member", locale: "en" },
  { id: 2002, name: "سارا", username: "sara", role: "member", locale: "fa" },
  { id: 2003, name: "Admin Ali", username: "ali_admin", role: "admin", locale: "fa" },
  { id: 2004, name: "Banned Bob", username: "bob_banned", role: "banned", locale: "en" },
];

export type MockEventKind = "message" | "join" | "leave" | "payment" | "button";

export interface MockEvent {
  personaId: number;
  kind: MockEventKind;
  text?: string;
  button?: ChatButton;
}

export interface MockEventResult {
  personaId: number;
  kind: MockEventKind;
  allowed: boolean;
  replies: string[];
  errors: string[];
}

export interface MockRunResult {
  finalState: SimulatorState;
  events: MockEventResult[];
}

export function getMockPersona(personaId: number): MockPersona | undefined {
  return MOCK_PERSONAS.find((persona) => persona.id === personaId);
}

export function eventInput(kind: MockEventKind, text = ""): string {
  if (kind === "join") return "[join]";
  if (kind === "leave") return "[leave]";
  if (kind === "payment") return "[payment]";
  return text || "/start";
}

export function canPersonaAct(persona: MockPersona, kind: MockEventKind): boolean {
  if (persona.role === "banned") return false;
  if (kind === "button" && persona.role === "member") return true;
  return true;
}

export function runMockScenario(
  ir: ProjectIr,
  events: readonly MockEvent[],
  options: { groupMode?: boolean; previousState?: SimulatorState } = {},
): MockRunResult {
  let state = options.previousState
    ? cloneSimulatorState(options.previousState)
    : createSimulatorState();
  const results: MockEventResult[] = [];
  for (const event of events) {
    const persona = getMockPersona(event.personaId) ?? {
      id: event.personaId,
      name: "Guest",
      username: "guest",
      role: "member" as const,
      locale: "en" as const,
    };
    const allowed = canPersonaAct(persona, event.kind);
    if (!allowed) {
      results.push({
        personaId: persona.id,
        kind: event.kind,
        allowed: false,
        replies: [],
        errors: ["blocked by role permission"],
      });
      continue;
    }
    const text =
      event.kind === "join"
        ? "[join]"
        : event.kind === "leave"
          ? "[leave]"
          : event.kind === "payment"
            ? "[payment]"
            : (event.text ?? "/start");
    const simulation = runSimulation(
      ir,
      { text, ...(event.button ? { button: event.button } : {}) },
      {
        groupMode: options.groupMode ?? true,
        admin: persona.role === "admin",
        fakeUserName: persona.name,
        fakeUserId: persona.id,
        previousState: state,
      },
    );
    state = simulation.finalState;
    results.push({
      personaId: persona.id,
      kind: event.kind,
      allowed: true,
      replies: simulation.newMessages
        .filter((message) => message.sender === "bot")
        .map((message) => message.text),
      errors: [...simulation.errors],
    });
  }
  return { finalState: state, events: results };
}
