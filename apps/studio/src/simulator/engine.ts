import { getBlockDefinition } from "@botforge/blocks";

import type { IrBlock, IrFieldValue, ProjectIr } from "../ir/types";

export interface FakeUser {
  id: number;
  name: string;
  username: string;
  isAdmin: boolean;
}

export interface ChatButton {
  text: string;
  payload: string;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "bot" | "system";
  text: string;
  buttons?: ChatButton[];
  replyTo?: string;
}

export interface SavedDataRow {
  value: string;
  number: number;
}

export interface SimulatorState {
  messages: ChatMessage[];
  variables: Record<string, number>;
  tables: Record<string, string>;
  data: Record<string, SavedDataRow>;
  nextMessageId: number;
}

export interface SimulationOptions {
  groupMode?: boolean;
  admin?: boolean;
  fakeUserName?: string;
  previousState?: SimulatorState;
}

export interface SimulatorInput {
  text: string;
  button?: ChatButton;
}

export interface SimulationStep {
  blockId: string;
  message?: ChatMessage;
  variable?: { name: string; value: number };
  table?: { key: string; value: string };
  tableRemoved?: string;
  data?: { key: string; value: string; number: number };
  dataRemoved?: string;
  dataCleared?: boolean;
}

export interface SimulationResult {
  steps: SimulationStep[];
  userMessage: ChatMessage;
  newMessages: ChatMessage[];
  finalState: SimulatorState;
  matchedEvent: boolean;
}

export function createSimulatorState(): SimulatorState {
  return { messages: [], variables: {}, tables: {}, data: {}, nextMessageId: 1 };
}

export function cloneSimulatorState(state: SimulatorState): SimulatorState {
  return {
    messages: [...state.messages],
    variables: { ...state.variables },
    tables: { ...state.tables },
    data: JSON.parse(JSON.stringify(state.data)) as Record<string, SavedDataRow>,
    nextMessageId: state.nextMessageId,
  };
}

interface SimValue {
  kind: "text" | "number" | "boolean" | "message" | "user" | "list" | "table" | "none";
  value: unknown;
}

interface EvalContext {
  ir: ProjectIr;
  byId: Map<string, IrBlock>;
  state: SimulatorState;
  steps: SimulationStep[];
  user: FakeUser;
  incomingMessage: ChatMessage;
  guard: number;
}

const MAX_STEPS_GUARD = 2000;

function fieldValue(block: IrBlock, name: string): IrFieldValue | undefined {
  return block.fields?.[name];
}

function fieldText(block: IrBlock, name: string): string {
  const value = fieldValue(block, name);
  return typeof value === "string" ? value : value === undefined ? "" : String(value);
}

