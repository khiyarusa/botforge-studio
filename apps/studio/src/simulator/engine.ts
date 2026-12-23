import { getBlockDefinition } from "@botforge/blocks";

import type { IrBlock, IrFieldValue, ProjectIr } from "../ir/types";
import { isValidMiniAppUrl, parseMiniAppScore } from "../miniapp/model";
import { maskText, regexMatches, sanitizeText } from "../learning/validation-blocks";
import {
  analyticsDau,
  analyticsErrorRate,
  analyticsEventCount,
  recordAnalyticsEvent,
  recordAnalyticsFunnel,
} from "../analytics/model";

export interface FakeUser {
  id: number;
  name: string;
  username: string;
  isAdmin: boolean;
}

export interface ChatButton {
  text: string;
  payload: string;
  webApp?: boolean;
  webAppUrl?: string;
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

export interface GameWallet {
  coins: number;
  xp: number;
  lives: number;
}

export interface GameOrder {
  id: number;
  userId: string;
  item: string;
  price: number;
  status: string;
}

export interface GameState {
  wallets: Record<string, GameWallet>;
  inventory: Record<string, Record<string, number>>;
  claims: string[];
  orders: GameOrder[];
  nextOrderId: number;
  lastPurchaseOk: boolean;
}

export interface SpriteState {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SceneState {
  background: string;
  sprites: Record<string, SpriteState>;
  score: number;
}

export interface ServiceState {
  ok: boolean;
  status: number;
  response: string;
  error: string;
  rssLatest: string;
  requests: number;
}

export interface SimulatorState {
  messages: ChatMessage[];
  variables: Record<string, number>;
  tables: Record<string, string>;
  data: Record<string, SavedDataRow>;
  game: GameState;
  scene: SceneState;
  service: ServiceState;
  nextMessageId: number;
  virtualNow: number;
  lastError: string;
  updatesCount: number;
  errorsCount: number;
}

export function createGameState(): GameState {
  return {
    wallets: {},
    inventory: {},
    claims: [],
    orders: [],
    nextOrderId: 1,
    lastPurchaseOk: false,
  };
}

export function createSceneState(): SceneState {
  return {
    background: "#fff8f2",
    sprites: {},
    score: 0,
  };
}

export function createServiceState(): ServiceState {
  return {
    ok: false,
    status: 0,
    response: "",
    error: "",
    rssLatest: "",
    requests: 0,
  };
}

export interface SimulationOptions {
  groupMode?: boolean;
  admin?: boolean;
  fakeUserName?: string;
  fakeUserId?: number;
  previousState?: SimulatorState;
  virtualTime?: number;
}

export interface SimulatorInput {
  text: string;
  button?: ChatButton;
  miniAppData?: string;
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
  game?: GameState;
  scene?: SceneState;
  service?: ServiceState;
  virtualTime?: number;
  error?: string;
}

export interface SimulationResult {
  steps: SimulationStep[];
  userMessage: ChatMessage;
  newMessages: ChatMessage[];
  finalState: SimulatorState;
  matchedEvent: boolean;
  errors: string[];
}

export function createSimulatorState(): SimulatorState {
  return {
    messages: [],
    variables: {},
    tables: {},
    data: {},
    game: createGameState(),
    scene: createSceneState(),
    service: createServiceState(),
    nextMessageId: 1,
    virtualNow: 0,
    lastError: "",
    updatesCount: 0,
    errorsCount: 0,
  };
}

export function cloneSimulatorState(state: SimulatorState): SimulatorState {
  return {
    messages: [...state.messages],
    variables: { ...state.variables },
    tables: { ...state.tables },
    data: JSON.parse(JSON.stringify(state.data)) as Record<string, SavedDataRow>,
    game: JSON.parse(JSON.stringify(state.game)) as GameState,
    scene: JSON.parse(JSON.stringify(state.scene)) as SceneState,
    service: { ...state.service },
    nextMessageId: state.nextMessageId,
    virtualNow: state.virtualNow,
    lastError: state.lastError,
    updatesCount: state.updatesCount,
    errorsCount: state.errorsCount,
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
  miniAppScore: number;
  guard: number;
}

const MAX_STEPS_GUARD = 2000;

class SimulatedRuntimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SimulatedRuntimeError";
  }
}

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

function currentUserId(context: EvalContext): string {
  return String(context.user.id);
}

function walletFor(game: GameState, userId: string): GameWallet {
  const existing = game.wallets[userId];
  if (existing) {
    return existing;
  }
  const wallet: GameWallet = { coins: 0, xp: 0, lives: 3 };
  game.wallets[userId] = wallet;
  return wallet;
}

function formatGameNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return String(Number(value.toFixed(4)));
}

