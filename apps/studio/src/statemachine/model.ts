import type { IrBlock, ProjectIr } from "../ir/types";

export const STATE_VARIABLE = "__sm_state";

export type TransitionTrigger = "command" | "button" | "message";

export interface StateMachineTransition {
  id: string;
  label: string;
  trigger: TransitionTrigger;
  to: string;
}

export interface StateMachineState {
  id: string;
  name: string;
  reply: string;
  setVariable: string;
  setValue: number;
  transitions: StateMachineTransition[];
}

export interface StateMachineDefinition {
  entryTrigger: string;
  initialStateId: string;
  states: StateMachineState[];
}

const TRIGGERS: readonly TransitionTrigger[] = ["command", "button", "message"];

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createTransition(to: string, label = ""): StateMachineTransition {
  return { id: makeId("transition"), label, trigger: "button", to };
}

export function createStateMachineState(index: number): StateMachineState {
  return {
    id: makeId("state"),
    name: `State ${index + 1}`,
    reply: `Reply ${index + 1}`,
    setVariable: "",
    setValue: 0,
    transitions: [],
  };
}

export function createStateMachine(): StateMachineDefinition {
  const menuId = "state-menu";
  return {
    entryTrigger: "/start",
    initialStateId: menuId,
    states: [
      {
        id: menuId,
        name: "Menu",
        reply: "Welcome! Pick an option.",
        setVariable: "",
        setValue: 0,
        transitions: [],
      },
    ],
  };
}

export function demoStateMachine(): StateMachineDefinition {
  return {
    entryTrigger: "/start",
    initialStateId: "state-menu",
    states: [
      {
        id: "state-menu",
        name: "Menu",
        reply: "Welcome! Pick an option.",
        setVariable: "",
        setValue: 0,
        transitions: [
          { id: "tr-about", trigger: "button", label: "About", to: "state-about" },
          { id: "tr-help", trigger: "button", label: "Help", to: "state-help" },
        ],
      },
      {
        id: "state-about",
        name: "About",
        reply: "This bot is built with blocks in BotForge Studio.",
        setVariable: "",
        setValue: 0,
        transitions: [
          { id: "tr-about-back", trigger: "button", label: "Back", to: "state-menu" },
          { id: "tr-about-about", trigger: "button", label: "About", to: "state-about" },
        ],
      },
      {
        id: "state-help",
        name: "Help",
        reply: "Ask a group admin for help.",
        setVariable: "",
        setValue: 0,
        transitions: [
          { id: "tr-help-back", trigger: "button", label: "Back", to: "state-menu" },
          { id: "tr-help-about", trigger: "button", label: "About", to: "state-about" },
        ],
      },
    ],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeStateMachine(raw: unknown): StateMachineDefinition | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  if (typeof raw.entryTrigger !== "string" || !Array.isArray(raw.states)) {
    return undefined;
  }
  const states: StateMachineState[] = [];
  for (const item of raw.states) {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      typeof item.reply !== "string"
    ) {
      return undefined;
    }
    const transitions: StateMachineTransition[] = [];
    if (Array.isArray(item.transitions)) {
      for (const transition of item.transitions) {
        if (
          !isRecord(transition) ||
          typeof transition.id !== "string" ||
          typeof transition.label !== "string" ||
          typeof transition.to !== "string" ||
          !TRIGGERS.includes(transition.trigger as TransitionTrigger)
        ) {
          return undefined;
        }
        transitions.push({
          id: transition.id,
          label: transition.label,
          trigger: transition.trigger as TransitionTrigger,
          to: transition.to,
        });
      }
    }
    states.push({
      id: item.id,
      name: item.name,
      reply: item.reply,
      setVariable: typeof item.setVariable === "string" ? item.setVariable : "",
      setValue:
        typeof item.setValue === "number" && Number.isFinite(item.setValue) ? item.setValue : 0,
      transitions,
    });
  }
  if (states.length === 0) {
    return undefined;
  }
  const ids = new Set(states.map((state) => state.id));
  const initialStateId =
    typeof raw.initialStateId === "string" && ids.has(raw.initialStateId)
      ? raw.initialStateId
      : states[0]!.id;
  return {
    entryTrigger: raw.entryTrigger.trim().length > 0 ? raw.entryTrigger : "/start",
    initialStateId,
    states,
  };
}