function fieldNumber(block: IrBlock, name: string): number {
  const value = fieldValue(block, name);
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function asText(value: SimValue | undefined): string {
  if (!value) {
    return "";
  }
  switch (value.kind) {
    case "text":
      return String(value.value);
    case "number":
      return String(value.value);
    case "boolean":
      return value.value ? "true" : "false";
    case "message": {
      const message = value.value as ChatMessage | undefined;
      return message?.text ?? "";
    }
    case "user": {
      const user = value.value as FakeUser | undefined;
      return user?.name ?? "";
    }
    case "list":
      return (value.value as unknown[]).map(String).join(", ");
    case "table": {
      const table = value.value as { key: string; value: string } | undefined;
      return table ? `${table.key} = ${table.value}` : "";
    }
    default:
      return "";
  }
}

function asNumber(value: SimValue | undefined): number {
  if (!value) {
    return 0;
  }
  if (value.kind === "number") {
    return value.value as number;
  }
  if (value.kind === "text") {
    const parsed = Number(String(value.value).trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function asBoolean(value: SimValue | undefined): boolean {
  if (!value) {
    return false;
  }
  if (value.kind === "boolean") {
    return value.value as boolean;
  }
  return Boolean(value.value);
}

function asMessage(value: SimValue | undefined): ChatMessage | undefined {
  return value?.kind === "message" ? (value.value as ChatMessage) : undefined;
}

function asUser(value: SimValue | undefined): FakeUser | undefined {
  return value?.kind === "user" ? (value.value as FakeUser) : undefined;
}

function asList(value: SimValue | undefined): unknown[] {
  return value?.kind === "list" ? (value.value as unknown[]) : [];
}

function asTable(value: SimValue | undefined): { key: string; value: string } | undefined {
  return value?.kind === "table" ? (value.value as { key: string; value: string }) : undefined;
}

function nextMessageId(context: EvalContext): string {
  const id = `msg-${context.state.nextMessageId}`;
  context.state.nextMessageId += 1;
  return id;
}

function evaluateInput(
  block: IrBlock,
  inputName: string,
  context: EvalContext,
): SimValue | undefined {
  const targetId = block.inputs?.[inputName];
  if (!targetId) {
    return undefined;
  }
  return evaluateBlock(targetId, context);
}

function evaluateBlock(blockId: string, context: EvalContext): SimValue | undefined {
  const block = context.byId.get(blockId);
  if (!block) {
    return undefined;
  }
  context.guard += 1;
  if (context.guard > MAX_STEPS_GUARD) {
    return undefined;
  }

  const recordStep = () => {
    context.steps.push({ blockId: block.id });
  };

  switch (block.type) {
    case "received_message": {
      const value: SimValue = { kind: "message", value: context.incomingMessage };
      recordStep();
      return value;
    }
    case "message_text": {
      const message = asMessage(evaluateInput(block, "message", context));
      recordStep();
      return { kind: "text", value: message?.text ?? "" };
    }
    case "text_literal": {
      recordStep();
      return { kind: "text", value: fieldText(block, "value") };
    }
    case "number_literal": {
      recordStep();
      return { kind: "number", value: fieldNumber(block, "value") };
    }
    case "boolean_literal": {
      recordStep();
      return { kind: "boolean", value: fieldText(block, "value") === "true" };
    }
    case "text_join": {
      const first = asText(evaluateInput(block, "a", context));
      const second = asText(evaluateInput(block, "b", context));
      recordStep();
      return { kind: "text", value: `${first}${second}` };
    }
    case "math_add": {
      const first = asNumber(evaluateInput(block, "a", context));
      const second = asNumber(evaluateInput(block, "b", context));
      recordStep();
      return { kind: "number", value: first + second };
    }
    case "logic_compare_number": {
      const first = asNumber(evaluateInput(block, "a", context));
      const second = asNumber(evaluateInput(block, "b", context));
      const operator = fieldText(block, "operator");
      recordStep();
      if (operator === ">") {
        return { kind: "boolean", value: first > second };
      }
      if (operator === "<") {
        return { kind: "boolean", value: first < second };
      }
      return { kind: "boolean", value: first === second };
    }
    case "logic_not": {
      const value = asBoolean(evaluateInput(block, "value", context));
      recordStep();
      return { kind: "boolean", value: !value };
    }
    case "number_get": {
      const name = fieldText(block, "name");
      recordStep();
      return { kind: "number", value: context.state.variables[name] ?? 0 };
    }
    case "list_create": {
      const first = asText(evaluateInput(block, "first", context));
      const second = asText(evaluateInput(block, "second", context));
      recordStep();
      return { kind: "list", value: [first, second] };
    }
    case "list_length": {
      const list = asList(evaluateInput(block, "list", context));
      recordStep();
      return { kind: "number", value: list.length };
    }
    case "user_sender": {
      recordStep();
      return { kind: "user", value: context.user };
    }
    case "user_name": {
      const user = asUser(evaluateInput(block, "user", context));
      recordStep();
      return { kind: "text", value: user?.name ?? "" };
    }
    case "user_is_admin": {
      const user = asUser(evaluateInput(block, "user", context));
      recordStep();
      return { kind: "boolean", value: Boolean(user?.isAdmin) };
    }
    case "table_row": {
      const key = asText(evaluateInput(block, "key", context));
      const value = asText(evaluateInput(block, "value", context));
      recordStep();
      return { kind: "table", value: { key, value } };
    }
    case "text_contains": {
      const text = asText(evaluateInput(block, "text", context)).toLocaleLowerCase();
      const fragment = asText(evaluateInput(block, "fragment", context)).toLocaleLowerCase();
      recordStep();
      return { kind: "boolean", value: fragment.length > 0 && text.includes(fragment) };
    }
    case "user_id": {
      recordStep();
      return { kind: "text", value: String(context.user.id) };
    }
    case "content_stats": {
      const keys = Object.keys(context.state.tables);
      const queued = keys.filter((key) => key.startsWith("queue:")).length;
      const scheduled = keys.filter((key) => key.startsWith("schedule:")).length;
      const subscribers = keys.filter((key) => key.startsWith("subscriber:")).length;
      recordStep();
      return {
        kind: "text",
        value: `queued=${queued}, scheduled=${scheduled}, subscribers=${subscribers}`,
      };
    }
    case "db_get": {
      const key = asText(evaluateInput(block, "key", context));
      recordStep();
      return { kind: "text", value: context.state.data[key]?.value ?? "" };
    }
    case "db_count": {
      recordStep();
      return { kind: "number", value: Object.keys(context.state.data).length };
    }
    case "db_sort": {
      const direction = fieldText(block, "direction") === "asc" ? 1 : -1;
      const keys = Object.keys(context.state.data).sort((first, second) => {
        const left = context.state.data[first]?.number ?? 0;
        const right = context.state.data[second]?.number ?? 0;
        return (left - right) * direction || first.localeCompare(second);
      });
      recordStep();
      return { kind: "list", value: keys };
    }
    case "db_rank": {
      const key = asText(evaluateInput(block, "key", context));
      const row = context.state.data[key];
      if (!row) {
        recordStep();
        return { kind: "number", value: 0 };
      }
      const better = Object.entries(context.state.data).filter(
        ([otherKey, other]) => otherKey !== key && other.number > row.number,
      ).length;
      recordStep();
      return { kind: "number", value: better + 1 };
    }
    default:
      return undefined;
  }
}

function pushBotMessage(
  context: EvalContext,
  block: IrBlock,
  partial: Omit<ChatMessage, "id" | "sender">,
) {
  const message: ChatMessage = {
    id: nextMessageId(context),
    sender: "bot",
    ...partial,
  };
  context.state.messages.push(message);
  context.steps.push({ blockId: block.id, message });
}

function executeStatementBlock(block: IrBlock, context: EvalContext): void {
  switch (block.type) {
    case "send_message": {
      const text = asText(evaluateInput(block, "text", context));
      pushBotMessage(context, block, { text });
      break;
    }
    case "send_buttons": {
      const text = asText(evaluateInput(block, "text", context));
      const buttons: ChatButton[] = [];
      for (const name of ["button1", "button2"]) {
        const label = fieldText(block, name).trim();
        if (label.length > 0) {
          buttons.push({ text: label, payload: label });
        }
      }
      pushBotMessage(context, block, buttons.length > 0 ? { text, buttons } : { text });
      break;
    }
    case "reply_to_message": {
      const message = asMessage(evaluateInput(block, "message", context));
      const text = asText(evaluateInput(block, "text", context));
      pushBotMessage(context, block, {
        text,
        ...(message ? { replyTo: message.id } : {}),
      });
      break;
    }
    case "logic_if": {
      const condition = asBoolean(evaluateInput(block, "condition", context));
      context.steps.push({ blockId: block.id });
      if (condition) {
        executeChain(block.statements?.do, context);
      }
      break;
    }
    case "number_set": {
      const name = fieldText(block, "name");
      const value = asNumber(evaluateInput(block, "value", context));
      context.state.variables[name] = value;
      context.steps.push({ blockId: block.id, variable: { name, value } });
      break;
    }
    case "table_save": {
      const row = asTable(evaluateInput(block, "row", context));
      if (row) {
        context.state.tables[row.key] = row.value;
        context.steps.push({
          blockId: block.id,
          table: { key: row.key, value: row.value },
        });
      } else {
        context.steps.push({ blockId: block.id });
      }
      break;
    }
    case "db_set": {
      const key = asText(evaluateInput(block, "key", context));
      const value = asText(evaluateInput(block, "value", context));
      const number = asNumber(evaluateInput(block, "number", context));
      context.state.data[key] = { value, number };
      context.steps.push({ blockId: block.id, data: { key, value, number } });
      break;
    }
    case "db_update": {
      const key = asText(evaluateInput(block, "key", context));
      if (key in context.state.data) {
        const value = asText(evaluateInput(block, "value", context));
        const number = asNumber(evaluateInput(block, "number", context));
        context.state.data[key] = { value, number };
        context.steps.push({ blockId: block.id, data: { key, value, number } });
      } else {
        context.steps.push({ blockId: block.id });
      }
      break;
    }
    case "db_delete": {
      const key = asText(evaluateInput(block, "key", context));
      delete context.state.data[key];
      context.steps.push({ blockId: block.id, dataRemoved: key });
      break;
    }
    case "db_clear": {
      context.state.data = {};
      context.steps.push({ blockId: block.id, dataCleared: true });
      break;
    }
    case "send_media": {
      const kind = fieldText(block, "kind");
      const url = asText(evaluateInput(block, "url", context));
      const caption = asText(evaluateInput(block, "caption", context));
      pushBotMessage(context, block, {
        text: caption ? `${caption} (${kind}: ${url})` : `[${kind}] ${url}`,
      });
      break;
    }
    case "send_reply_keyboard": {
      const text = asText(evaluateInput(block, "text", context));
      const buttons: ChatButton[] = [];
      for (const name of ["button1", "button2", "button3"]) {
        const label = fieldText(block, name).trim();
        if (label.length > 0) {
          buttons.push({ text: label, payload: label });
        }
      }
      pushBotMessage(context, block, buttons.length > 0 ? { text, buttons } : { text });
      break;
    }
    case "edit_message": {
      const message = asMessage(evaluateInput(block, "message", context));
      const text = asText(evaluateInput(block, "text", context));
      if (message) {
        const existing = context.state.messages.find((item) => item.id === message.id);
        if (existing) {
          existing.text = text;
        }
      }
      context.steps.push({ blockId: block.id });
      break;
    }
    case "delete_message": {
      const message = asMessage(evaluateInput(block, "message", context));
      if (message) {
        context.state.messages = context.state.messages.filter((item) => item.id !== message.id);
      }
      context.steps.push({ blockId: block.id });
      break;
    }
    case "pin_message": {
      const message = asMessage(evaluateInput(block, "message", context));
      pushBotMessage(context, block, {
        text: `Pinned message ${message?.id ?? ""}`.trim(),
      });
      break;
    }
    case "send_channel_post": {
      const channel = asText(evaluateInput(block, "channel", context));
      const text = asText(evaluateInput(block, "text", context));
      pushBotMessage(context, block, { text: `[${channel}] ${text}` });
      break;
    }
    case "subscribe_user": {
      const key = `subscriber:${context.user.id}`;
      context.state.tables[key] = context.user.name;
      context.steps.push({ blockId: block.id, table: { key, value: context.user.name } });
      break;
    }
    case "broadcast_message": {
      const text = asText(evaluateInput(block, "text", context));
      const recipients = Object.keys(context.state.tables)
        .filter((key) => key.startsWith("subscriber:"))
        .sort();
      for (const recipient of recipients) {
        pushBotMessage(context, block, { text });
        void recipient;
      }
      if (recipients.length === 0) {
        context.steps.push({ blockId: block.id });
      }
      break;
    }
    case "queue_post": {
      const channel = asText(evaluateInput(block, "channel", context));
      const text = asText(evaluateInput(block, "text", context));
      let index = 1;
      while (`queue:${index}` in context.state.tables) {
        index += 1;
      }
      const key = `queue:${index}`;
      const value = `${channel}\n${text}`;
      context.state.tables[key] = value;
      context.steps.push({ blockId: block.id, table: { key, value } });
      break;
    }
    case "approve_post": {
      const key = asText(evaluateInput(block, "key", context));
      const value = context.state.tables[key];
      if (value) {
        const [channel = "", ...rest] = value.split("\n");
        const text = rest.join("\n");
        delete context.state.tables[key];
        pushBotMessage(context, block, { text: `[${channel}] ${text}` });
        context.steps.push({ blockId: block.id, tableRemoved: key });
      } else {
        context.steps.push({ blockId: block.id });
      }
      break;
    }
    case "schedule_post": {
      const when = fieldText(block, "when");
      const channel = asText(evaluateInput(block, "channel", context));
      const text = asText(evaluateInput(block, "text", context));
      const key = `schedule:${when}`;
      const value = `${channel}\n${text}`;
      context.state.tables[key] = value;
      context.steps.push({ blockId: block.id, table: { key, value } });
      break;
    }
    case "warn_user": {
      const user = asUser(evaluateInput(block, "user", context));
      const reason = asText(evaluateInput(block, "reason", context));
      pushBotMessage(context, block, {
        text: `Warning for ${user?.name ?? "user"}: ${reason}`,
      });
      break;
    }
    case "mute_user": {
      const user = asUser(evaluateInput(block, "user", context));
      const minutes = asNumber(evaluateInput(block, "minutes", context));
      pushBotMessage(context, block, {
        text: `Muted ${user?.name ?? "user"} for ${minutes} minute(s).`,
      });
      break;
    }
    case "ban_user": {
      const user = asUser(evaluateInput(block, "user", context));
      const reason = asText(evaluateInput(block, "reason", context));
      pushBotMessage(context, block, { text: `Banned ${user?.name ?? "user"}: ${reason}` });
      break;
    }
    case "set_role": {
      const role = fieldText(block, "role");
      const user = asUser(evaluateInput(block, "user", context));
      pushBotMessage(context, block, {
        text: `Role of ${user?.name ?? "user"} set to ${role}.`,
      });
      break;
    }
    default:
      context.steps.push({ blockId: block.id });
  }
}

function executeChain(startId: string | undefined, context: EvalContext): void {
  let currentId = startId;
  const visited = new Set<string>();

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const block = context.byId.get(currentId);
    if (!block) {
      break;
    }
    context.guard += 1;
    if (context.guard > MAX_STEPS_GUARD) {
      break;
    }
    executeStatementBlock(block, context);
    currentId = block.next;
  }
}

function rootBlocks(ir: ProjectIr): IrBlock[] {
  const referenced = new Set<string>();
  for (const block of ir.blocks) {
    for (const target of Object.values(block.inputs ?? {})) {
      referenced.add(target);
    }
    for (const target of Object.values(block.statements ?? {})) {
      referenced.add(target);
    }
    if (block.next) {
      referenced.add(block.next);
    }
  }
  return ir.blocks.filter((block) => !referenced.has(block.id));
}

function normalizeButtonValue(value: string): string {
  return value.trim().toLocaleLowerCase();
}

export function findMatchingEvents(ir: ProjectIr, input: SimulatorInput): IrBlock[] {
  const roots = rootBlocks(ir).filter(
    (block) => getBlockDefinition(block.type)?.category === "events",
  );
  const command = input.text.trim().split(/\s+/)[0] ?? "";

  return roots.filter((block) => {
    if (block.type === "event_command") {
      return !input.button && fieldText(block, "command").trim() === command;
    }
    if (block.type === "event_message") {
      return !input.button;
    }
    if (block.type === "event_button") {
      if (!input.button) {
        return false;
      }
      return (
        normalizeButtonValue(fieldText(block, "payload")) ===
        normalizeButtonValue(input.button.payload)
      );
    }
    if (input.button) {
      return false;
    }
    const text = normalizeButtonValue(input.text);
    switch (block.type) {
      case "event_photo":
        return text === "[photo]";
      case "event_file":
        return text === "[file]";
      case "event_join":
        return text === "[join]";
      case "event_reaction":
        return text === normalizeButtonValue(`[reaction] ${fieldText(block, "emoji")}`);
      case "event_poll":
        return text === "[poll]";
      case "event_schedule":
        return text === `[schedule:${fieldText(block, "every").toLocaleLowerCase()}]`;
      default:
        return false;
    }
  });
}

export function runSimulation(
  ir: ProjectIr,
  input: SimulatorInput,
  options: SimulationOptions = {},
): SimulationResult {
  const state = options.previousState
    ? cloneSimulatorState(options.previousState)
    : createSimulatorState();
  const byId = new Map(ir.blocks.map((block) => [block.id, block]));
  const user: FakeUser = {
    id: 1001,
    name: options.fakeUserName ?? "Mina",
    username: "mina_test",
    isAdmin: Boolean(options.groupMode && options.admin),
  };

  const userMessage: ChatMessage = {
    id: `msg-${state.nextMessageId}`,
    sender: "user",
    text: input.text,
  };
  state.nextMessageId += 1;
  state.messages.push(userMessage);

  const matchingEvents = findMatchingEvents(ir, input);
  const steps: SimulationStep[] = [];
  const newMessages: ChatMessage[] = [];

  if (matchingEvents.length === 0) {
    return {
      steps,
      userMessage,
      newMessages,
      finalState: state,
      matchedEvent: false,
    };
  }

  const context: EvalContext = {
    ir,
    byId,
    state,
    steps,
    user,
    incomingMessage: userMessage,
    guard: 0,
  };

  for (const eventBlock of matchingEvents) {
    context.steps.push({ blockId: eventBlock.id });
    executeChain(eventBlock.next, context);
  }

  const messageIds = new Set(steps.map((step) => step.message?.id).filter(Boolean));
  for (const message of state.messages) {
    if (messageIds.has(message.id)) {
      newMessages.push(message);
    }
  }

  return {
    steps,
    userMessage,
    newMessages,
    finalState: state,
    matchedEvent: true,
  };
}
