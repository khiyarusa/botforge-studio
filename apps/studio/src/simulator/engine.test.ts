import { describe, expect, it } from "vitest";

import type { ProjectIr } from "../ir/types";
import { templateIr } from "../templates";
import { createScenario, createScenarioStep, runScenario } from "./scenario";
import { findMatchingEvents, runSimulation, type SimulatorState } from "./engine";

function project(blocks: ProjectIr["blocks"]): ProjectIr {
  return { irVersion: 1, projectId: "sim-project", name: "Sim bot", blocks };
}

const welcomeBot = project([
  {
    id: "evt",
    type: "event_command",
    fields: { command: "/start" },
    next: "send",
  },
  { id: "send", type: "send_message", inputs: { text: "txt" } },
  { id: "txt", type: "text_literal", fields: { value: "Hello!" } },
]);

describe("simulator engine", () => {
  it("runs a command event, records steps and replies without a real token", () => {
    const result = runSimulation(welcomeBot, { text: "/start" });
    expect(result.matchedEvent).toBe(true);
    expect(result.steps.map((step) => step.blockId)).toEqual(["evt", "txt", "send"]);
    expect(result.userMessage.text).toBe("/start");
    expect(result.newMessages).toHaveLength(1);
    expect(result.newMessages[0]).toMatchObject({ sender: "bot", text: "Hello!" });
    expect(result.finalState.messages.map((message) => message.sender)).toEqual(["user", "bot"]);
  });

  it("explains unmatched messages and does not invent replies", () => {
    const result = runSimulation(welcomeBot, { text: "/unknown" });
    expect(result.matchedEvent).toBe(false);
    expect(result.steps).toEqual([]);
    expect(result.newMessages).toEqual([]);
    expect(findMatchingEvents(welcomeBot, { text: "/start" })).toHaveLength(1);
  });

  it("persists live variables and uses them across messages", () => {
    const bot = project([
      {
        id: "evt-peer",
        type: "event_command",
        fields: { command: "/score" },
        next: "set",
      },
      {
        id: "set",
        type: "number_set",
        fields: { name: "score" },
        inputs: { value: "sum" },
      },
      {
        id: "sum",
        type: "math_add",
        inputs: { a: "two", b: "three" },
      },
      { id: "two", type: "number_literal", fields: { value: 2 } },
      { id: "three", type: "number_literal", fields: { value: 3 } },
    ]);
    const first = runSimulation(bot, { text: "/score" });
    expect(first.matchedEvent).toBe(true);
    expect(first.finalState.variables).toEqual({ score: 5 });
    expect(first.steps.find((step) => step.blockId === "set")?.variable).toEqual({
      name: "score",
      value: 5,
    });

    const botWithGet = project([
      ...bot.blocks,
      {
        id: "evt-add",
        type: "event_command",
        fields: { command: "/add" },
        next: "set2",
      },
      {
        id: "set2",
        type: "number_set",
        fields: { name: "score" },
        inputs: { value: "plus" },
      },
      { id: "plus", type: "math_add", inputs: { a: "get", b: "ten" } },
      { id: "get", type: "number_get", fields: { name: "score" } },
      { id: "ten", type: "number_literal", fields: { value: 10 } },
    ]);
    const second = runSimulation(botWithGet, { text: "/add" }, { previousState: first.finalState });
    expect(second.finalState.variables.score).toBe(15);
  });

  it("simulates fake user, admin checks and text joins", () => {
    const bot = project([
      {
        id: "evt",
        type: "event_command",
        fields: { command: "/name" },
        next: "send",
      },
      { id: "send", type: "send_message", inputs: { text: "join" } },
      { id: "join", type: "text_join", inputs: { a: "hello", b: "name" } },
      { id: "hello", type: "text_literal", fields: { value: "Hi " } },
      { id: "name", type: "user_name", inputs: { user: "sender" } },
      { id: "sender", type: "user_sender" },
    ]);
    const named = runSimulation(bot, { text: "/name" }, { fakeUserName: "Sara" });
    expect(named.newMessages[0]?.text).toBe("Hi Sara");

    const adminBot = project([
      {
        id: "evt",
        type: "event_command",
        fields: { command: "/admin" },
        next: "if",
      },
      {
        id: "if",
        type: "logic_if",
        inputs: { condition: "is-admin" },
        statements: { do: "send" },
      },
      {
        id: "is-admin",
        type: "user_is_admin",
        inputs: { user: "sender" },
      },
      { id: "sender", type: "user_sender" },
      { id: "send", type: "send_message", inputs: { text: "yes" } },
      { id: "yes", type: "text_literal", fields: { value: "Admin!" } },
    ]);
    const normal = runSimulation(adminBot, { text: "/admin" });
    expect(normal.newMessages).toEqual([]);
    const admin = runSimulation(adminBot, { text: "/admin" }, { groupMode: true, admin: true });
    expect(admin.newMessages[0]?.text).toBe("Admin!");
  });

  it("replies to incoming messages and echoes their text", () => {
    const bot = project([
      { id: "evt", type: "event_message", next: "reply" },
      {
        id: "reply",
        type: "reply_to_message",
        inputs: { message: "incoming", text: "text" },
      },
      { id: "incoming", type: "received_message" },
      { id: "text", type: "message_text", inputs: { message: "incoming" } },
    ]);
    const result = runSimulation(bot, { text: "ping" });
    expect(result.matchedEvent).toBe(true);
    expect(result.newMessages[0]?.text).toBe("ping");
    expect(result.newMessages[0]?.replyTo).toBe(result.userMessage.id);
  });

  it("simulates buttons and triggers event_button blocks", () => {
    const bot = project([
      {
        id: "evt-menu",
        type: "event_command",
        fields: { command: "/menu" },
        next: "menu",
      },
      {
        id: "menu",
        type: "send_buttons",
        inputs: { text: "choose" },
        fields: { button1: "Yes", button2: "No" },
      },
      { id: "choose", type: "text_literal", fields: { value: "Pick one" } },
      {
        id: "evt-button",
        type: "event_button",
        fields: { payload: "Yes" },
        next: "yes",
      },
      { id: "yes", type: "send_message", inputs: { text: "picked" } },
      { id: "picked", type: "text_literal", fields: { value: "You picked yes" } },
    ]);
    const menu = runSimulation(bot, { text: "/menu" });
    expect(menu.newMessages[0]?.buttons).toEqual([
      { text: "Yes", payload: "Yes" },
      { text: "No", payload: "No" },
    ]);

    const clicked = runSimulation(
      bot,
      { text: "Yes", button: { text: "Yes", payload: "Yes" } },
      { previousState: menu.finalState },
    );
    expect(clicked.matchedEvent).toBe(true);
    expect(clicked.newMessages[0]?.text).toBe("You picked yes");
  });

  it("evaluates comparisons, logic, lists and tables", () => {
    const bot = project([
      {
        id: "evt",
        type: "event_command",
        fields: { command: "/run" },
        next: "save",
      },
      {
        id: "if",
        type: "logic_if",
        inputs: { condition: "compare" },
        statements: { do: "count-set" },
      },
      {
        id: "save",
        type: "table_save",
        inputs: { row: "row" },
      },
      { id: "row", type: "table_row", inputs: { key: "key", value: "value" } },
      { id: "key", type: "text_literal", fields: { value: "color" } },
      { id: "value", type: "text_literal", fields: { value: "blue" } },
      {
        id: "compare",
        type: "logic_compare_number",
        fields: { operator: ">" },
        inputs: { a: "three", b: "two" },
      },
      { id: "three", type: "number_literal", fields: { value: 3 } },
      { id: "two", type: "number_literal", fields: { value: 2 } },
      {
        id: "count-set",
        type: "number_set",
        fields: { name: "count" },
        inputs: { value: "length" },
      },
      { id: "length", type: "list_length", inputs: { list: "list" } },
      { id: "list", type: "list_create", inputs: { first: "a", second: "b" } },
      { id: "a", type: "text_literal", fields: { value: "x" } },
      { id: "b", type: "text_literal", fields: { value: "y" } },
    ]);
    // Connect the event to the if block; table_save stays after the if.
    const withIf = project(
      bot.blocks.map((block) => (block.id === "evt" ? { ...block, next: "if" } : block)),
    );
    const run = runSimulation(withIf, { text: "/run" });
    // if.next is missing, so connect it for the full path.
    const fixed = project(
      withIf.blocks.map((block) => (block.id === "if" ? { ...block, next: "save" } : block)),
    );
    const full = runSimulation(fixed, { text: "/run" });
    expect(run.steps.length).toBeGreaterThan(0);
    expect(full.finalState.variables.count).toBe(2);
    expect(full.finalState.tables).toEqual({ color: "blue" });
  });

  it("guards against cyclic next chains without hanging", () => {
    const cyclic = project([
      {
        id: "evt",
        type: "event_command",
        fields: { command: "/loop" },
        next: "send",
      },
      { id: "send", type: "send_message", inputs: { text: "txt" }, next: "send" },
      { id: "txt", type: "text_literal", fields: { value: "Loop" } },
    ]);
    const result = runSimulation(cyclic, { text: "/loop" });
    expect(result.steps.length).toBeGreaterThan(0);
    expect(result.steps.length).toBeLessThan(50);
  });

  it("keeps messages and variables in previous state", () => {
    const state: SimulatorState = {
      messages: [],
      variables: { score: 7 },
      tables: {},
      data: {},
      game: {
        wallets: {},
        inventory: {},
        claims: [],
        orders: [],
        nextOrderId: 1,
        lastPurchaseOk: false,
      },
      scene: { background: "#fff8f2", sprites: {}, score: 0 },
      service: { ok: false, status: 0, response: "", error: "", rssLatest: "", requests: 0 },
      nextMessageId: 1,
      virtualNow: 0,
      lastError: "",
      updatesCount: 0,
      errorsCount: 0,
    };
    const result = runSimulation(welcomeBot, { text: "/start" }, { previousState: state });
    expect(result.finalState.variables.score).toBe(7);
    expect(state.messages).toHaveLength(0);
    expect(result.finalState.messages).toHaveLength(2);
  });
});

