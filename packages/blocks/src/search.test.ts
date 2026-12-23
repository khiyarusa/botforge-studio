import { describe, expect, it } from "vitest";

import {
  BLOCK_CATEGORIES,
  CORE_BLOCKS,
  SOCKET_TYPES,
  canConnectSockets,
  connectionProblemForChecks,
  getBlockDefinition,
  getBlocksByCategory,
  normalizeSearchText,
  searchBlocks,
  socketCheck,
  socketFromCheck,
} from "./index";

const catalogTexts: Record<string, { name: string; description: string; keywords?: string }> = {
  event_command: {
    name: "When command",
    description: "Runs when a command arrives",
    keywords: "start trigger",
  },
  event_message: {
    name: "When message",
    description: "Runs for every new message",
    keywords: "chat",
  },
  event_button: {
    name: "When button tapped",
    description: "Runs when a button is tapped",
    keywords: "callback",
  },
  send_message: {
    name: "Send message",
    description: "Sends a friendly message",
    keywords: "reply text",
  },
  send_buttons: {
    name: "Send with buttons",
    description: "Sends a message with buttons",
    keywords: "keyboard",
  },
  reply_to_message: {
    name: "Reply to message",
    description: "Replies to a message",
    keywords: "answer",
  },
  received_message: { name: "Incoming message", description: "The message that just arrived" },
  message_text: { name: "Message text", description: "Reads the text of a message" },
  logic_if: { name: "If", description: "Does something only when a condition is true" },
  logic_compare_number: { name: "Compare numbers", description: "Checks two numbers" },
  logic_not: { name: "Not", description: "Flips true and false" },
  boolean_literal: { name: "True or false", description: "A yes or no value" },
  text_literal: { name: "Text", description: "A piece of text" },
  number_literal: { name: "Number", description: "A number" },
  text_join: { name: "Join text", description: "Joins two texts together" },
  math_add: { name: "Add numbers", description: "Adds two numbers" },
  number_set: { name: "Set variable", description: "Stores a number" },
  number_get: { name: "Get variable", description: "Reads a stored number" },
  list_create: { name: "Make list", description: "Makes a list of texts" },
  list_length: { name: "List length", description: "Counts items in a list" },
  user_sender: { name: "Message sender", description: "The user who sent the message" },
  user_name: { name: "User name", description: "Shows the user name" },
  user_is_admin: { name: "Is admin", description: "Checks if the user is an admin" },
  table_row: { name: "Table row", description: "Builds a table row" },
  table_save: { name: "Save row", description: "Saves a row in a table" },
  event_photo: { name: "When photo arrives", description: "Runs when a photo arrives" },
  event_file: { name: "When file arrives", description: "Runs when a file arrives" },
  event_join: { name: "When someone joins", description: "Runs when a member joins" },
  event_reaction: { name: "When reaction added", description: "Runs when a reaction is added" },
  event_poll: { name: "When poll answered", description: "Runs when a poll is answered" },
  event_schedule: { name: "On a schedule", description: "Runs on a timer" },
  send_media: { name: "Send media", description: "Sends a photo video or file" },
  send_reply_keyboard: { name: "Send reply keyboard", description: "Sends a regular keyboard" },
  edit_message: { name: "Edit message", description: "Edits an earlier message" },
  delete_message: { name: "Delete message", description: "Deletes a message" },
  pin_message: { name: "Pin message", description: "Pins a message in the chat" },
  send_channel_post: { name: "Post to channel", description: "Posts to a channel" },
  subscribe_user: { name: "Save subscriber", description: "Remembers the current user" },
  broadcast_message: { name: "Broadcast message", description: "Messages every saved subscriber" },
  queue_post: { name: "Queue post", description: "Adds a post to the queue" },
  approve_post: { name: "Approve and publish", description: "Sends a queued post" },
  schedule_post: { name: "Schedule post", description: "Stores a post for later" },
  content_stats: { name: "Content stats", description: "Shows content counts" },
  warn_user: { name: "Warn user", description: "Warns a group member" },
  mute_user: { name: "Mute user", description: "Mutes a group member" },
  ban_user: { name: "Ban user", description: "Removes a group member" },
  set_role: { name: "Set member role", description: "Changes a member role" },
  text_contains: { name: "Text contains", description: "Checks for a word in text" },
  user_id: { name: "User id", description: "Shows the current user id" },
  db_set: { name: "Save data", description: "Saves a key with value and number" },
  db_update: { name: "Update data", description: "Updates saved data" },
  db_get: { name: "Find saved value", description: "Reads saved text" },
  db_delete: { name: "Delete saved data", description: "Removes one saved key" },
  db_clear: { name: "Delete all saved data", description: "Clears saved data" },
  db_count: { name: "Count saved items", description: "Counts saved rows" },
  db_sort: { name: "Sort saved keys", description: "Sorts saved keys" },
  db_rank: { name: "Saved rank", description: "Finds rank of a saved key" },
  text_equals: { name: "Text equals", description: "Checks two texts" },
  number_to_text: { name: "Number to text", description: "Turns a number into text" },
  game_coins: { name: "Coins", description: "Coin balance" },
  game_xp: { name: "Experience", description: "Experience points" },
  game_level: { name: "Level", description: "Player level" },
  game_lives: { name: "Lives", description: "Remaining lives" },
  game_set_lives: { name: "Set lives", description: "Sets lives" },
  game_add_xp: { name: "Add experience", description: "Adds experience" },
  game_reward_once: { name: "One-time coin reward", description: "Gives coins once" },
  game_daily_reward: { name: "Daily coin reward", description: "Gives daily coins" },
  shop_buy: { name: "Buy item", description: "Buys an item safely" },
  shop_purchase_ok: { name: "Last purchase succeeded", description: "Purchase result" },
  shop_inventory_count: { name: "Bag count", description: "Counts bag items" },
  shop_inventory_add: { name: "Add to bag", description: "Adds to bag" },
  shop_inventory_remove: { name: "Use from bag", description: "Removes from bag" },
  shop_sales_report: { name: "Sales report", description: "Shows sales" },
  shop_receipt: { name: "Last receipt", description: "Shows receipt" },
  shop_payment_status: { name: "Payment status", description: "Shows payment status" },
  shop_set_payment_status: { name: "Set payment status", description: "Sets payment status" },
  http_get: { name: "Call API GET", description: "Calls a web address" },
  http_post: { name: "Call API POST", description: "Sends text to a web address" },
  http_request_advanced: {
    name: "Advanced API request",
    description: "Calls with method headers and env",
  },
  api_response: { name: "API reply", description: "Text returned by the last call" },
  api_ok: { name: "API succeeded", description: "True when the call worked" },
  api_status: { name: "API status", description: "HTTP status number" },
  api_error: { name: "API error", description: "Friendly error text" },
  rss_fetch: { name: "Read RSS feed", description: "Reads a news feed" },
  rss_latest: { name: "Latest RSS title", description: "Newest feed title" },
  send_email: { name: "Send email", description: "Sends an email" },
  ai_chat: { name: "Ask AI", description: "Asks an AI model" },
  ai_summarize: { name: "AI summarize", description: "Summarizes text" },
  ai_translate: { name: "AI translate", description: "Translates text" },
  ai_classify: { name: "AI classify", description: "Picks a label" },
  discord_webhook: { name: "Send Discord message", description: "Sends a Discord webhook message" },
  discord_embed: { name: "Send Discord embed", description: "Sends a Discord embed" },
  json_get: { name: "Read JSON field", description: "Reads a value from JSON" },
  json_make: { name: "Make JSON object", description: "Builds a JSON object" },
  scene_set_background: { name: "Set scene background", description: "Sets 2D scene background" },
  sprite_create: { name: "Create sprite", description: "Creates a 2D sprite" },
  sprite_move: { name: "Move sprite", description: "Moves a sprite" },
  sprite_touching: { name: "Sprites touching", description: "Checks sprite collision" },
  sprite_position: { name: "Sprite position", description: "Reads sprite position" },
  scene_add_score: { name: "Add scene score", description: "Adds 2D game points" },
  scene_score: { name: "Scene score", description: "Reads 2D game score" },
  event_mini_app: {
    name: "When mini app sends data",
    description: "Runs for validated mini app data",
  },
  send_mini_app: { name: "Open mini app", description: "Sends a mini app button" },
  mini_app_score: { name: "Mini app score", description: "Validated mini app score" },
  try_catch: { name: "Try / catch", description: "Runs catch stack when something fails" },
  retry_backoff: { name: "Retry with backoff", description: "Tries a few times with longer waits" },
  fallback_reply: { name: "Fallback reply", description: "Sends a fallback after a caught error" },
  dead_letter: { name: "Dead-letter queue", description: "Stores failed updates with a reason" },
  delay_ms: { name: "Delay", description: "Waits for a moment using virtual time" },
  schedule_job: { name: "Schedule delayed job", description: "Queues a delayed job payload" },
  rate_limit: { name: "Rate limit", description: "Limits how often a stack runs" },
  debounce: { name: "Debounce", description: "Ignores fast repeated triggers" },
  per_user_lock: { name: "Per-user lock", description: "Prevents overlapping runs per user" },
  assert_condition: { name: "Assert condition", description: "Requires a condition to be true" },
  regex_matches: { name: "Text matches regex", description: "Checks text against a regex" },
  text_sanitize: { name: "Sanitize text", description: "Cleans text with trim and case modes" },
  text_mask: { name: "Mask text", description: "Hides private email phone or card data" },
  analytics_track: {
    name: "Track event",
    description: "Counts a privacy-friendly analytics event",
  },
  analytics_funnel: { name: "Funnel step", description: "Counts a funnel step in order" },
  analytics_count: { name: "Event count", description: "Reads an analytics event count" },
  analytics_dau: { name: "Daily active users", description: "Counts unique active users today" },
  analytics_error_rate: {
    name: "Error rate percent",
    description: "Reads the error rate percentage",
  },
  ai_rag_answer: { name: "Answer from bot data", description: "Answers from bot table rows" },
  ai_moderate: { name: "Check message for spam", description: "Checks blocked words locally" },
  ai_intent: { name: "Detect intent", description: "Matches simple intent list" },
  memory_save: { name: "Remember for user", description: "Saves a note for the user" },
  memory_recall: { name: "Recall user memory", description: "Reads a saved note or fallback" },
  schedule_reminder: { name: "Send reminder", description: "Saves a reminder for later" },
  webapp_data_save: { name: "Save web app data", description: "Saves mini app data" },
};

