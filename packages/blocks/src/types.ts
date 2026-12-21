export const SOCKET_TYPES = [
  "text",
  "number",
  "boolean",
  "user",
  "message",
  "list",
  "table",
] as const;

export type SocketType = (typeof SOCKET_TYPES)[number];

export const BLOCK_CATEGORY_IDS = [
  "events",
  "messages",
  "logic",
  "text-numbers",
  "variables-lists",
  "users-groups",
  "database",
  "games-economy",
  "shop-payments",
  "discord",
  "automation",
  "game2d",
  "internet-api",
  "ai",
] as const;

export type BlockCategoryId = (typeof BLOCK_CATEGORY_IDS)[number];

export interface DropdownOption {
  value: string;
  /** Key under `blocks.<type>.options.<labelKey>` in the app locale files. */
  labelKey: string;
}

export type BlockPart =
  | { kind: "field-text"; name: string; maxLength?: number }
  | { kind: "field-number"; name: string; min?: number; max?: number }
  | { kind: "field-dropdown"; name: string; options: readonly DropdownOption[] }
  | { kind: "input-value"; name: string; socket: SocketType };

export interface StatementInputDef {
  name: string;
  /** Key under `blocks.<type>.statements.<name>` in the app locale files. */
  labelKey: string;
}

export interface BlockDefinition {
  type: string;
  category: BlockCategoryId;
  /** Output socket kind for value blocks. */
  output?: SocketType;
  /** True when the block can sit below another statement block. */
  previousStatement?: boolean;
  /** True when the block can receive statement blocks below it. */
  nextStatement?: boolean;
  /** Ordered sentence parts (fields and value inputs) for Blockly message0. */
  parts?: readonly BlockPart[];
  /** Statement inputs rendered as additional rows (message1, message2, ...). */
  statementInputs?: readonly StatementInputDef[];
  /** Dangerous blocks need an explicit confirmation and warning in the UI. */
  dangerous?: boolean;
}

export function socketCheck(socket: SocketType): string {
  return `botforge:${socket}`;
}

export function socketFromCheck(check: string | null | undefined): SocketType | null {
  if (!check?.startsWith("botforge:")) {
    return null;
  }

  const candidate = check.slice("botforge:".length);
  return (SOCKET_TYPES as readonly string[]).includes(candidate) ? (candidate as SocketType) : null;
}

export type ConnectionProblem =
  | { kind: "wrong-type"; wanted: SocketType; offered: SocketType }
  | { kind: "wrong-shape" }
  | { kind: "occupied" }
  | { kind: "self" }
  | { kind: "unknown" };

export function canConnectSockets(offered: SocketType, wanted: SocketType): boolean {
  return offered === wanted;
}

export function connectionProblemForChecks(
  offeredCheck: string | null,
  wantedCheck: string | null,
): ConnectionProblem | null {
  if (!offeredCheck || !wantedCheck) {
    return null;
  }

  const offered = socketFromCheck(offeredCheck);
  const wanted = socketFromCheck(wantedCheck);

  if (!offered || !wanted) {
    return null;
  }

  return canConnectSockets(offered, wanted) ? null : { kind: "wrong-type", wanted, offered };
}