describe("scenario runner", () => {
  it("passes when the bot replies with the expected text, case-insensitively", () => {
    const scenario = {
      id: "s1",
      name: "Greeting",
      steps: [{ id: "st1", input: "/start", expect: "hello" }],
    };
    const result = runScenario(welcomeBot, scenario);
    expect(result.passed).toBe(true);
    expect(result.steps[0]).toMatchObject({
      passed: true,
      actual: ["Hello!"],
    });
  });

  it("fails with the actual reply when the expectation does not match", () => {
    const scenario = {
      id: "s2",
      name: "Wrong greeting",
      steps: [{ id: "st1", input: "/start", expect: "Goodbye" }],
    };
    const result = runScenario(welcomeBot, scenario);
    expect(result.passed).toBe(false);
    expect(result.steps[0]?.passed).toBe(false);
    expect(result.steps[0]?.actual).toEqual(["Hello!"]);
  });

  it("reports empty steps and empty scenarios as failures", () => {
    const scenario = createScenario("First test");
    expect(scenario.steps).toHaveLength(1);
    scenario.steps[0] = { ...scenario.steps[0]!, input: "", expect: "" };
    const result = runScenario(welcomeBot, scenario);
    expect(result.passed).toBe(false);
    expect(result.steps[0]?.passed).toBe(false);

    const empty = runScenario(welcomeBot, {
      id: "s3",
      name: "Nothing",
      steps: [],
    });
    expect(empty.passed).toBe(false);
  });

  it("keeps state between scenario steps", () => {
    const bot = project([
      {
        id: "evt-set",
        type: "event_command",
        fields: { command: "/set" },
        next: "set",
      },
      {
        id: "set",
        type: "number_set",
        fields: { name: "score" },
        inputs: { value: "five" },
      },
      { id: "five", type: "number_literal", fields: { value: 5 } },
      {
        id: "evt-add",
        type: "event_command",
        fields: { command: "/add" },
        next: "set2",
      },
      {
        id: "set2",
        type: "number_set",
        fields: { name: "score" },
        inputs: { value: "sum" },
      },
      { id: "sum", type: "math_add", inputs: { a: "get", b: "three" } },
      { id: "get", type: "number_get", fields: { name: "score" } },
      { id: "three", type: "number_literal", fields: { value: 3 } },
      {
        id: "evt-show",
        type: "event_command",
        fields: { command: "/show" },
        next: "if",
      },
      {
        id: "if",
        type: "logic_if",
        inputs: { condition: "equals" },
        statements: { do: "send" },
      },
      {
        id: "equals",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "final", b: "eight" },
      },
      { id: "final", type: "number_get", fields: { name: "score" } },
      { id: "eight", type: "number_literal", fields: { value: 8 } },
      { id: "send", type: "send_message", inputs: { text: "ok" } },
      { id: "ok", type: "text_literal", fields: { value: "Eight!" } },
    ]);
    const scenario = {
      id: "s4",
      name: "Math",
      steps: [
        { id: "a", input: "/set", expect: "Never shown" },
        { id: "b", input: "/add", expect: "Never shown" },
        { id: "c", input: "/show", expect: "Eight!" },
      ],
    };
    // First two steps have no visible reply, so expect failure there but state still updates.
    const result = runScenario(bot, scenario);
    expect(result.steps[0]?.passed).toBe(false);
    expect(result.steps[1]?.passed).toBe(false);
    expect(result.steps[2]?.passed).toBe(true);
    expect(createScenarioStep().input).toBe("");
  });

  it("simulates stage 07 events, channel queue, broadcasts and moderation", () => {
    const bot = project([
      { id: "evt-queue", type: "event_command", fields: { command: "/queue" }, next: "queue" },
      {
        id: "queue",
        type: "queue_post",
        inputs: { channel: "queue-channel", text: "queue-text" },
      },
      { id: "queue-channel", type: "text_literal", fields: { value: "@channel" } },
      { id: "queue-text", type: "text_literal", fields: { value: "Queued hello" } },
      {
        id: "evt-approve",
        type: "event_command",
        fields: { command: "/approve" },
        next: "approve",
      },
      { id: "approve", type: "approve_post", inputs: { key: "approve-key" } },
      { id: "approve-key", type: "text_literal", fields: { value: "queue:1" } },
      { id: "evt-stats", type: "event_command", fields: { command: "/stats" }, next: "stats" },
      { id: "stats", type: "send_message", inputs: { text: "stats-text" } },
      { id: "stats-text", type: "content_stats" },
      { id: "evt-sub", type: "event_command", fields: { command: "/sub" }, next: "subscribe" },
      { id: "subscribe", type: "subscribe_user" },
      { id: "evt-cast", type: "event_command", fields: { command: "/cast" }, next: "cast" },
      { id: "cast", type: "broadcast_message", inputs: { text: "cast-text" } },
      { id: "cast-text", type: "text_literal", fields: { value: "Hi everyone" } },
      { id: "evt-ban", type: "event_command", fields: { command: "/ban" }, next: "ban" },
      { id: "ban", type: "ban_user", inputs: { user: "ban-user", reason: "ban-reason" } },
      { id: "ban-user", type: "user_sender" },
      { id: "ban-reason", type: "text_literal", fields: { value: "Rules" } },
      { id: "evt-photo", type: "event_photo", next: "photo-reply" },
      { id: "photo-reply", type: "send_message", inputs: { text: "photo-text" } },
      { id: "photo-text", type: "text_literal", fields: { value: "Nice photo!" } },
      { id: "evt-schedule", type: "event_schedule", fields: { every: "day" }, next: "schedule" },
      {
        id: "schedule",
        type: "schedule_post",
        fields: { when: "09:00" },
        inputs: { channel: "sched-channel", text: "sched-text" },
      },
      { id: "sched-channel", type: "text_literal", fields: { value: "@channel" } },
      { id: "sched-text", type: "text_literal", fields: { value: "Daily post" } },
      { id: "evt-check", type: "event_command", fields: { command: "/check" }, next: "check-if" },
      {
        id: "check-if",
        type: "logic_if",
        inputs: { condition: "contains" },
        statements: { do: "check-send" },
      },
      {
        id: "contains",
        type: "text_contains",
        inputs: { text: "haystack", fragment: "needle" },
      },
      { id: "haystack", type: "text_literal", fields: { value: "Hello world" } },
      { id: "needle", type: "text_literal", fields: { value: "world" } },
      { id: "check-send", type: "send_message", inputs: { text: "check-text" } },
      { id: "check-text", type: "text_literal", fields: { value: "Contains it!" } },
    ]);

    const steps = [
      "/queue",
      "/stats",
      "/approve",
      "/sub",
      "/cast",
      "/ban",
      "/check",
      "[photo]",
      "[schedule:day]",
    ];
    const results = [];
    let state = undefined;
    for (const input of steps) {
      const result = runSimulation(bot, { text: input }, { previousState: state });
      results.push(result);
      state = result.finalState;
    }

    expect(results[0]?.finalState.tables["queue:1"]).toBe("@channel\nQueued hello");
    expect(results[1]?.newMessages[0]?.text).toBe("queued=1, scheduled=0, subscribers=0");
    expect(results[2]?.newMessages[0]?.text).toContain("Queued hello");
    expect(results[2]?.finalState.tables["queue:1"]).toBeUndefined();
    expect(results[3]?.finalState.tables["subscriber:1001"]).toBe("Mina");
    expect(results[4]?.newMessages[0]?.text).toBe("Hi everyone");
    expect(results[5]?.newMessages[0]?.text).toContain("Banned Mina: Rules");
    expect(results[6]?.newMessages[0]?.text).toBe("Contains it!");
    expect(results[7]?.newMessages[0]?.text).toBe("Nice photo!");
    expect(results[7]?.matchedEvent).toBe(true);
    expect(results[8]?.finalState.tables["schedule:09:00"]).toBe("@channel\nDaily post");
    expect(results[8]?.matchedEvent).toBe(true);
  });

  it("simulates database blocks with save, update, count, sort, rank, delete and clear", () => {
    const bot = project([
      { id: "evt-set", type: "event_command", fields: { command: "/set" }, next: "set" },
      {
        id: "set",
        type: "db_set",
        inputs: { key: "p1", value: "mina", number: "ten" },
      },
      { id: "p1", type: "text_literal", fields: { value: "p1" } },
      { id: "mina", type: "text_literal", fields: { value: "Mina" } },
      { id: "ten", type: "number_literal", fields: { value: 10 } },
      { id: "evt-set2", type: "event_command", fields: { command: "/set2" }, next: "set2" },
      {
        id: "set2",
        type: "db_set",
        inputs: { key: "p2", value: "ali", number: "twenty" },
      },
      { id: "p2", type: "text_literal", fields: { value: "p2" } },
      { id: "ali", type: "text_literal", fields: { value: "Ali" } },
      { id: "twenty", type: "number_literal", fields: { value: 20 } },
      { id: "evt-update", type: "event_command", fields: { command: "/update" }, next: "update" },
      {
        id: "update",
        type: "db_update",
        inputs: { key: "p1", value: "mina2", number: "thirty" },
      },
      { id: "mina2", type: "text_literal", fields: { value: "Mina 2" } },
      { id: "thirty", type: "number_literal", fields: { value: 30 } },
      { id: "evt-get", type: "event_command", fields: { command: "/get" }, next: "get" },
      { id: "get", type: "send_message", inputs: { text: "get-text" } },
      { id: "get-text", type: "db_get", inputs: { key: "p1" } },
      { id: "evt-rank", type: "event_command", fields: { command: "/rank" }, next: "rank" },
      { id: "rank", type: "send_message", inputs: { text: "rank-text" } },
      { id: "rank-text", type: "text_literal", fields: { value: "ranked" } },
      { id: "evt-delete", type: "event_command", fields: { command: "/delete" }, next: "delete" },
      { id: "delete", type: "db_delete", inputs: { key: "p2" } },
      { id: "evt-clear", type: "event_command", fields: { command: "/clear" }, next: "clear" },
      { id: "clear", type: "db_clear" },
    ]);
    let state: SimulatorState | undefined;
    let result = runSimulation(bot, { text: "/set" });
    expect(result.finalState.data.p1).toEqual({ value: "Mina", number: 10 });
    state = result.finalState;
    result = runSimulation(bot, { text: "/set2" }, { previousState: state });
    state = result.finalState;
    expect(Object.keys(result.finalState.data)).toEqual(["p1", "p2"]);
    result = runSimulation(bot, { text: "/update" }, { previousState: state });
    state = result.finalState;
    expect(result.finalState.data.p1).toEqual({ value: "Mina 2", number: 30 });
    result = runSimulation(bot, { text: "/get" }, { previousState: state });
    expect(result.newMessages[0]?.text).toBe("Mina 2");
    const query = project([
      { id: "evt-count", type: "event_command", fields: { command: "/count" }, next: "count-if" },
      {
        id: "count-if",
        type: "logic_if",
        inputs: { condition: "count-check" },
        statements: { do: "count-send" },
      },
      {
        id: "count-check",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "count-value", b: "two" },
      },
      { id: "count-value", type: "db_count" },
      { id: "two", type: "number_literal", fields: { value: 2 } },
      { id: "count-send", type: "send_message", inputs: { text: "count-text" } },
      { id: "count-text", type: "text_literal", fields: { value: "Two rows" } },
      { id: "evt-sort", type: "event_command", fields: { command: "/sort" }, next: "sort-if" },
      {
        id: "sort-if",
        type: "logic_if",
        inputs: { condition: "sort-check" },
        statements: { do: "sort-send" },
      },
      {
        id: "sort-check",
        type: "logic_compare_number",
        fields: { operator: "=" },
        inputs: { a: "rank-value", b: "one" },
      },
      { id: "rank-value", type: "db_rank", inputs: { key: "rank-key" } },
      { id: "rank-key", type: "text_literal", fields: { value: "p1" } },
      { id: "one", type: "number_literal", fields: { value: 1 } },
      { id: "sort-send", type: "send_message", inputs: { text: "sort-text" } },
      { id: "sort-text", type: "text_literal", fields: { value: "Top rank" } },
    ]);
    const countResult = runSimulation(
      query,
      { text: "/count" },
      { previousState: result.finalState },
    );
    expect(countResult.newMessages[0]?.text).toBe("Two rows");
    const rankResult = runSimulation(
      query,
      { text: "/sort" },
      { previousState: countResult.finalState },
    );
    expect(rankResult.newMessages[0]?.text).toBe("Top rank");
    state = rankResult.finalState;
    result = runSimulation(bot, { text: "/delete" }, { previousState: state });
    expect(result.finalState.data.p2).toBeUndefined();
    result = runSimulation(bot, { text: "/clear" }, { previousState: result.finalState });
    expect(result.finalState.data).toEqual({});
  });

  it("simulates the quiz game economy, daily reward, inventory and leaderboard safely", () => {
    const quiz = templateIr("quiz-game");
    expect(quiz).not.toBeNull();
    const click = (text: string) => ({ text, button: { text, payload: text } });
    let result = runSimulation(quiz!, { text: "/start" });
    expect(result.newMessages[0]?.buttons?.map((button) => button.text)).toEqual(["4", "5"]);
    let state = result.finalState;
    result = runSimulation(quiz!, click("4"), { previousState: state });
    expect(result.finalState.game.wallets["1001"]).toEqual({ coins: 10, xp: 50, lives: 3 });
    expect(result.newMessages[0]?.text).toContain("Correct!");
    state = result.finalState;
    // Replaying the same quiz claim gives XP again but never doubles the coins.
    result = runSimulation(quiz!, { text: "/start" }, { previousState: state });
    state = result.finalState;
    result = runSimulation(quiz!, click("4"), { previousState: state });
    expect(result.finalState.game.wallets["1001"]?.coins).toBe(10);
    expect(result.finalState.game.wallets["1001"]?.xp).toBe(100);
    state = result.finalState;
    result = runSimulation(quiz!, { text: "/daily" }, { previousState: state });
    state = result.finalState;
    result = runSimulation(quiz!, { text: "/daily" }, { previousState: state });
    expect(result.finalState.game.wallets["1001"]?.coins).toBe(30);
    state = result.finalState;
    result = runSimulation(quiz!, { text: "/rank" }, { previousState: state });
    expect(result.newMessages[0]?.text).toBe("Your rank: 1");
    state = result.finalState;
    result = runSimulation(quiz!, { text: "/status" }, { previousState: state });
    expect(result.newMessages[0]?.text).toBe("Coins: 30");
    state = result.finalState;
    result = runSimulation(quiz!, { text: "/hit" }, { previousState: state });
    expect(result.newMessages[0]?.text).toBe("Lives left: 2");
    expect(result.finalState.game.wallets["1001"]?.lives).toBe(2);
  });

  it("simulates the shop store with atomic purchases, bag, payment status and sales report", () => {
    const shop = templateIr("shop-store");
    expect(shop).not.toBeNull();
    const click = (text: string) => ({ text, button: { text, payload: text } });
    let result = runSimulation(shop!, { text: "/daily" });
    let state = result.finalState;
    result = runSimulation(shop!, { text: "/daily" }, { previousState: state });
    expect(result.finalState.game.wallets["1001"]?.coins).toBe(100);
    state = result.finalState;
    result = runSimulation(shop!, { text: "/mission" }, { previousState: state });
    expect(result.finalState.game.wallets["1001"]?.coins).toBe(120);
    state = result.finalState;

    result = runSimulation(shop!, { text: "/shop" }, { previousState: state });
    state = result.finalState;
    result = runSimulation(shop!, click("Apple (10)"), { previousState: state });
    expect(result.newMessages[0]?.text).toContain("Apple");
    expect(result.finalState.game.wallets["1001"]?.coins).toBe(110);
    expect(result.finalState.game.inventory["1001"]?.Apple).toBe(1);
    state = result.finalState;

    result = runSimulation(shop!, { text: "/bag" }, { previousState: state });
    expect(result.newMessages[0]?.text).toBe("Apples in bag: 1");
    state = result.finalState;
    result = runSimulation(shop!, { text: "/use" }, { previousState: state });
    state = result.finalState;
    result = runSimulation(shop!, { text: "/bag" }, { previousState: state });
    expect(result.newMessages[0]?.text).toBe("Apples in bag: 0");
    state = result.finalState;

    result = runSimulation(shop!, { text: "/pay" }, { previousState: state });
    state = result.finalState;
    result = runSimulation(shop!, { text: "/status" }, { previousState: state });
    expect(result.newMessages[0]?.text).toBe("Payment: paid");
    state = result.finalState;
    result = runSimulation(shop!, { text: "/sales" }, { previousState: state });
    expect(result.newMessages[0]?.text).toBe("orders=1, revenue=10, paid=1");
    state = result.finalState;

    // A purchase the player cannot afford must not go negative or add inventory.
    result = runSimulation(shop!, { text: "/shop" }, { previousState: state });
    state = result.finalState;
    result = runSimulation(shop!, click("Potion (25)"), { previousState: state });
    expect(result.finalState.game.wallets["1001"]?.coins).toBe(85);
    state = result.finalState;
    // Drain coins with purchases and then try a purchase that fails atomically.
    for (let index = 0; index < 3; index += 1) {
      result = runSimulation(shop!, { text: "/shop" }, { previousState: state });
      state = result.finalState;
      result = runSimulation(shop!, click("Potion (25)"), { previousState: state });
      state = result.finalState;
    }
    expect(state.game.wallets["1001"]?.coins).toBe(10);
    result = runSimulation(shop!, { text: "/shop" }, { previousState: state });
    state = result.finalState;
    result = runSimulation(shop!, click("Potion (25)"), { previousState: state });
    expect(result.finalState.game.wallets["1001"]?.coins).toBe(10);
    expect(result.finalState.game.inventory["1001"]?.Potion).toBe(4);
    expect(result.newMessages[0]?.text).toBe("Not enough coins for Potion.");
  });

  it("simulates AI chat, summary, translation and classification locally", () => {
    const assistant = templateIr("ai-assistant");
    expect(assistant).not.toBeNull();
    const ask = runSimulation(assistant!, { text: "/ask hello" });
    expect(ask.newMessages[0]?.text).toBe("AI reply: /ask hello");
    expect(ask.finalState.service.ok).toBe(true);
    expect(ask.finalState.service.status).toBe(200);
    const summarize = runSimulation(assistant!, { text: "/summary one two three" });
    expect(summarize.newMessages[0]?.text).toBe("Summary: /summary one two three");
    const translate = runSimulation(assistant!, { text: "/translate hello" });
    expect(translate.newMessages[0]?.text).toContain("[Persian]");
    const classify = runSimulation(assistant!, { text: "/classify nice work" });
    expect(classify.newMessages[0]?.text).toBe("positive");
  });

  it("keeps the bot calm when an AI or API service is offline", () => {
    const assistant = templateIr("ai-assistant");
    expect(assistant).not.toBeNull();
    const offlineAi = runSimulation(assistant!, { text: "/ask [offline]" });
    expect(offlineAi.finalState.service.ok).toBe(false);
    expect(offlineAi.newMessages[0]?.text).toContain("AI is unavailable right now.");
    expect(offlineAi.newMessages[0]?.text).toContain("Could not reach the AI service");

    const hub = templateIr("api-hub");
    expect(hub).not.toBeNull();
    const weather = runSimulation(hub!, { text: "/weather" });
    expect(weather.finalState.service.ok).toBe(true);
    expect(weather.newMessages[0]?.text).toContain("open-meteo.com");
    const news = runSimulation(hub!, { text: "/news" });
    expect(news.finalState.service.rssLatest).toContain("feeds.bbci.co.uk");
    expect(news.newMessages[0]?.text).toContain("feeds.bbci.co.uk");
    const email = runSimulation(hub!, { text: "/subscribe" });
    expect(email.newMessages[0]?.text).toBe("Email sent.");
    const offlineWebhook = runSimulation(hub!, { text: "/notify [offline]" });
    expect(offlineWebhook.finalState.service.ok).toBe(false);
    expect(offlineWebhook.newMessages[0]?.text).toContain("Webhook could not be sent.");
    expect(offlineWebhook.newMessages[0]?.text).toContain("Could not reach the service");
  });

  it("simulates Discord, JSON automation and the 2D sprite pack safely", () => {
    const discord = templateIr("discord-alerts");
    expect(discord).not.toBeNull();
    const notify = runSimulation(discord!, { text: "/notify" });
    expect(notify.finalState.service.ok).toBe(true);
    expect(notify.finalState.service.response).toBe("Discord message sent.");
    expect(notify.newMessages[0]?.text).toBe("Discord message sent.");

    const missing = runSimulation(
      {
        irVersion: 1,
        projectId: "discord-missing",
        name: "Discord missing",
        blocks: [
          { id: "evt", type: "event_command", fields: { command: "/x" }, next: "hook" },
          {
            id: "hook",
            type: "discord_webhook",
            fields: { webhook_env: "MISSING_DISCORD_URL" },
            inputs: { text: "lit" },
            next: "check",
          },
          { id: "lit", type: "text_literal", fields: { value: "Hello" } },
          {
            id: "check",
            type: "logic_if",
            inputs: { condition: "notok" },
            statements: { do: "fail" },
          },
          { id: "notok", type: "logic_not", inputs: { value: "ok" } },
          { id: "ok", type: "api_ok" },
          { id: "fail", type: "send_message", inputs: { text: "err" } },
          { id: "err", type: "text_join", inputs: { a: "prefix", b: "api-err" } },
          { id: "prefix", type: "text_literal", fields: { value: "Discord error: " } },
          { id: "api-err", type: "api_error" },
        ],
      },
      { text: "/x" },
    );
    expect(missing.finalState.service.ok).toBe(false);
    expect(missing.newMessages[0]?.text).toContain("Discord webhook is not configured");

    const automation = templateIr("automation-demo");
    expect(automation).not.toBeNull();
    expect(runSimulation(automation!, { text: "/read" }).newMessages[0]?.text).toBe("Name: Mina");
    expect(runSimulation(automation!, { text: "/make" }).newMessages[0]?.text).toBe(
      '{"reply":"Hello from blocks"}',
    );

    const game = templateIr("game2d-demo");
    expect(game).not.toBeNull();
    const played = runSimulation(game!, { text: "/play" });
    expect(played.finalState.scene.background).toBe("#10162a");
    expect(played.finalState.scene.score).toBe(1);
    expect(played.finalState.scene.sprites.hero).toEqual({ x: 10, y: 0, width: 10, height: 10 });
    expect(played.finalState.scene.sprites.coin).toEqual({ x: 8, y: 0, width: 10, height: 10 });
    expect(played.newMessages.map((message) => message.text)).toEqual(["Score: 1", "Hero x: 10"]);
  });

  it("runs the mini app template, validates web_app_data and blocks spoofed text or unsafe URLs", () => {
    const miniApp = templateIr("mini-app-game");
    expect(miniApp).not.toBeNull();

    const opened = runSimulation(miniApp!, { text: "/play" });
    expect(opened.matchedEvent).toBe(true);
    expect(opened.newMessages[0]?.text).toBe("Tap the coin inside Telegram and send your score!");
    expect(opened.newMessages[0]?.buttons?.[0]).toMatchObject({
      text: "Play Coin dash",
      webApp: true,
      webAppUrl: "https://example.com/botforge-miniapp/index.html",
      payload: "https://example.com/botforge-miniapp/index.html",
    });

    const spoofed = runSimulation(miniApp!, { text: "[mini_app]" });
    expect(spoofed.matchedEvent).toBe(false);
    expect(spoofed.newMessages).toEqual([]);

    const valid = runSimulation(miniApp!, {
      text: "[mini_app]",
      miniAppData: JSON.stringify({ v: 1, game: "tap", score: 42, duration: 15 }),
    });
    expect(valid.matchedEvent).toBe(true);
    expect(valid.newMessages.map((message) => message.text)).toEqual(["Score received: 42"]);

    const outOfRange = runSimulation(miniApp!, {
      text: "[mini_app]",
      miniAppData: JSON.stringify({ v: 1, game: "tap", score: 100001, duration: 15 }),
    });
    expect(outOfRange.newMessages.map((message) => message.text)).toEqual(["Score received: 0"]);

    const oversized = runSimulation(miniApp!, {
      text: "[mini_app]",
      miniAppData: "x".repeat(3000),
    });
    expect(oversized.newMessages.map((message) => message.text)).toEqual(["Score received: 0"]);

    const unsafe = JSON.parse(JSON.stringify(miniApp)) as ProjectIr;
    const urlBlock = unsafe.blocks.find(
      (block) =>
        block.type === "text_literal" &&
        block.fields?.value === "https://example.com/botforge-miniapp/index.html",
    );
    expect(urlBlock).toBeDefined();
    urlBlock!.fields = { value: "javascript:alert(1)" };
    const blocked = runSimulation(unsafe, { text: "/play" });
    expect(blocked.matchedEvent).toBe(true);
    expect(blocked.newMessages).toEqual([]);
  });
});