describe("@botforge/blocks catalog", () => {
  it("has unique block ids across known categories", () => {
    const types = CORE_BLOCKS.map((block) => block.type);
    expect(new Set(types).size).toBe(types.length);
    for (const block of CORE_BLOCKS) {
      expect(BLOCK_CATEGORIES).toContain(block.category);
      expect(catalogTexts[block.type]).toBeDefined();
    }
    expect(getBlockDefinition("send_message")?.category).toBe("messages");
    expect(getBlocksByCategory("events").map((block) => block.type)).toEqual([
      "event_command",
      "event_message",
      "event_mini_app",
      "event_button",
      "event_photo",
      "event_file",
      "event_join",
      "event_reaction",
      "event_poll",
      "event_schedule",
    ]);
  });

  it("covers all seven typed sockets and rejects mismatched types", () => {
    const usedSockets = new Set<string>();
    for (const block of CORE_BLOCKS) {
      if (block.output) {
        usedSockets.add(block.output);
      }
      for (const part of block.parts ?? []) {
        if (part.kind === "input-value") {
          usedSockets.add(part.socket);
        }
      }
    }
    expect([...usedSockets].sort()).toEqual([...SOCKET_TYPES].sort());

    for (const socket of SOCKET_TYPES) {
      expect(socketFromCheck(socketCheck(socket))).toBe(socket);
      expect(canConnectSockets(socket, socket)).toBe(true);
    }
    expect(canConnectSockets("text", "number")).toBe(false);
    expect(connectionProblemForChecks(socketCheck("text"), socketCheck("number"))).toEqual({
      kind: "wrong-type",
      wanted: "number",
      offered: "text",
    });
    expect(connectionProblemForChecks(null, socketCheck("number"))).toBeNull();
  });

  it("searches blocks in English and Persian with normalized characters", () => {
    const textFor = (block: (typeof CORE_BLOCKS)[number]) =>
      catalogTexts[block.type] ?? { name: "", description: "" };
    expect(searchBlocks(CORE_BLOCKS, "send message", textFor)[0]?.type).toBe("send_message");
    expect(searchBlocks(CORE_BLOCKS, "NUMBER", textFor).length).toBeGreaterThan(0);
    expect(normalizeSearchText("  پيام  ")).toBe("پیام");
    expect(normalizeSearchText("پیام")).toBe("پیام");
    expect(normalizeSearchText("می‌سازم")).toBe("می سازم");
  });
});
