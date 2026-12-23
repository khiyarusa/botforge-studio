import type { BlockCategoryId, BlockDefinition } from "./types";

export const BLOCK_CATEGORIES: readonly BlockCategoryId[] = [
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
    type: "event_mini_app",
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
    type: "send_mini_app",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      { kind: "input-value", name: "url", socket: "text" },
      { kind: "field-text", name: "button", maxLength: 40 },
    ],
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
  {
    type: "text_equals",
    category: "logic",
    output: "boolean",
    parts: [
      { kind: "input-value", name: "a", socket: "text" },
      { kind: "input-value", name: "b", socket: "text" },
    ],
  },
  {
    type: "number_to_text",
    category: "text-numbers",
    output: "text",
    parts: [{ kind: "input-value", name: "number", socket: "number" }],
  },
  {
    type: "game_coins",
    category: "games-economy",
    output: "number",
    parts: [],
  },
  {
    type: "game_xp",
    category: "games-economy",
    output: "number",
    parts: [],
  },
  {
    type: "game_level",
    category: "games-economy",
    output: "number",
    parts: [],
  },
  {
    type: "game_lives",
    category: "games-economy",
    output: "number",
    parts: [],
  },
  {
    type: "game_set_lives",
    category: "games-economy",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "lives", socket: "number" }],
  },
  {
    type: "game_add_xp",
    category: "games-economy",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "amount", socket: "number" }],
  },
  {
    type: "game_reward_once",
    category: "games-economy",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "claim", maxLength: 40 },
      { kind: "input-value", name: "amount", socket: "number" },
    ],
  },
  {
    type: "game_daily_reward",
    category: "games-economy",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "amount", socket: "number" }],
  },
  {
    type: "shop_buy",
    category: "shop-payments",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "item", maxLength: 40 },
      { kind: "input-value", name: "price", socket: "number" },
    ],
  },
  {
    type: "shop_purchase_ok",
    category: "shop-payments",
    output: "boolean",
    parts: [],
  },
  {
    type: "shop_inventory_count",
    category: "shop-payments",
    output: "number",
    parts: [{ kind: "input-value", name: "item", socket: "text" }],
  },
  {
    type: "shop_inventory_add",
    category: "shop-payments",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "item", socket: "text" },
      { kind: "input-value", name: "quantity", socket: "number" },
    ],
  },
  {
    type: "shop_inventory_remove",
    category: "shop-payments",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "item", socket: "text" },
      { kind: "input-value", name: "quantity", socket: "number" },
    ],
  },
  {
    type: "shop_sales_report",
    category: "shop-payments",
    output: "text",
    parts: [],
  },
  {
    type: "shop_receipt",
    category: "shop-payments",
    output: "text",
    parts: [],
  },
  {
    type: "shop_payment_status",
    category: "shop-payments",
    output: "text",
    parts: [],
  },
  {
    type: "shop_set_payment_status",
    category: "shop-payments",
    previousStatement: true,
    nextStatement: true,
    parts: [
      {
        kind: "field-dropdown",
        name: "status",
        options: [
          { value: "pending", labelKey: "statusPending" },
          { value: "paid", labelKey: "statusPaid" },
          { value: "failed", labelKey: "statusFailed" },
        ],
      },
    ],
  },
  {
    type: "http_get",
    category: "internet-api",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "url", socket: "text" }],
  },
  {
    type: "http_post",
    category: "internet-api",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "url", socket: "text" },
      { kind: "input-value", name: "body", socket: "text" },
    ],
  },
  {
    type: "http_request_advanced",
    category: "internet-api",
    previousStatement: true,
    nextStatement: true,
    parts: [
      {
        kind: "field-dropdown",
        name: "method",
        options: [
          { value: "GET", labelKey: "methodGet" },
          { value: "POST", labelKey: "methodPost" },
          { value: "PUT", labelKey: "methodPut" },
          { value: "PATCH", labelKey: "methodPatch" },
          { value: "DELETE", labelKey: "methodDelete" },
        ],
      },
      { kind: "input-value", name: "url", socket: "text" },
      { kind: "input-value", name: "body", socket: "text" },
      { kind: "field-text", name: "headers", maxLength: 500 },
      { kind: "field-text", name: "auth_env", maxLength: 64 },
    ],
  },
  {
    type: "api_response",
    category: "internet-api",
    output: "text",
    parts: [],
  },
  {
    type: "api_ok",
    category: "internet-api",
    output: "boolean",
    parts: [],
  },
  {
    type: "api_status",
    category: "internet-api",
    output: "number",
    parts: [],
  },
  {
    type: "api_error",
    category: "internet-api",
    output: "text",
    parts: [],
  },
  {
    type: "rss_fetch",
    category: "internet-api",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "url", socket: "text" }],
  },
  {
    type: "rss_latest",
    category: "internet-api",
    output: "text",
    parts: [],
  },
  {
    type: "send_email",
    category: "internet-api",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "to", socket: "text" },
      { kind: "input-value", name: "subject", socket: "text" },
      { kind: "input-value", name: "body", socket: "text" },
    ],
  },
  {
    type: "ai_chat",
    category: "ai",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "model", maxLength: 80 },
      { kind: "input-value", name: "prompt", socket: "text" },
    ],
  },
  {
    type: "ai_summarize",
    category: "ai",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "model", maxLength: 80 },
      { kind: "field-number", name: "max_words", min: 1, max: 1000 },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "ai_translate",
    category: "ai",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "model", maxLength: 80 },
      { kind: "field-text", name: "language", maxLength: 40 },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "ai_classify",
    category: "ai",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "model", maxLength: 80 },
      { kind: "field-text", name: "labels", maxLength: 200 },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "ai_rag_answer",
    category: "ai",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "model", maxLength: 80 },
      { kind: "field-number", name: "max_chunks", min: 1, max: 10 },
      { kind: "input-value", name: "question", socket: "text" },
    ],
  },
  {
    type: "ai_moderate",
    category: "ai",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "blocked_words", maxLength: 300 },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "ai_intent",
    category: "ai",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "intents", maxLength: 200 },
      { kind: "input-value", name: "text", socket: "text" },
    ],
  },
  {
    type: "memory_save",
    category: "ai",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "key", maxLength: 40 },
      { kind: "input-value", name: "value", socket: "text" },
    ],
  },
  {
    type: "memory_recall",
    category: "ai",
    output: "text",
    parts: [
      { kind: "field-text", name: "key", maxLength: 40 },
      { kind: "field-text", name: "fallback", maxLength: 80 },
    ],
  },
  {
    type: "discord_webhook",
    category: "discord",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      { kind: "field-text", name: "webhook_env", maxLength: 64 },
    ],
  },
  {
    type: "discord_embed",
    category: "discord",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "title", socket: "text" },
      { kind: "input-value", name: "description", socket: "text" },
      { kind: "field-text", name: "webhook_env", maxLength: 64 },
    ],
  },
  {
    type: "json_get",
    category: "automation",
    output: "text",
    parts: [
      { kind: "input-value", name: "json", socket: "text" },
      { kind: "input-value", name: "path", socket: "text" },
    ],
  },
  {
    type: "json_make",
    category: "automation",
    output: "text",
    parts: [
      { kind: "input-value", name: "key", socket: "text" },
      { kind: "input-value", name: "value", socket: "text" },
    ],
  },
  {
    type: "scene_set_background",
    category: "game2d",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "field-text", name: "color", maxLength: 24 }],
  },
  {
    type: "sprite_create",
    category: "game2d",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "name", maxLength: 32 },
      { kind: "field-number", name: "width", min: 1, max: 500 },
      { kind: "field-number", name: "height", min: 1, max: 500 },
      { kind: "input-value", name: "x", socket: "number" },
      { kind: "input-value", name: "y", socket: "number" },
    ],
  },
  {
    type: "sprite_move",
    category: "game2d",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "name", maxLength: 32 },
      { kind: "input-value", name: "dx", socket: "number" },
      { kind: "input-value", name: "dy", socket: "number" },
    ],
  },
  {
    type: "sprite_touching",
    category: "game2d",
    output: "boolean",
    parts: [
      { kind: "field-text", name: "first", maxLength: 32 },
      { kind: "field-text", name: "second", maxLength: 32 },
    ],
  },
  {
    type: "sprite_position",
    category: "game2d",
    output: "number",
    parts: [
      { kind: "field-text", name: "name", maxLength: 32 },
      {
        kind: "field-dropdown",
        name: "axis",
        options: [
          { value: "x", labelKey: "axisX" },
          { value: "y", labelKey: "axisY" },
        ],
      },
    ],
  },
  {
    type: "scene_add_score",
    category: "game2d",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "points", socket: "number" }],
  },
  {
    type: "scene_score",
    category: "game2d",
    output: "number",
    parts: [],
  },
  {
    type: "mini_app_score",
    category: "games-economy",
    output: "number",
    parts: [],
  },
  {
    type: "try_catch",
    category: "logic",
    previousStatement: true,
    nextStatement: true,
    parts: [],
    statementInputs: [
      { name: "try", labelKey: "tryBody" },
      { name: "catch", labelKey: "catchBody" },
    ],
  },
  {
    type: "retry_backoff",
    category: "logic",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-number", name: "attempts", min: 1, max: 5 },
      { kind: "field-number", name: "base_ms", min: 0, max: 5000 },
    ],
    statementInputs: [{ name: "do", labelKey: "do" }],
  },
  {
    type: "fallback_reply",
    category: "messages",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "text", socket: "text" }],
  },
  {
    type: "dead_letter",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "payload", socket: "text" },
      { kind: "input-value", name: "reason", socket: "text" },
    ],
  },
  {
    type: "delay_ms",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "field-number", name: "ms", min: 0, max: 60000 }],
  },
  {
    type: "rate_limit",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "key", maxLength: 40 },
      { kind: "field-number", name: "limit", min: 1, max: 1000 },
      { kind: "field-number", name: "window_ms", min: 0, max: 600000 },
    ],
    statementInputs: [{ name: "do", labelKey: "do" }],
  },
  {
    type: "debounce",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "field-text", name: "key", maxLength: 40 },
      { kind: "field-number", name: "window_ms", min: 0, max: 600000 },
    ],
    statementInputs: [{ name: "do", labelKey: "do" }],
  },
  {
    type: "per_user_lock",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "field-text", name: "name", maxLength: 40 }],
    statementInputs: [{ name: "do", labelKey: "do" }],
  },
  {
    type: "assert_condition",
    category: "logic",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "condition", socket: "boolean" },
      { kind: "field-text", name: "label", maxLength: 80 },
    ],
  },
  {
    type: "regex_matches",
    category: "text-numbers",
    output: "boolean",
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      { kind: "input-value", name: "pattern", socket: "text" },
    ],
  },
  {
    type: "text_sanitize",
    category: "text-numbers",
    output: "text",
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      {
        kind: "field-dropdown",
        name: "mode",
        options: [
          { value: "trim", labelKey: "sanitizeTrim" },
          { value: "lower", labelKey: "sanitizeLower" },
          { value: "upper", labelKey: "sanitizeUpper" },
          { value: "digits", labelKey: "sanitizeDigits" },
          { value: "alnum", labelKey: "sanitizeAlnum" },
          { value: "strip_html", labelKey: "sanitizeStripHtml" },
        ],
      },
    ],
  },
  {
    type: "text_mask",
    category: "text-numbers",
    output: "text",
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      {
        kind: "field-dropdown",
        name: "mode",
        options: [
          { value: "email", labelKey: "maskEmail" },
          { value: "phone", labelKey: "maskPhone" },
          { value: "card", labelKey: "maskCard" },
        ],
      },
    ],
  },
  {
    type: "schedule_job",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "payload", socket: "text" },
      { kind: "field-number", name: "delay_ms", min: 0, max: 3600000 },
    ],
  },
  {
    type: "schedule_reminder",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "text", socket: "text" },
      {
        kind: "field-dropdown",
        name: "when",
        options: [
          { value: "minute", labelKey: "reminderMinute" },
          { value: "hour", labelKey: "reminderHour" },
          { value: "day", labelKey: "reminderDay" },
        ],
      },
    ],
  },
  {
    type: "webapp_data_save",
    category: "database",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "key", socket: "text" },
      { kind: "input-value", name: "value", socket: "text" },
    ],
  },
  {
    type: "analytics_track",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [{ kind: "input-value", name: "event", socket: "text" }],
  },
  {
    type: "analytics_funnel",
    category: "automation",
    previousStatement: true,
    nextStatement: true,
    parts: [
      { kind: "input-value", name: "step", socket: "text" },
      { kind: "field-number", name: "order", min: 1, max: 50 },
    ],
  },
  {
    type: "analytics_count",
    category: "automation",
    output: "number",
    parts: [{ kind: "input-value", name: "event", socket: "text" }],
  },
  {
    type: "analytics_dau",
    category: "automation",
    output: "number",
    parts: [],
  },
  {
    type: "analytics_error_rate",
    category: "automation",
    output: "number",
    parts: [],
  },
];

export function getBlockDefinition(type: string): BlockDefinition | undefined {
  return CORE_BLOCKS.find((block) => block.type === type);
}

export function getBlocksByCategory(category: BlockCategoryId): BlockDefinition[] {
  return CORE_BLOCKS.filter((block) => block.category === category);
}