describe("stage 24 reliability, async, testing and validation blocks", () => {
  it("catches errors with try/catch, sends a fallback reply and records dead letters", () => {
    const bot = project([
      { id: "evt", type: "event_command", fields: { command: "/boom" }, next: "try" },
      {
        id: "try",
        type: "try_catch",
        statements: { try: "assert", catch: "fallback" },
        next: "after",
      },
      {
        id: "assert",
        type: "assert_condition",
        fields: { label: "order check" },
        inputs: { condition: "no" },
      },
      { id: "no", type: "boolean_literal", fields: { value: "false" } },
      { id: "fallback", type: "fallback_reply", inputs: { text: "sorry" }, next: "dead" },
      { id: "sorry", type: "text_literal", fields: { value: "Sorry, try again." } },
      {
        id: "dead",
        type: "dead_letter",
        inputs: { payload: "payload", reason: "reason" },
      },
      { id: "payload", type: "text_literal", fields: { value: "order-42" } },
      { id: "reason", type: "text_literal", fields: { value: "order check failed" } },
      { id: "after", type: "send_message", inputs: { text: "done" } },
      { id: "done", type: "text_literal", fields: { value: "Finished." } },
    ]);
    const result = runSimulation(bot, { text: "/boom" });
    expect(result.errors).toEqual([]);
    expect(result.newMessages.map((message) => message.text)).toEqual([
      "Sorry, try again.",
      "Finished.",
    ]);
    expect(result.finalState.lastError).toBe("");
    expect(result.finalState.tables["dead_letter:1"]).toBe("order-42|order check failed");
  });

  it("retries with exponential backoff using virtual time and surfaces final failures", () => {
    const bot = project([
      { id: "evt", type: "event_command", fields: { command: "/retry" }, next: "retry" },
      {
        id: "retry",
        type: "retry_backoff",
        fields: { attempts: 3, base_ms: 10 },
        statements: { do: "inc" },
        next: "send",
      },
      {
        id: "inc",
        type: "number_set",
        fields: { name: "count" },
        inputs: { value: "plus" },
        next: "assert",
      },
      { id: "plus", type: "math_add", inputs: { a: "get1", b: "one" } },
      { id: "get1", type: "number_get", fields: { name: "count" } },
      { id: "one", type: "number_literal", fields: { value: 1 } },
      {
        id: "assert",
        type: "assert_condition",
        fields: { label: "enough tries" },
        inputs: { condition: "cmp" },
      },
      {
        id: "cmp",
        type: "logic_compare_number",
        fields: { operator: ">" },
        inputs: { a: "get2", b: "one2" },
      },
      { id: "get2", type: "number_get", fields: { name: "count" } },
      { id: "one2", type: "number_literal", fields: { value: 1 } },
      { id: "send", type: "send_message", inputs: { text: "ok" } },
      { id: "ok", type: "text_literal", fields: { value: "Recovered!" } },
    ]);
    const result = runSimulation(bot, { text: "/retry" });
    expect(result.errors).toEqual([]);
    expect(result.finalState.variables.count).toBe(2);
    expect(result.finalState.virtualNow).toBe(10);
    expect(result.newMessages[0]?.text).toBe("Recovered!");

    const failing = project([
      { id: "evt", type: "event_command", fields: { command: "/fail" }, next: "retry" },
      {
        id: "retry",
        type: "retry_backoff",
        fields: { attempts: 2, base_ms: 5 },
        statements: { do: "assert" },
        next: "send",
      },
      {
        id: "assert",
        type: "assert_condition",
        fields: { label: "never" },
        inputs: { condition: "no" },
      },
      { id: "no", type: "boolean_literal", fields: { value: "false" } },
      { id: "send", type: "send_message", inputs: { text: "never" } },
      { id: "never", type: "text_literal", fields: { value: "Never" } },
    ]);
    const failed = runSimulation(failing, { text: "/fail" });
    expect(failed.errors).toEqual(["never failed"]);
    expect(failed.finalState.virtualNow).toBe(5);
    expect(failed.newMessages).toEqual([]);
  });

  it("travels in virtual time for delays, scheduled jobs, rate limits and debounce", () => {
    const bot = project([
      { id: "evt", type: "event_command", fields: { command: "/later" }, next: "delay" },
      { id: "delay", type: "delay_ms", fields: { ms: 100 }, next: "job" },
      {
        id: "job",
        type: "schedule_job",
        inputs: { payload: "payload" },
        fields: { delay_ms: 50 },
        next: "send",
      },
      { id: "payload", type: "text_literal", fields: { value: "digest" } },
      { id: "send", type: "send_message", inputs: { text: "done" } },
      { id: "done", type: "text_literal", fields: { value: "Scheduled." } },
      {
        id: "evt-advance",
        type: "event_command",
        fields: { command: "/advance" },
        next: "advance",
      },
      { id: "advance", type: "delay_ms", fields: { ms: 1001 } },
      { id: "evt-rate", type: "event_command", fields: { command: "/rate" }, next: "rate" },
      {
        id: "rate",
        type: "rate_limit",
        fields: { key: "demo", limit: 2, window_ms: 1000 },
        statements: { do: "allow" },
      },
      { id: "allow", type: "send_message", inputs: { text: "allowed" } },
      { id: "allowed", type: "text_literal", fields: { value: "Allowed" } },
      {
        id: "evt-debounce",
        type: "event_command",
        fields: { command: "/debounce" },
        next: "debounce",
      },
      {
        id: "debounce",
        type: "debounce",
        fields: { key: "tap", window_ms: 500 },
        statements: { do: "allow2" },
      },
      { id: "allow2", type: "send_message", inputs: { text: "allowed2" } },
      { id: "allowed2", type: "text_literal", fields: { value: "Ping" } },
    ]);
    const first = runSimulation(bot, { text: "/later" });
    expect(first.finalState.virtualNow).toBe(100);
    expect(first.finalState.tables["job:1"]).toBe("150|digest");
    expect(first.newMessages[0]?.text).toBe("Scheduled.");

    let state = runSimulation(
      bot,
      { text: "/rate" },
      { previousState: first.finalState },
    ).finalState;
    state = runSimulation(bot, { text: "/rate" }, { previousState: state }).finalState;
    const third = runSimulation(bot, { text: "/rate" }, { previousState: state });
    expect(third.newMessages).toEqual([]);
    state = third.finalState;
    state = runSimulation(bot, { text: "/advance" }, { previousState: state }).finalState;
    expect(state.virtualNow).toBe(1101);
    const afterWindow = runSimulation(bot, { text: "/rate" }, { previousState: state });
    expect(afterWindow.newMessages[0]?.text).toBe("Allowed");
    state = afterWindow.finalState;

    const debounceOne = runSimulation(bot, { text: "/debounce" }, { previousState: state });
    expect(debounceOne.newMessages[0]?.text).toBe("Ping");
    const debounceTwo = runSimulation(
      bot,
      { text: "/debounce" },
      {
        previousState: debounceOne.finalState,
      },
    );
    expect(debounceTwo.newMessages).toEqual([]);
    const advanced = runSimulation(
      bot,
      { text: "/advance" },
      {
        previousState: debounceTwo.finalState,
      },
    );
    const debounceThree = runSimulation(
      bot,
      { text: "/debounce" },
      {
        previousState: advanced.finalState,
      },
    );
    expect(debounceThree.newMessages[0]?.text).toBe("Ping");

    const explicitTime = runSimulation(bot, { text: "/later" }, { virtualTime: 500 });
    expect(explicitTime.finalState.virtualNow).toBe(600);
  });

  it("blocks re-entering a per-user lock", () => {
    const bot = project([
      { id: "evt", type: "event_command", fields: { command: "/lock" }, next: "outer" },
      {
        id: "outer",
        type: "per_user_lock",
        fields: { name: "pay" },
        statements: { do: "inner" },
        next: "send-outer",
      },
      {
        id: "inner",
        type: "per_user_lock",
        fields: { name: "pay" },
        statements: { do: "send-inner" },
      },
      { id: "send-inner", type: "send_message", inputs: { text: "inner" } },
      { id: "inner", type: "text_literal", fields: { value: "Inside" } },
      { id: "send-outer", type: "send_message", inputs: { text: "outer" } },
      { id: "outer", type: "text_literal", fields: { value: "Outer done" } },
    ]);
    // Fix duplicate id by using distinct ids for literal blocks.
    const fixed = project([
      { id: "evt", type: "event_command", fields: { command: "/lock" }, next: "outer" },
      {
        id: "outer",
        type: "per_user_lock",
        fields: { name: "pay" },
        statements: { do: "inner" },
        next: "send-outer",
      },
      {
        id: "inner",
        type: "per_user_lock",
        fields: { name: "pay" },
        statements: { do: "send-inner" },
      },
      { id: "send-inner", type: "send_message", inputs: { text: "txt-inner" } },
      { id: "txt-inner", type: "text_literal", fields: { value: "Inside" } },
      { id: "send-outer", type: "send_message", inputs: { text: "txt-outer" } },
      { id: "txt-outer", type: "text_literal", fields: { value: "Outer done" } },
    ]);
    void bot;
    const result = runSimulation(fixed, { text: "/lock" });
    expect(result.newMessages.map((message) => message.text)).toEqual(["Outer done"]);
    expect(Object.keys(result.finalState.tables).some((key) => key.startsWith("lock:pay:"))).toBe(
      false,
    );
  });

  it("validates regexes, sanitizes text and masks private data", () => {
    const bot = project([
      { id: "evt", type: "event_command", fields: { command: "/check" }, next: "if" },
      {
        id: "if",
        type: "logic_if",
        inputs: { condition: "match" },
        statements: { do: "send" },
      },
      {
        id: "match",
        type: "regex_matches",
        inputs: { text: "digits", pattern: "pattern" },
      },
      { id: "digits", type: "text_literal", fields: { value: "12345" } },
      { id: "pattern", type: "text_literal", fields: { value: "^[0-9]+$" } },
      { id: "send", type: "send_message", inputs: { text: "out" } },
      {
        id: "out",
        type: "text_join",
        inputs: { a: "masked", b: "joined" },
      },
      {
        id: "masked",
        type: "text_mask",
        inputs: { text: "email" },
        fields: { mode: "email" },
      },
      { id: "email", type: "text_literal", fields: { value: "mina@example.com" } },
      {
        id: "joined",
        type: "text_join",
        inputs: { a: "sep", b: "clean" },
      },
      { id: "sep", type: "text_literal", fields: { value: "|" } },
      {
        id: "clean",
        type: "text_sanitize",
        inputs: { text: "dirty" },
        fields: { mode: "strip_html" },
      },
      { id: "dirty", type: "text_literal", fields: { value: " <b>Hi</b> " } },
    ]);
    const result = runSimulation(bot, { text: "/check" });
    expect(result.newMessages[0]?.text).toBe("m***@example.com|Hi");

    const invalid = runSimulation(
      project([
        { id: "evt", type: "event_message", next: "if" },
        {
          id: "if",
          type: "logic_if",
          inputs: { condition: "match" },
          statements: { do: "send" },
        },
        {
          id: "match",
          type: "regex_matches",
          inputs: { text: "sample", pattern: "bad" },
        },
        { id: "sample", type: "text_literal", fields: { value: "abc" } },
        { id: "bad", type: "text_literal", fields: { value: "(" } },
        { id: "send", type: "send_message", inputs: { text: "txt" } },
        { id: "txt", type: "text_literal", fields: { value: "Match" } },
      ]),
      { text: "hello" },
    );
    expect(invalid.newMessages).toEqual([]);
  });
});

