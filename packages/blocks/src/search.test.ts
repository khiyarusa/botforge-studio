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
      "event_button",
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