function recordService(context: EvalContext, block: IrBlock, service: ServiceState) {
  context.steps.push({ blockId: block.id, service: { ...service } });
}

function simulateApiCall(
  context: EvalContext,
  block: IrBlock,
  method: string,
  url: string,
  body: string,
  authEnv = "none",
): ServiceState {
  const service = context.state.service;
  service.requests += 1;
  const lowerUrl = url.toLowerCase();
  const missingKey =
    authEnv.trim() !== "" && authEnv.trim() !== "none" && authEnv.trim().startsWith("MISSING_");
  if (missingKey) {
    service.ok = false;
    service.status = 0;
    service.response = "";
    service.error = `Missing API key. Set ${authEnv.trim()} in .env.`;
    recordService(context, block, service);
    return service;
  }
  if (
    lowerUrl.includes("offline") ||
    lowerUrl.includes("fail") ||
    body.toLowerCase().includes("[offline]")
  ) {
    service.ok = false;
    service.status = 0;
    service.response = "";
    service.error = "Could not reach the service. Check your internet connection and the URL.";
    recordService(context, block, service);
    return service;
  }
  service.ok = true;
  service.status = 200;
  service.error = "";
  service.response = JSON.stringify({ ok: true, method, url });
  recordService(context, block, service);
  return service;
}