describe("stage 26 analytics, backup restore and migration blocks", () => {
  it("tracks privacy-safe events, funnels, DAU and error rate", () => {
    const bot = project([
      { id: "evt", type: "event_command", fields: { command: "/track" }, next: "track" },
      {
        id: "track",
        type: "analytics_track",
        inputs: { event: "event-name" },
        next: "funnel",
      },
      { id: "event-name", type: "text_literal", fields: { value: "order_paid" } },
      {
        id: "funnel",
        type: "analytics_funnel",
        inputs: { step: "step-name" },
        fields: { order: 1 },
        next: "send",
      },
      { id: "step-name", type: "text_literal", fields: { value: "pay" } },
      { id: "send", type: "send_message", inputs: { text: "joined" } },
      { id: "joined", type: "text_join", inputs: { a: "prefix", b: "count-text" } },
      { id: "prefix", type: "text_literal", fields: { value: "Count:" } },
      { id: "count-text", type: "number_to_text", inputs: { number: "count" } },
      {
        id: "count",
        type: "analytics_count",
        inputs: { event: "event-name-2" },
      },
      { id: "event-name-2", type: "text_literal", fields: { value: "order_paid" } },
      { id: "stats-evt", type: "event_command", fields: { command: "/stats" }, next: "if" },
      {
        id: "if",
        type: "logic_if",
        inputs: { condition: "dau-cmp" },
        statements: { do: "send-dau" },
      },
      {
        id: "dau-cmp",
        type: "logic_compare_number",
        fields: { operator: ">" },
        inputs: { a: "dau", b: "zero" },
      },
      { id: "dau", type: "analytics_dau" },
      { id: "zero", type: "number_literal", fields: { value: 0 } },
      { id: "send-dau", type: "send_message", inputs: { text: "rate-text" } },
      { id: "rate-text", type: "text_join", inputs: { a: "label", b: "rate-num" } },
      { id: "label", type: "text_literal", fields: { value: "Rate:" } },
      { id: "rate-num", type: "number_to_text", inputs: { number: "rate" } },
      { id: "rate", type: "analytics_error_rate" },
      { id: "boom-evt", type: "event_command", fields: { command: "/boom" }, next: "boom" },
      {
        id: "boom",
        type: "assert_condition",
        fields: { label: "boom" },
        inputs: { condition: "no" },
      },
      { id: "no", type: "boolean_literal", fields: { value: "false" } },
    ]);
    const now = 5 * 86_400_000;
    const first = runSimulation(bot, { text: "/track" }, { virtualTime: now });
    expect(first.newMessages[0]?.text).toBe("Count:1");
    expect(first.finalState.tables["analytics:event:order_paid"]).toBe("1");
    expect(first.finalState.tables["analytics:funnel:01:pay"]).toBe("1");
    expect(Object.keys(first.finalState.tables).some((key) => key.includes("1001"))).toBe(false);
    const stats = runSimulation(
      bot,
      { text: "/stats" },
      { previousState: first.finalState, virtualTime: now },
    );
    expect(stats.newMessages[0]?.text).toBe("Rate:0");
    const broken = runSimulation(
      bot,
      { text: "/boom" },
      { previousState: stats.finalState, virtualTime: now },
    );
    expect(broken.errors).toEqual(["boom failed"]);
    const afterError = runSimulation(
      bot,
      { text: "/stats" },
      { previousState: broken.finalState, virtualTime: now },
    );
    expect(afterError.newMessages[0]?.text).toBe("Rate:25");
    expect(afterError.finalState.updatesCount).toBe(4);
    expect(afterError.finalState.errorsCount).toBe(1);
  });
});