export function stateMachineWithUniqueIds(machine: StateMachineDefinition): StateMachineDefinition {
  return JSON.parse(JSON.stringify(machine)) as StateMachineDefinition;
}

class BlockCollector {
  readonly blocks: IrBlock[] = [];
  private counter = 0;

  add(block: Omit<IrBlock, "id">): IrBlock {
    this.counter += 1;
    const created: IrBlock = { ...block, id: `sm-${this.counter}` } as IrBlock;
    this.blocks.push(created);
    return created;
  }

  literalText(value: string): IrBlock {
    return this.add({ type: "text_literal", fields: { value: value.slice(0, 120) } });
  }

  literalNumber(value: number): IrBlock {
    return this.add({
      type: "number_literal",
      fields: { value: Math.max(-1_000_000, Math.min(1_000_000, value)) },
    });
  }

  stateGet(): IrBlock {
    return this.add({ type: "number_get", fields: { name: STATE_VARIABLE } });
  }

  stateSet(index: number): IrBlock {
    return this.add({
      type: "number_set",
      fields: { name: STATE_VARIABLE },
      inputs: { value: this.literalNumber(index).id },
    });
  }

  stateMatches(index: number): IrBlock {
    return this.add({
      type: "logic_compare_number",
      fields: { operator: "=" },
      inputs: { a: this.stateGet().id, b: this.literalNumber(index).id },
    });
  }

  replyWithButtons(state: StateMachineState, prefix: string): IrBlock | null {
    const reply = state.reply.trim().slice(0, 120);
    if (reply.length === 0) {
      return null;
    }
    const text = this.literalText(reply).id;
    const buttonTransitions = state.transitions.filter(
      (transition) => transition.trigger === "button" && transition.label.trim().length > 0,
    );
    if (buttonTransitions.length === 2) {
      return this.add({
        type: "send_buttons",
        inputs: { text },
        fields: {
          button1: buttonTransitions[0]!.label.trim().slice(0, 40),
          button2: buttonTransitions[1]!.label.trim().slice(0, 40),
        },
      });
    }
    if (buttonTransitions.length >= 3) {
      const labels = buttonTransitions
        .slice(0, 3)
        .map((transition) => transition.label.trim().slice(0, 40));
      return this.add({
        type: "send_reply_keyboard",
        inputs: { text },
        fields: { button1: labels[0]!, button2: labels[1]!, button3: labels[2]! },
      });
    }
    void prefix;
    return this.add({ type: "send_message", inputs: { text } });
  }

  appendEnter(state: StateMachineState, index: number, prefix: string): string {
    const setState = this.stateSet(index);
    let last = setState;
    const variableName = state.setVariable.trim();
    if (variableName.length > 0) {
      const variableBlock = this.add({
        type: "number_set",
        fields: { name: variableName.slice(0, 40) },
        inputs: {
          value: this.literalNumber(Math.round(state.setValue)).id,
        },
      });
      last.next = variableBlock.id;
      last = variableBlock;
    }
    const reply = this.replyWithButtons(state, prefix);
    if (reply) {
      last.next = reply.id;
    }
    return setState.id;
  }
}

function transitionEvent(
  transition: StateMachineTransition,
  triggerLabel: string,
): Omit<IrBlock, "id"> {
  if (transition.trigger === "command") {
    return {
      type: "event_command",
      fields: { command: triggerLabel },
    };
  }
  if (transition.trigger === "button") {
    return {
      type: "event_button",
      fields: { payload: triggerLabel },
    };
  }
  return { type: "event_message" };
}

/**
 * Compiles a visual conversation state machine into the same versioned IR
 * used by block projects, so simulator and all three exports behave the same.
 */