function cloneGame(game: GameState): GameState {
  return JSON.parse(JSON.stringify(game)) as GameState;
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
    case "memory_recall": {
      const key = (fieldText(block, "key") || "note").trim().toLowerCase();
      const fallback = fieldText(block, "fallback") || "friend";
      recordStep();
      return {
        kind: "text",
        value: context.state.tables[`memory:${context.user.id}:${key}`] ?? fallback,
      };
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
    case "regex_matches": {
      const text = asText(evaluateInput(block, "text", context));
      const pattern = asText(evaluateInput(block, "pattern", context));
      recordStep();
      return { kind: "boolean", value: regexMatches(text, pattern) };
    }
    case "text_sanitize": {
      const text = asText(evaluateInput(block, "text", context));
      recordStep();
      return { kind: "text", value: sanitizeText(text, fieldText(block, "mode")) };
    }
    case "text_mask": {
      const text = asText(evaluateInput(block, "text", context));
      recordStep();
      return { kind: "text", value: maskText(text, fieldText(block, "mode")) };
    }
    case "text_equals": {
      const first = asText(evaluateInput(block, "a", context));
      const second = asText(evaluateInput(block, "b", context));
      recordStep();
      return { kind: "boolean", value: first === second };
    }
    case "number_to_text": {
      const value = asNumber(evaluateInput(block, "number", context));
      recordStep();
      return { kind: "text", value: formatGameNumber(value) };
    }
    case "game_coins": {
      const wallet = walletFor(context.state.game, currentUserId(context));
      recordStep();
      return { kind: "number", value: wallet.coins };
    }
    case "game_xp": {
      const wallet = walletFor(context.state.game, currentUserId(context));
      recordStep();
      return { kind: "number", value: wallet.xp };
    }
    case "game_level": {
      const wallet = walletFor(context.state.game, currentUserId(context));
      recordStep();
      return { kind: "number", value: 1 + Math.floor(wallet.xp / 100) };
    }
    case "game_lives": {
      const wallet = walletFor(context.state.game, currentUserId(context));
      recordStep();
      return { kind: "number", value: wallet.lives };
    }
    case "shop_purchase_ok": {
      recordStep();
      return { kind: "boolean", value: context.state.game.lastPurchaseOk };
    }
    case "shop_inventory_count": {
      const item = asText(evaluateInput(block, "item", context));
      recordStep();
      return {
        kind: "number",
        value: context.state.game.inventory[currentUserId(context)]?.[item] ?? 0,
      };
    }
    case "shop_sales_report": {
      const orders = context.state.game.orders;
      const revenue = orders.reduce((sum, order) => sum + order.price, 0);
      const paid = orders.filter((order) => order.status === "paid").length;
      recordStep();
      return {
        kind: "text",
        value: `orders=${orders.length}, revenue=${formatGameNumber(revenue)}, paid=${paid}`,
      };
    }
    case "shop_receipt": {
      const latest = [...context.state.game.orders]
        .reverse()
        .find((order) => order.userId === currentUserId(context));
      recordStep();
      return {
        kind: "text",
        value: latest
          ? `Order #${latest.id}: ${latest.item} x1 = ${formatGameNumber(latest.price)} coins`
          : "",
      };
    }
    case "shop_payment_status": {
      const latest = [...context.state.game.orders]
        .reverse()
        .find((order) => order.userId === currentUserId(context));
      recordStep();
      return { kind: "text", value: latest?.status ?? "none" };
    }
    case "api_response": {
      recordStep();
      return { kind: "text", value: context.state.service.response };
    }
    case "api_ok": {
      recordStep();
      return { kind: "boolean", value: context.state.service.ok };
    }
    case "api_status": {
      recordStep();
      return { kind: "number", value: context.state.service.status };
    }
    case "api_error": {
      recordStep();
      return { kind: "text", value: context.state.service.error };
    }
    case "rss_latest": {
      recordStep();
      return { kind: "text", value: context.state.service.rssLatest };
    }
    case "json_get": {
      const raw = asText(evaluateInput(block, "json", context));
      const path = asText(evaluateInput(block, "path", context));
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        recordStep();
        return { kind: "text", value: "" };
      }
      let current: unknown = parsed;
      for (const part of path.split(".").filter((item) => item.length > 0)) {
        if (Array.isArray(current)) {
          const index = Number(part);
          current = Number.isInteger(index) ? current[index] : undefined;
        } else if (current !== null && typeof current === "object") {
          current = (current as Record<string, unknown>)[part];
        } else {
          current = undefined;
        }
        if (current === undefined || current === null) {
          break;
        }
      }
      recordStep();
      return {
        kind: "text",
        value:
          current === undefined || current === null
            ? ""
            : typeof current === "string"
              ? current
              : JSON.stringify(current),
      };
    }
    case "json_make": {
      const key = asText(evaluateInput(block, "key", context));
      const value = asText(evaluateInput(block, "value", context));
      recordStep();
      return { kind: "text", value: JSON.stringify({ [key]: value }) };
    }
    case "sprite_touching": {
      const first = context.state.scene.sprites[fieldText(block, "first")];
      const second = context.state.scene.sprites[fieldText(block, "second")];
      recordStep();
      const touching = Boolean(
        first &&
        second &&
        first.x < second.x + second.width &&
        first.x + first.width > second.x &&
        first.y < second.y + second.height &&
        first.y + first.height > second.y,
      );
      return { kind: "boolean", value: touching };
    }
    case "sprite_position": {
      const sprite = context.state.scene.sprites[fieldText(block, "name")];
      const axis = fieldText(block, "axis") === "y" ? "y" : "x";
      recordStep();
      return { kind: "number", value: sprite?.[axis] ?? 0 };
    }
    case "scene_score": {
      recordStep();
      return { kind: "number", value: context.state.scene.score };
    }
    case "mini_app_score": {
      recordStep();
      return { kind: "number", value: context.miniAppScore };
    }
    case "analytics_count": {
      const eventName = asText(evaluateInput(block, "event", context));
      recordStep();
      return { kind: "number", value: analyticsEventCount(context.state.tables, eventName) };
    }
    case "analytics_dau": {
      recordStep();
      return {
        kind: "number",
        value: analyticsDau(context.state.tables, context.state.virtualNow),
      };
    }
    case "analytics_error_rate": {
      recordStep();
      return {
        kind: "number",
        value: analyticsErrorRate(context.state.updatesCount, context.state.errorsCount),
      };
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
    case "send_mini_app": {
      const text = asText(evaluateInput(block, "text", context));
      const url = asText(evaluateInput(block, "url", context)).trim();
      const label = fieldText(block, "button").trim() || "Open mini app";
      if (isValidMiniAppUrl(url)) {
        pushBotMessage(context, block, {
          text,
          buttons: [{ text: label, payload: url, webApp: true, webAppUrl: url }],
        });
      } else {
        context.steps.push({ blockId: block.id });
      }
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
    case "try_catch": {
      context.steps.push({ blockId: block.id });
      context.state.lastError = "";
      try {
        executeChain(block.statements?.try, context);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        context.state.lastError = message;
        context.steps.push({ blockId: block.id, error: message });
        executeChain(block.statements?.catch, context);
      }
      break;
    }
    case "retry_backoff": {
      context.steps.push({ blockId: block.id });
      const attempts = Math.min(5, Math.max(1, Math.trunc(fieldNumber(block, "attempts"))));
      const baseMs = Math.min(5000, Math.max(0, fieldNumber(block, "base_ms")));
      let lastMessage = "";
      let succeeded = false;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        context.state.lastError = "";
        try {
          executeChain(block.statements?.do, context);
          succeeded = true;
          break;
        } catch (error) {
          lastMessage = error instanceof Error ? error.message : String(error);
          if (attempt < attempts - 1 && baseMs > 0) {
            context.state.virtualNow += baseMs * 2 ** attempt;
            context.steps.push({ blockId: block.id, virtualTime: context.state.virtualNow });
          }
        }
      }
      if (!succeeded) {
        context.state.lastError = lastMessage;
        throw new SimulatedRuntimeError(lastMessage || "retry failed");
      }
      break;
    }
    case "fallback_reply": {
      context.steps.push({ blockId: block.id });
      if (context.state.lastError.length > 0) {
        const text = asText(evaluateInput(block, "text", context));
        pushBotMessage(context, block, { text });
        context.state.lastError = "";
      }
      break;
    }
    case "dead_letter": {
      const payload = asText(evaluateInput(block, "payload", context));
      const reason = asText(evaluateInput(block, "reason", context));
      const count = Object.keys(context.state.tables).filter((key) =>
        key.startsWith("dead_letter:"),
      ).length;
      const key = `dead_letter:${count + 1}`;
      const value = `${payload}|${reason}`;
      context.state.tables[key] = value;
      context.steps.push({ blockId: block.id, table: { key, value } });
      break;
    }
    case "delay_ms": {
      const ms = Math.min(60000, Math.max(0, fieldNumber(block, "ms")));
      context.state.virtualNow += ms;
      context.steps.push({ blockId: block.id, virtualTime: context.state.virtualNow });
      break;
    }
    case "schedule_reminder": {
      const text = asText(evaluateInput(block, "text", context));
      const when = fieldText(block, "when");
      const delay = when === "minute" ? 60_000 : when === "day" ? 86_400_000 : 3_600_000;
      const due = context.state.virtualNow + delay;
      const count = Object.keys(context.state.tables).filter((key) =>
        key.startsWith("reminder:"),
      ).length;
      const key = `reminder:${count + 1}`;
      const value = `${due}|${text}`;
      context.state.tables[key] = value;
      context.steps.push({ blockId: block.id, table: { key, value }, virtualTime: due });
      break;
    }
    case "webapp_data_save": {
      const key = asText(evaluateInput(block, "key", context));
      const value = asText(evaluateInput(block, "value", context));
      context.state.tables[key] = value;
      context.steps.push({ blockId: block.id, table: { key, value } });
      break;
    }
    case "schedule_job": {
      const payload = asText(evaluateInput(block, "payload", context));
      const delayMs = Math.min(3600000, Math.max(0, fieldNumber(block, "delay_ms")));
      const due = context.state.virtualNow + delayMs;
      const count = Object.keys(context.state.tables).filter((key) =>
        key.startsWith("job:"),
      ).length;
      const key = `job:${count + 1}`;
      const value = `${due}|${payload}`;
      context.state.tables[key] = value;
      context.steps.push({ blockId: block.id, table: { key, value }, virtualTime: due });
      break;
    }
    case "rate_limit": {
      context.steps.push({ blockId: block.id });
      const key = `rate:${fieldText(block, "key") || "default"}`;
      const limit = Math.max(1, Math.trunc(fieldNumber(block, "limit")));
      const windowMs = Math.max(0, fieldNumber(block, "window_ms"));
      const now = context.state.virtualNow;
      const parts = (context.state.tables[key] ?? "").split(":");
      let count = Number(parts[0] ?? "0");
      let since = Number(parts[1] ?? "0");
      if (!Number.isFinite(count) || !Number.isFinite(since) || now - since >= windowMs) {
        count = 0;
        since = now;
      }
      if (count < limit) {
        count += 1;
        const value = `${count}:${since}`;
        context.state.tables[key] = value;
        context.steps.push({ blockId: block.id, table: { key, value } });
        executeChain(block.statements?.do, context);
      }
      break;
    }
    case "debounce": {
      context.steps.push({ blockId: block.id });
      const key = `debounce:${fieldText(block, "key") || "default"}`;
      const windowMs = Math.max(0, fieldNumber(block, "window_ms"));
      const now = context.state.virtualNow;
      const last = Number(context.state.tables[key] ?? "");
      if (!Number.isFinite(last) || now - last >= windowMs) {
        const value = String(now);
        context.state.tables[key] = value;
        context.steps.push({ blockId: block.id, table: { key, value } });
        executeChain(block.statements?.do, context);
      }
      break;
    }
    case "per_user_lock": {
      context.steps.push({ blockId: block.id });
      const key = `lock:${fieldText(block, "name") || "default"}:${context.user.id}`;
      if (context.state.tables[key]) {
        break;
      }
      context.state.tables[key] = "1";
      context.steps.push({ blockId: block.id, table: { key, value: "1" } });
      try {
        executeChain(block.statements?.do, context);
      } finally {
        delete context.state.tables[key];
        context.steps.push({ blockId: block.id, tableRemoved: key });
      }
      break;
    }
    case "assert_condition": {
      const condition = asBoolean(evaluateInput(block, "condition", context));
      context.steps.push({ blockId: block.id });
      if (!condition) {
        const label = fieldText(block, "label") || "assertion";
        const message = `${label} failed`;
        context.state.lastError = message;
        context.steps.push({ blockId: block.id, error: message });
        throw new SimulatedRuntimeError(message);
      }
      break;
    }
    case "analytics_track": {
      const eventName = asText(evaluateInput(block, "event", context));
      const updated = recordAnalyticsEvent(
        context.state.tables,
        eventName,
        String(context.user.id),
        context.state.virtualNow,
      );
      context.steps.push({
        blockId: block.id,
        table: { key: updated.eventKey, value: updated.eventValue },
      });
      context.steps.push({ blockId: block.id, table: { key: updated.dauKey, value: "1" } });
      break;
    }
    case "analytics_funnel": {
      const stepName = asText(evaluateInput(block, "step", context));
      const order = fieldNumber(block, "order");
      const updated = recordAnalyticsFunnel(
        context.state.tables,
        stepName,
        order,
        String(context.user.id),
        context.state.virtualNow,
      );
      context.steps.push({ blockId: block.id, table: updated });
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
    case "game_set_lives": {
      const lives = asNumber(evaluateInput(block, "lives", context));
      walletFor(context.state.game, currentUserId(context)).lives = lives;
      context.steps.push({ blockId: block.id, game: cloneGame(context.state.game) });
      break;
    }
    case "game_add_xp": {
      const amount = asNumber(evaluateInput(block, "amount", context));
      walletFor(context.state.game, currentUserId(context)).xp += amount;
      context.steps.push({ blockId: block.id, game: cloneGame(context.state.game) });
      break;
    }
    case "game_reward_once": {
      const claim = fieldText(block, "claim");
      const amount = asNumber(evaluateInput(block, "amount", context));
      const userId = currentUserId(context);
      const claimKey = `${userId}:${claim}`;
      if (!context.state.game.claims.includes(claimKey)) {
        context.state.game.claims.push(claimKey);
        walletFor(context.state.game, userId).coins += amount;
      }
      context.steps.push({ blockId: block.id, game: cloneGame(context.state.game) });
      break;
    }
    case "game_daily_reward": {
      const amount = asNumber(evaluateInput(block, "amount", context));
      const userId = currentUserId(context);
      const today = new Date().toISOString().slice(0, 10);
      const claimKey = `${userId}:daily:${today}`;
      if (!context.state.game.claims.includes(claimKey)) {
        context.state.game.claims.push(claimKey);
        walletFor(context.state.game, userId).coins += amount;
      }
      context.steps.push({ blockId: block.id, game: cloneGame(context.state.game) });
      break;
    }
    case "shop_buy": {
      const item = fieldText(block, "item");
      const price = asNumber(evaluateInput(block, "price", context));
      const userId = currentUserId(context);
      const wallet = walletFor(context.state.game, userId);
      if (price >= 0 && wallet.coins >= price) {
        wallet.coins -= price;
        const bag = context.state.game.inventory[userId] ?? {};
        bag[item] = (bag[item] ?? 0) + 1;
        context.state.game.inventory[userId] = bag;
        const id = context.state.game.nextOrderId;
        context.state.game.nextOrderId += 1;
        context.state.game.orders.push({ id, userId, item, price, status: "paid" });
        context.state.game.lastPurchaseOk = true;
      } else {
        context.state.game.lastPurchaseOk = false;
      }
      context.steps.push({ blockId: block.id, game: cloneGame(context.state.game) });
      break;
    }
    case "shop_inventory_add": {
      const item = asText(evaluateInput(block, "item", context));
      const quantity = asNumber(evaluateInput(block, "quantity", context));
      const userId = currentUserId(context);
      const bag = context.state.game.inventory[userId] ?? {};
      bag[item] = (bag[item] ?? 0) + Math.max(0, quantity);
      context.state.game.inventory[userId] = bag;
      context.steps.push({ blockId: block.id, game: cloneGame(context.state.game) });
      break;
    }
    case "shop_inventory_remove": {
      const item = asText(evaluateInput(block, "item", context));
      const quantity = asNumber(evaluateInput(block, "quantity", context));
      const userId = currentUserId(context);
      const bag = context.state.game.inventory[userId] ?? {};
      if (quantity > 0 && (bag[item] ?? 0) >= quantity) {
        bag[item] = (bag[item] ?? 0) - quantity;
        context.state.game.inventory[userId] = bag;
      }
      context.steps.push({ blockId: block.id, game: cloneGame(context.state.game) });
      break;
    }
    case "shop_set_payment_status": {
      const status = fieldText(block, "status") || "pending";
      const latest = [...context.state.game.orders]
        .reverse()
        .find((order) => order.userId === currentUserId(context));
      if (latest) {
        latest.status = status;
      }
      context.steps.push({ blockId: block.id, game: cloneGame(context.state.game) });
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
    case "http_get": {
      const url = asText(evaluateInput(block, "url", context));
      simulateApiCall(context, block, "GET", url, "");
      break;
    }
    case "http_post": {
      const url = asText(evaluateInput(block, "url", context));
      const body = asText(evaluateInput(block, "body", context));
      simulateApiCall(context, block, "POST", url, body);
      break;
    }
    case "http_request_advanced": {
      const method = fieldText(block, "method") || "GET";
      const url = asText(evaluateInput(block, "url", context));
      const body = asText(evaluateInput(block, "body", context));
      const authEnv = fieldText(block, "auth_env") || "none";
      simulateApiCall(context, block, method, url, body, authEnv);
      break;
    }
    case "rss_fetch": {
      const url = asText(evaluateInput(block, "url", context));
      const service = simulateApiCall(context, block, "GET", url, "");
      context.state.service.rssLatest = service.ok ? `Latest from ${url}` : "";
      break;
    }
    case "send_email": {
      const to = asText(evaluateInput(block, "to", context));
      const subject = asText(evaluateInput(block, "subject", context));
      const body = asText(evaluateInput(block, "body", context));
      const service = context.state.service;
      service.requests += 1;
      if (`${to} ${subject} ${body}`.toLowerCase().includes("[offline]")) {
        service.ok = false;
        service.status = 0;
        service.response = "";
        service.error = "Could not reach the email service. Please try again shortly.";
      } else {
        service.ok = true;
        service.status = 200;
        service.response = `Email sent to ${to}`;
        service.error = "";
      }
      recordService(context, block, service);
      break;
    }
    case "ai_chat": {
      const prompt = asText(evaluateInput(block, "prompt", context));
      const service = context.state.service;
      service.requests += 1;
      if (prompt.toLowerCase().includes("[offline]")) {
        service.ok = false;
        service.status = 0;
        service.response = "";
        service.error = "Could not reach the AI service. Please try again shortly.";
      } else {
        service.ok = true;
        service.status = 200;
        service.response = `AI reply: ${prompt}`;
        service.error = "";
      }
      recordService(context, block, service);
      break;
    }
    case "ai_summarize": {
      const text = asText(evaluateInput(block, "text", context));
      const maxWords = Math.max(1, Math.round(fieldNumber(block, "max_words") || 60));
      const service = context.state.service;
      service.requests += 1;
      if (text.toLowerCase().includes("[offline]")) {
        service.ok = false;
        service.status = 0;
        service.response = text;
        service.error = "Could not reach the AI service. Please try again shortly.";
      } else {
        service.ok = true;
        service.status = 200;
        service.response = `Summary: ${text.split(/\s+/).slice(0, maxWords).join(" ")}`;
        service.error = "";
      }
      recordService(context, block, service);
      break;
    }
    case "ai_translate": {
      const text = asText(evaluateInput(block, "text", context));
      const language = fieldText(block, "language");
      const service = context.state.service;
      service.requests += 1;
      if (text.toLowerCase().includes("[offline]")) {
        service.ok = false;
        service.status = 0;
        service.response = text;
        service.error = "Could not reach the AI service. Please try again shortly.";
      } else {
        service.ok = true;
        service.status = 200;
        service.response = `[${language}] ${text}`;
        service.error = "";
      }
      recordService(context, block, service);
      break;
    }
    case "ai_classify": {
      const text = asText(evaluateInput(block, "text", context));
      const labels = fieldText(block, "labels")
        .split(",")
        .map((label) => label.trim())
        .filter((label) => label.length > 0);
      const service = context.state.service;
      service.requests += 1;
      if (text.toLowerCase().includes("[offline]")) {
        service.ok = false;
        service.status = 0;
        service.response = labels[0] ?? "unknown";
        service.error = "Could not reach the AI service. Please try again shortly.";
      } else {
        service.ok = true;
        service.status = 200;
        service.response = labels[0] ?? "unknown";
        service.error = "";
      }
      recordService(context, block, service);
      break;
    }
    case "ai_rag_answer": {
      const question = asText(evaluateInput(block, "question", context));
      const maxChunks = Math.max(
        1,
        Math.min(10, Math.round(fieldNumber(block, "max_chunks") || 3)),
      );
      const tokens = question
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((token) => token.length >= 2);
      const rows = Object.entries(context.state.tables)
        .filter(([key]) => key.startsWith("rag:") || key.startsWith("doc:"))
        .map(([key, value]) => {
          const haystack = `${key} ${value}`.toLowerCase();
          const score = tokens.filter((token) => haystack.includes(token)).length;
          return { key, value, score };
        })
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key))
        .slice(0, maxChunks);
      const contextText = rows.map((row) => row.value).join(" | ");
      const fallback = rows[0]?.value ?? "I could not find that yet.";
      const service = context.state.service;
      service.requests += 1;
      if (question.toLowerCase().includes("[offline]")) {
        service.ok = false;
        service.status = 0;
        service.response = fallback;
        service.error = "Could not reach the AI service. Please try again shortly.";
      } else if (!contextText) {
        service.ok = true;
        service.status = 200;
        service.response = fallback;
        service.error = "";
      } else {
        service.ok = true;
        service.status = 200;
        service.response = `Answer from data: ${contextText}`;
        service.error = "";
      }
      recordService(context, block, service);
      break;
    }
    case "ai_moderate": {
      const text = asText(evaluateInput(block, "text", context)).toLowerCase();
      const words = fieldText(block, "blocked_words")
        .split(",")
        .map((word) => word.trim().toLowerCase())
        .filter(Boolean);
      const blocked = words.some((word) => text.includes(word));
      const service = context.state.service;
      service.requests += 1;
      service.ok = !blocked;
      service.status = blocked ? 400 : 200;
      service.response = blocked ? "block" : "allow";
      service.error = blocked ? "Message blocked by moderation." : "";
      recordService(context, block, service);
      break;
    }
    case "ai_intent": {
      const text = asText(evaluateInput(block, "text", context)).toLowerCase();
      const intents = fieldText(block, "intents")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);
      const keywords: Record<string, string[]> = {
        greeting: ["hi", "hello", "hey", "salam", "سلام", "درود"],
        help: ["help", "support", "how", "کمک", "راهنما"],
        buy: ["buy", "price", "order", "cart", "خرید", "قیمت", "سفارش"],
        bye: ["bye", "goodbye", "خداحافظ"],
      };
      const matched =
        intents.find((intent) =>
          (keywords[intent] ?? [intent]).some((keyword) => text.includes(keyword)),
        ) ??
        intents.find((intent) => text.includes(intent)) ??
        "other";
      const service = context.state.service;
      service.requests += 1;
      service.ok = true;
      service.status = 200;
      service.response = matched;
      service.error = "";
      recordService(context, block, service);
      break;
    }
    case "memory_save": {
      const key = (fieldText(block, "key") || "note").trim().toLowerCase();
      const value = asText(evaluateInput(block, "value", context));
      const storageKey = `memory:${context.user.id}:${key}`;
      context.state.tables[storageKey] = value;
      context.steps.push({ blockId: block.id, table: { key: storageKey, value } });
      break;
    }
    case "discord_webhook": {
      const envName = fieldText(block, "webhook_env") || "DISCORD_WEBHOOK_URL";
      const text = asText(evaluateInput(block, "text", context));
      const service = context.state.service;
      service.requests += 1;
      if (envName.startsWith("MISSING_")) {
        service.ok = false;
        service.status = 0;
        service.response = "";
        service.error = `Discord webhook is not configured. Add ${envName} to .env.`;
      } else if (text.toLowerCase().includes("[offline]")) {
        service.ok = false;
        service.status = 0;
        service.response = "";
        service.error = "Could not reach Discord. Check your internet connection and try again.";
      } else {
        service.ok = true;
        service.status = 200;
        service.response = "Discord message sent.";
        service.error = "";
      }
      recordService(context, block, service);
      break;
    }
    case "discord_embed": {
      const envName = fieldText(block, "webhook_env") || "DISCORD_WEBHOOK_URL";
      const title = asText(evaluateInput(block, "title", context));
      const description = asText(evaluateInput(block, "description", context));
      const service = context.state.service;
      service.requests += 1;
      if (envName.startsWith("MISSING_")) {
        service.ok = false;
        service.status = 0;
        service.response = "";
        service.error = `Discord webhook is not configured. Add ${envName} to .env.`;
      } else if (`${title} ${description}`.toLowerCase().includes("[offline]")) {
        service.ok = false;
        service.status = 0;
        service.response = "";
        service.error = "Could not reach Discord. Check your internet connection and try again.";
      } else {
        service.ok = true;
        service.status = 200;
        service.response = "Discord embed sent.";
        service.error = "";
      }
      recordService(context, block, service);
      break;
    }
    case "scene_set_background": {
      context.state.scene.background = fieldText(block, "color") || "#fff8f2";
      context.steps.push({ blockId: block.id, scene: context.state.scene });
      break;
    }
    case "sprite_create": {
      const name = fieldText(block, "name");
      const x = asNumber(evaluateInput(block, "x", context));
      const y = asNumber(evaluateInput(block, "y", context));
      const width = Math.max(1, fieldNumber(block, "width") || 16);
      const height = Math.max(1, fieldNumber(block, "height") || 16);
      context.state.scene.sprites[name] = { x, y, width, height };
      context.steps.push({ blockId: block.id, scene: context.state.scene });
      break;
    }
    case "sprite_move": {
      const name = fieldText(block, "name");
      const dx = asNumber(evaluateInput(block, "dx", context));
      const dy = asNumber(evaluateInput(block, "dy", context));
      const sprite = context.state.scene.sprites[name] ?? { x: 0, y: 0, width: 16, height: 16 };
      sprite.x += dx;
      sprite.y += dy;
      context.state.scene.sprites[name] = sprite;
      context.steps.push({ blockId: block.id, scene: context.state.scene });
      break;
    }
    case "scene_add_score": {
      const points = asNumber(evaluateInput(block, "points", context));
      context.state.scene.score += points;
      context.steps.push({ blockId: block.id, scene: context.state.scene });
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
  const isMiniApp = typeof input.miniAppData === "string";

  return roots.filter((block) => {
    if (block.type === "event_mini_app") {
      return !input.button && isMiniApp;
    }
    if (isMiniApp) {
      return false;
    }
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
  if (typeof options.virtualTime === "number" && Number.isFinite(options.virtualTime)) {
    state.virtualNow = Math.max(0, options.virtualTime);
  }
  state.lastError = "";
  state.updatesCount += 1;
  const byId = new Map(ir.blocks.map((block) => [block.id, block]));
  const user: FakeUser = {
    id: options.fakeUserId ?? 1001,
    name: options.fakeUserName ?? "Mina",
    username: options.fakeUserName
      ? options.fakeUserName.toLocaleLowerCase().replace(/\s+/g, "_")
      : "mina_test",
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

  const errors: string[] = [];

  if (matchingEvents.length === 0) {
    return {
      steps,
      userMessage,
      newMessages,
      finalState: state,
      matchedEvent: false,
      errors,
    };
  }

  const miniAppScore =
    typeof input.miniAppData === "string" ? parseMiniAppScore(input.miniAppData) : 0;
  const context: EvalContext = {
    ir,
    byId,
    state,
    steps,
    user,
    incomingMessage: userMessage,
    miniAppScore,
    guard: 0,
  };

  for (const eventBlock of matchingEvents) {
    context.steps.push({ blockId: eventBlock.id });
    try {
      executeChain(eventBlock.next, context);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      state.lastError = message;
      state.errorsCount += 1;
      errors.push(message);
      context.steps.push({ blockId: eventBlock.id, error: message });
    }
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
    errors,
  };
}
