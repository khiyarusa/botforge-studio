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
 * BotForge core block catalog.
 *
 * Stage 02 blocks stay stable; stage 07 adds the Telegram mega pack with
 * events, media, keyboards, channel tools, moderation and helpers. Later
 * stages add entries without changing existing ids.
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
  {
    type: "event_photo",
    category: "events",
    nextStatement: true,
    parts: [],
  },
  {
    type: "event_file",
    category: "events",
    nextStatement: true,
    parts: [],
  },
  {
    type: "event_join",
    category: "events",
    nextStatement: true,
    parts: [],
  },
  {
    type: "event_reaction",
    category: "events",
    nextStatement: true,
    parts: [{ kind: "field-text", name: "emoji", maxLength: 16 }],
  },
  {
    type: "event_poll",
    category: "events",
    nextStatement: true,
    parts: [],
  },
  {
    type: "event_schedule",
    category: "events",
    nextStatement: true,
    parts: [
      {
        kind: "field-dropdown",
        name: "every",
        options: [
          { value: "minute", labelKey: "everyMinute" },
          { value: "hour", labelKey: "everyHour" },
          { value: "day", labelKey: "everyDay" },
        ],
      },
    ],
  },
  {
    type: "send_media",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      {
        kind: "field-dropdown",
        name: "kind",
        options: [
          { value: "photo", labelKey: "mediaPhoto" },
          { value: "video", labelKey: "mediaVideo" },
          { value: "document", labelKey: "mediaDocument" },
        ],
      },
      { kind: "input-value", name: "url", socket: "text" },
      { kind: "input-value", name: "caption", socket: "text" },
    ],
  },
  {
    type: "send_reply_keyboard",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      { kind: "field-text", name: "button1", maxLength: 40 },
      { kind: "field-text", name: "button2", maxLength: 40 },
      { kind: "field-text", name: "button3", maxLength: 40 },
    ],
  },
  {
    type: "edit_message",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "message", socket: "message" },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "delete_message",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "message", socket: "message" }],
  },
  {
    type: "pin_message",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "message", socket: "message" }],
  },
  {
    type: "send_channel_post",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "channel", socket: "text" },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "queue_post",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "channel", socket: "text" },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "approve_post",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "key", socket: "text" }],
  },
  {
    type: "schedule_post",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "when", maxLength: 40 },
      { kind: "input-value", name: "channel", socket: "text" },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "content_stats",
    category: "messages",
    output: "text",
    parts: [],
  },
  {
    type: "subscribe_user",
    category: "users-groups",
    previousStatement: true,
    nextStatement: true,
    parts: [],
  },
  {
    type: "broadcast_message",
    category: "users-groups",
    previousStatement: true,
    nextStatement: true,
    dangerous: true,
    parts: [{ kind: "input-value", name: "text", socket: "text" }],
  },
  {
    type: "warn_user",
    category: "users-groups",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "user", socket: "user" },
      { kind: "input-value", name: "reason", socket: "text" },
    ],
  },
  {
    type: "mute_user",
    category: "users-groups",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "user", socket: "user" },
      { kind: "input-value", name: "minutes", socket: "number" },
    ],
  },
  {
    type: "ban_user",
    category: "users-groups",
    previousStatement: true,
    nextStatement: true,
    dangerous: true,
    parts: [
      { kind: "input-value", name: "user", socket: "user" },
      { kind: "input-value", name: "reason", socket: "text" },
    ],
  },
  {
    type: "set_role",
    category: "users-groups",
    previousStatement: true,
    nextStatement: true,
    dangerous: true,
    parts: [
      {
        kind: "field-dropdown",
        name: "role",
        options: [
          { value: "member", labelKey: "roleMember" },
          { value: "admin", labelKey: "roleAdmin" },
        ],
      },
      { kind: "input-value", name: "user", socket: "user" },
    ],
  },
  {
    type: "text_contains",
    category: "logic",
    output: "boolean",
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      { kind: "input-value", name: "fragment", socket: "text" },
    ],
  },
  {
    type: "user_id",
    category: "users-groups",
    output: "text",
    parts: [],
  },
  {
    type: "db_set",
    category: "database",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "key", socket: "text" },
      { kind: "input-value", name: "value", socket: "text" },
      { kind: "input-value", name: "number", socket: "number" },
    ],
  },
  {
    type: "db_update",
    category: "database",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "key", socket: "text" },
      { kind: "input-value", name: "value", socket: "text" },
      { kind: "input-value", name: "number", socket: "number" },
    ],
  },
  {
    type: "db_get",
    category: "database",
    output: "text",
    parts: [{ kind: "input-value", name: "key", socket: "text" }],
  },
  {
    type: "db_delete",
    category: "database",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "key", socket: "text" }],
  },
  {
    type: "db_clear",
    category: "database",
    previousStatement: true,
    nextStatement: true,
    dangerous: true,
    parts: [],
  },
  {
    type: "db_count",
    category: "database",
    output: "number",
    parts: [],
  },
  {
    type: "db_sort",
    category: "database",
    output: "list",
    parts: [
      {
        kind: "field-dropdown",
        name: "direction",
        options: [
          { value: "asc", labelKey: "sortAsc" },
          { value: "desc", labelKey: "sortDesc" },
        ],
      },
    ],
  },
  {
    type: "db_rank",
    category: "database",
    output: "number",
    parts: [{ kind: "input-value", name: "key", socket: "text" }],
  },
];

export function getBlockDefinition(type: string): BlockDefinition | undefined {
  return CORE_BLOCKS.find((block) => block.type === type);
}

export function getBlocksByCategory(category: BlockCategoryId): BlockDefinition[] {
  return CORE_BLOCKS.filter((block) => block.category === category);
}