describe("stage 31 AI intelligence and conversation memory", () => {
  it("saves and recalls per-user memory, detects intent and moderates locally", () => {
    const bot = project([
      { id: "evt-remember", type: "event_command", fields: { command: "/remember" }, next: "save" },
      {
        id: "save",
        type: "memory_save",
        fields: { key: "name" },
        inputs: { value: "save-value" },
        next: "send-saved",
      },
      { id: "save-value", type: "text_literal", fields: { value: "Mina" } },
      { id: "send-saved", type: "send_message", inputs: { text: "saved-text" } },
      { id: "saved-text", type: "text_literal", fields: { value: "Saved" } },
      { id: "evt-hello", type: "event_command", fields: { command: "/hello" }, next: "send-hello" },
      { id: "send-hello", type: "send_message", inputs: { text: "hello-text" } },
      {
        id: "hello-text",
        type: "text_join",
        inputs: { a: "hello-prefix", b: "recall" },
      },
      { id: "hello-prefix", type: "text_literal", fields: { value: "Hi " } },
      {
        id: "recall",
        type: "memory_recall",
        fields: { key: "name", fallback: "friend" },
      },
      { id: "evt-intent", type: "event_command", fields: { command: "/intent" }, next: "intent" },
      {
        id: "intent",
        type: "ai_intent",
        fields: { intents: "greeting, help, buy" },
        inputs: { text: "intent-text" },
        next: "send-intent",
      },
      { id: "intent-text", type: "text_literal", fields: { value: "hello there" } },
      { id: "send-intent", type: "send_message", inputs: { text: "intent-resp" } },
      { id: "intent-resp", type: "api_response" },
      { id: "evt-mod", type: "event_command", fields: { command: "/moderate" }, next: "mod" },
      {
        id: "mod",
        type: "ai_moderate",
        fields: { blocked_words: "spam, scam" },
        inputs: { text: "mod-text" },
        next: "send-mod",
      },
      { id: "mod-text", type: "text_literal", fields: { value: "buy cheap spam" } },
      { id: "send-mod", type: "send_message", inputs: { text: "mod-resp" } },
      { id: "mod-resp", type: "api_response" },
      { id: "evt-rag", type: "event_command", fields: { command: "/rag" }, next: "rag" },
      {
        id: "rag",
        type: "ai_rag_answer",
        fields: { model: "gpt-4o-mini", max_chunks: 3 },
        inputs: { question: "rag-question" },
        next: "send-rag",
      },
      { id: "rag-question", type: "text_literal", fields: { value: "shipping" } },
      { id: "send-rag", type: "send_message", inputs: { text: "rag-resp" } },
      { id: "rag-resp", type: "api_response" },
    ]);
    const before = runSimulation(bot, { text: "/hello" });
    expect(before.newMessages[0]?.text).toBe("Hi friend");
    const saved = runSimulation(bot, { text: "/remember" });
    expect(saved.newMessages[0]?.text).toBe("Saved");
    expect(saved.finalState.tables["memory:1001:name"]).toBe("Mina");
    const recalled = runSimulation(bot, { text: "/hello" }, { previousState: saved.finalState });
    expect(recalled.newMessages[0]?.text).toBe("Hi Mina");
    const intent = runSimulation(bot, { text: "/intent" }, { previousState: recalled.finalState });
    expect(intent.newMessages[0]?.text).toBe("greeting");
    const moderate = runSimulation(
      bot,
      { text: "/moderate" },
      { previousState: intent.finalState },
    );
    expect(moderate.newMessages[0]?.text).toBe("block");
    const withRagState = JSON.parse(
      JSON.stringify(moderate.finalState),
    ) as typeof moderate.finalState;
    withRagState.tables["rag:shipping"] = "Shipping takes 2 days.";
    const rag = runSimulation(bot, { text: "/rag" }, { previousState: withRagState });
    expect(rag.newMessages[0]?.text).toBe("Answer from data: Shipping takes 2 days.");
  });
});