export function compileStateMachineToIr(
  machine: StateMachineDefinition,
  project: { id: string; name: string },
  extras: Pick<ProjectIr, "database" | "miniApp"> = {},
): ProjectIr {
  const collector = new BlockCollector();
  const states = machine.states.length > 0 ? machine.states : demoStateMachine().states;
  const indexById = new Map(states.map((state, index) => [state.id, index + 1]));
  const entryTriggerRaw = machine.entryTrigger.trim() || "/start";
  const entryTrigger = (
    entryTriggerRaw.startsWith("/") ? entryTriggerRaw : `/${entryTriggerRaw}`
  ).slice(0, 64);
  const initialIndex = indexById.get(machine.initialStateId) ?? 1;
  const initial = states[initialIndex - 1]!;

  const entryBody = collector.appendEnter(initial, initialIndex, "entry");
  collector.add({
    type: "event_command",
    fields: { command: entryTrigger },
    next: entryBody,
  });

  for (const [sourceIndex, source] of states.entries()) {
    const sourceNumber = sourceIndex + 1;
    for (const [transitionIndex, transition] of source.transitions.entries()) {
      const targetIndex = indexById.get(transition.to);
      const rawLabel = transition.label.trim();
      if (!targetIndex || rawLabel.length === 0) {
        continue;
      }
      const target = states[targetIndex - 1]!;
      const prefix = `t-${sourceNumber}-${transitionIndex}`;
      const matchCondition = collector.stateMatches(sourceNumber);
      const targetEnter = collector.appendEnter(target, targetIndex, prefix);
      const guard = collector.add({
        type: "logic_if",
        inputs: { condition: matchCondition.id },
        statements: { do: targetEnter },
      });
      const triggerLabel =
        transition.trigger === "command"
          ? (rawLabel.startsWith("/") ? rawLabel : `/${rawLabel}`).slice(0, 64)
          : rawLabel.slice(0, 64);
      const eventBase = transitionEvent(transition, triggerLabel);
      if (transition.trigger === "message") {
        const textEquals = collector.add({
          type: "text_equals",
          inputs: {
            a: collector.add({
              type: "message_text",
              inputs: {
                message: collector.add({ type: "received_message" }).id,
              },
            }).id,
            b: collector.literalText(triggerLabel).id,
          },
        });
        const outerGuard = collector.add({
          type: "logic_if",
          inputs: { condition: textEquals.id },
          statements: { do: guard.id },
        });
        collector.add({ ...eventBase, next: outerGuard.id });
      } else {
        collector.add({ ...eventBase, next: guard.id });
      }
    }
  }

  return {
    irVersion: 1,
    projectId: project.id,
    name: project.name,
    ...(extras.database ? { database: extras.database } : {}),
    ...(extras.miniApp ? { miniApp: extras.miniApp } : {}),
    blocks: collector.blocks,
  };
}

export function addState(machine: StateMachineDefinition): StateMachineDefinition {
  const next = createStateMachineState(machine.states.length);
  return { ...machine, states: [...machine.states, next] };
}

export function removeState(
  machine: StateMachineDefinition,
  stateId: string,
): StateMachineDefinition {
  if (machine.states.length <= 1) {
    return machine;
  }
  const states = machine.states
    .filter((state) => state.id !== stateId)
    .map((state) => ({
      ...state,
      transitions: state.transitions.filter((transition) => transition.to !== stateId),
    }));
  const initialStateId =
    machine.initialStateId === stateId ? states[0]!.id : machine.initialStateId;
  return { ...machine, states, initialStateId };
}

export function addTransition(
  machine: StateMachineDefinition,
  stateId: string,
): StateMachineDefinition {
  const target = machine.states.find((state) => state.id === stateId);
  if (!target) {
    return machine;
  }
  const fallbackTo = machine.states.find((state) => state.id !== stateId)?.id ?? stateId;
  return {
    ...machine,
    states: machine.states.map((state) =>
      state.id === stateId
        ? {
            ...state,
            transitions: [...state.transitions, createTransition(fallbackTo, "Button")],
          }
        : state,
    ),
  };
}

export function removeTransition(
  machine: StateMachineDefinition,
  stateId: string,
  transitionId: string,
): StateMachineDefinition {
  return {
    ...machine,
    states: machine.states.map((state) =>
      state.id === stateId
        ? {
            ...state,
            transitions: state.transitions.filter((transition) => transition.id !== transitionId),
          }
        : state,
    ),
  };
}

export function updateState(
  machine: StateMachineDefinition,
  stateId: string,
  updater: (state: StateMachineState) => StateMachineState,
): StateMachineDefinition {
  return {
    ...machine,
    states: machine.states.map((state) => (state.id === stateId ? updater(state) : state)),
  };
}

export function updateTransition(
  machine: StateMachineDefinition,
  stateId: string,
  transitionId: string,
  updater: (transition: StateMachineTransition) => StateMachineTransition,
): StateMachineDefinition {
  return updateState(machine, stateId, (state) => ({
    ...state,
    transitions: state.transitions.map((transition) =>
      transition.id === transitionId ? updater(transition) : transition,
    ),
  }));
}
