import { describe, expect, it } from "vitest";

import { validateIr } from "../ir/validate";
import { runScenario, createScenario } from "../simulator/scenario";
import { runSimulation, type SimulatorState } from "../simulator/engine";
import { templateIr } from "../templates";

function click(text: string) {
  return { text, button: { text, payload: text } };
}

function textOf(result: ReturnType<typeof runSimulation>): string {
  return result.newMessages
    .filter((message) => message.sender === "bot")
    .map((message) => message.text)
    .join("\n");
}

function bot(id: Parameters<typeof templateIr>[0]) {
  const ir = templateIr(id)!;
  expect(validateIr(ir).valid, id).toBe(true);
  return ir;
}

describe("stage 48 ten real-user scenarios end-to-end", () => {
  it("1. welcome bot greets and follows buttons", () => {
    const ir = bot("welcome");
    const start = runSimulation(ir, { text: "/start" });
    expect(textOf(start)).toContain("Welcome");
    expect(start.newMessages[0]?.buttons?.map((button) => button.text)).toEqual(["About", "Help"]);
    const about = runSimulation(ir, click("About"), {
      previousState: start.finalState as SimulatorState,
    });
    expect(textOf(about)).toContain("blocks");
  });

  it("2. shop bot gives coins, sells an item and tracks bag/sales", () => {
    const ir = bot("shop-store");
    let result = runSimulation(ir, { text: "/daily" });
    expect(textOf(result)).toContain("100");
    let state = result.finalState;
    result = runSimulation(ir, { text: "/shop" }, { previousState: state });
    expect(textOf(result)).toContain("Choose an item");
    state = result.finalState;
    result = runSimulation(ir, click("Apple (10)"), { previousState: state });
    expect(result.errors).toEqual([]);
    state = result.finalState;
    result = runSimulation(ir, { text: "/bag" }, { previousState: state });
    expect(textOf(result).toLowerCase()).toContain("apple");
  });

  it("3. quiz bot asks a question and rewards the right answer", () => {
    const ir = bot("quiz-game");
    const start = runSimulation(ir, { text: "/start" });
    expect(textOf(start)).toContain("2 + 2");
    const answer = runSimulation(ir, click("4"), { previousState: start.finalState });
    expect(textOf(answer)).toContain("Correct");
    expect(answer.finalState.game.wallets["1001"]?.coins).toBe(10);
  });

  it("4. channel poster queues, approves and reports stats", () => {
    const ir = bot("channel");
    const queue = runSimulation(ir, { text: "/queue" });
    expect(queue.matchedEvent).toBe(true);
    const stats = runSimulation(ir, { text: "/stats" });
    expect(stats.matchedEvent).toBe(true);
    expect(stats.errors).toEqual([]);
  });

  it("5. group guard welcomes new members and protects rules", () => {
    const ir = bot("group");
    const rules = runSimulation(ir, { text: "/rules" });
    expect(textOf(rules)).toContain("Be kind");
    const join = runSimulation(ir, { text: "Sara joined" }, { groupMode: true });
    expect(join.matchedEvent).toBe(true);
    expect(join.errors).toEqual([]);
  });

  it("6. booking bot offers times and books an appointment", () => {
    const ir = bot("appointment");
    const book = runSimulation(ir, { text: "/book" });
    expect(book.newMessages[0]?.buttons?.map((button) => button.text)).toEqual(["10:00", "11:00"]);
    const booked = runSimulation(ir, click("10:00"), { previousState: book.finalState });
    expect(textOf(booked)).toContain("Booked at 10:00");
  });

  it("7. assistant bot stays safe offline and never crashes", () => {
    const ir = bot("ai-assistant");
    const start = runSimulation(ir, { text: "/start" });
    expect(textOf(start)).toContain("AI assistant ready");
    const ask = runSimulation(ir, { text: "/ask hello" });
    expect(ask.matchedEvent).toBe(true);
    expect(ask.errors).toEqual([]);
  });

  it("8. score game saves, adds points and shows ranking", () => {
    const ir = bot("score-game");
    const play = runSimulation(ir, { text: "/play" });
    expect(textOf(play)).toContain("Score saved");
    const add = runSimulation(ir, click("Add 5"), { previousState: play.finalState });
    expect(textOf(add)).toContain("Score updated");
    const rank = runSimulation(ir, click("Show rank"), { previousState: add.finalState });
    expect(textOf(rank)).toContain("number 1");
  });

  it("9. feedback box thanks the user and stores a message", () => {
    const ir = bot("feedback-box");
    const result = runSimulation(ir, { text: "Great bot! 🙂" });
    expect(result.matchedEvent).toBe(true);
    expect(textOf(result)).toContain("Thanks for your feedback");
    expect(result.errors).toEqual([]);
  });

  it("10. poll maker runs /start and vote in the scenario runner", () => {
    const ir = bot("poll-maker");
    const scenario = createScenario("Poll flow");
    scenario.steps = [
      { id: "s1", input: "/start", expect: "Which feature" },
      { id: "s2", input: "[poll]", expect: "Thanks for voting" },
    ];
    const result = runScenario(ir, scenario);
    expect(result.passed).toBe(true);
    expect(result.steps.every((step) => step.passed)).toBe(true);
  });
});
