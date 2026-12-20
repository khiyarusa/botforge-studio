import type { BlockCategoryId, BlockDefinition } from "./types";

export const BLOCK_CATEGORIES: readonly BlockCategoryId[] = [
  "events",
  "messages",
  "logic",
  "text-numbers",
  "variables-lists",
  "users-groups",
  "database",
];

/**
 * Stage 02 core block catalog.
 *
 * Only the minimal blocks needed to exercise typed sockets, search and the
 * editor core live here. The full Telegram mega pack arrives in stage 07 and
 * advanced blocks in later stages add entries without changing these ids.
 */
export const CORE_BLOCKS: readonly BlockDefinition[] = [
  {
    type: "event_command",
    category: "events",
    nextStatement: true,
    parts: [{ kind: "field-text", name: "command", maxLength: 64 }],
  },
  {
    type: "event_message",
    category: "events",
    nextStatement: true,
    parts: [],
  },
  {
    type: "event_button",
    category: "events",
    nextStatement: true,
    parts: [{ kind: "field-text", name: "payload", maxLength: 64 }],
  },
  {
    type: "send_buttons",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      { kind: "field-text", name: "button1", maxLength: 40 },
      { kind: "field-text", name: "button2", maxLength: 40 },
    ],
  },
  {
    type: "send_message",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "text", socket: "text" }],
  },
  {
    type: "reply_to_message",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "message", socket: "message" },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "received_message",
    category: "messages",
    output: "message",
    parts: [],
  },
  {
    type: "message_text",
    category: "messages",
    output: "text",
    parts: [{ kind: "input-value", name: "message", socket: "message" }],
  },
  {
    type: "logic_if",
    category: "logic",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "condition", socket: "boolean" }],
    statementInputs: [{ name: "do", labelKey: "do" }],
  },
  {
    type: "logic_compare_number",
    category: "logic",
    output: "boolean",
    parts: [
      { kind: "input-value", name: "a", socket: "number" },
      {
        kind: "field-dropdown",
        name: "operator",
        options: [
          { value: ">", labelKey: "operatorGt" },
          { value: "<", labelKey: "operatorLt" },
          { value: "=", labelKey: "operatorEq" },
        ],
      },
      { kind: "input-value", name: "b", socket: "number" },
    ],
  },
  {
    type: "logic_not",
    category: "logic",
    output: "boolean",
    parts: [{ kind: "input-value", name: "value", socket: "boolean" }],
  },
  {
    type: "boolean_literal",
    category: "logic",
    output: "boolean",
    parts: [
      {
        kind: "field-dropdown",
        name: "value",
        options: [
          { value: "true", labelKey: "true" },
          { value: "false", labelKey: "false" },
        ],
      },
    ],
  },
  {
    type: "text_literal",
    category: "text-numbers",
    output: "text",
    parts: [{ kind: "field-text", name: "value", maxLength: 120 }],
  },
  {
    type: "number_literal",
    category: "text-numbers",
    output: "number",
    parts: [{ kind: "field-number", name: "value", min: -1000000, max: 1000000 }],
  },
  {
    type: "text_join",
    category: "text-numbers",
    output: "text",
    parts: [
      { kind: "input-value", name: "a", socket: "text" },
      { kind: "input-value", name: "b", socket: "text" },
    ],
  },
  {
    type: "math_add",
    category: "text-numbers",
    output: "number",
    parts: [
      { kind: "input-value", name: "a", socket: "number" },
      { kind: "input-value", name: "b", socket: "number" },
    ],
  },
  {
    type: "number_set",
    category: "variables-lists",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "name", maxLength: 40 },
      { kind: "input-value", name: "value", socket: "number" },
    ],
  },
  {
    type: "number_get",
    category: "variables-lists",
    output: "number",
    parts: [{ kind: "field-text", name: "name", maxLength: 40 }],
  },
  {
    type: "list_create",
    category: "variables-lists",
    output: "list",
    parts: [
      { kind: "input-value", name: "first", socket: "text" },
      { kind: "input-value", name: "second", socket: "text" },
    ],
  },
  {
    type: "list_length",
    category: "variables-lists",
    output: "number",
    parts: [{ kind: "input-value", name: "list", socket: "list" }],
  },
  {
    type: "user_sender",
    category: "users-groups",
    output: "user",
    parts: [],
  },
  {
    type: "user_name",
    category: "users-groups",
    output: "text",
    parts: [{ kind: "input-value", name: "user", socket: "user" }],
  },
  {
    type: "user_is_admin",
    category: "users-groups",
    output: "boolean",
    parts: [{ kind: "input-value", name: "user", socket: "user" }],
  },
  {
    type: "table_row",
    category: "database",
    output: "table",
    parts: [
      { kind: "input-value", name: "key", socket: "text" },
      { kind: "input-value", name: "value", socket: "text" },
    ],
  },
  {
    type: "table_save",
    category: "database",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "row", socket: "table" }],
  },
];

export function getBlockDefinition(type: string): BlockDefinition | undefined {
  return CORE_BLOCKS.find((block) => block.type === type);
}

export function getBlocksByCategory(category: BlockCategoryId): BlockDefinition[] {
  return CORE_BLOCKS.filter((block) => block.category === category);
}
