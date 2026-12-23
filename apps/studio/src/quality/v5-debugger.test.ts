import { beforeEach, describe, expect, it } from "vitest";

import { runSimulation, type SimulatorState } from "../simulator/engine";
import type { ProjectIr } from "../ir/types";
import { readFixture } from "../test-fixtures";
import { runScenario } from "../simulator/scenario";
import {
  buildDebugTimeline,
  nextBreakpoint,
  stateAt,
  stepBackward,
  stepForward,
  toggleBreakpoint,
} from "../v5/debugger";
import { MOCK_PERSONAS, canPersonaAct, runMockScenario } from "../v5/mock-users";
import {
  SESSION_STORAGE_KEY,
  bugReportToScenario,
  createSession,
  loadSession,
  recordUpdate,
  replaySession,
  saveSession,
  scenarioToTestCode,
  sessionToScenario,
} from "../v5/replay";
import {
  classifyTelegramFailure,
  makeBurstUpdates,
  retryDecision,
  runLoadSimulation,
  simulateRetrySequence,
} from "../v5/load-sim";
import { errorTraceFromSimulation, traceRuntimeError } from "../v5/error-traces";

function project(blocks: ProjectIr["blocks"]): ProjectIr {
  return { irVersion: 5, projectId: "debug-project", name: "Debug bot", blocks };
}

const scoreBot = project([
  { id: "evt", type: "event_command", fields: { command: "/point" }, next: "set" },
  {
    id: "set",
    type: "number_set",
    fields: { name: "score" },
    inputs: { value: "num" },
    next: "store",
  },
  { id: "num", type: "number_literal", fields: { value: 7 } },
  { id: "store", type: "webapp_data_save", inputs: { key: "key", value: "val" }, next: "say" },
  { id: "key", type: "text_literal", fields: { value: "last" } },
  { id: "val", type: "text_literal", fields: { value: "7" } },
  { id: "say", type: "send_message", inputs: { text: "saved" } },
  { id: "saved", type: "text_literal", fields: { value: "Saved 7" } },
]);

const assertBot = project([
  { id: "evt", type: "event_command", fields: { command: "/check" }, next: "assert" },
  {
    id: "assert",
    type: "assert_condition",
    fields: { label: "balance" },
    inputs: { condition: "no" },
  },
  { id: "no", type: "boolean_literal", fields: { value: "false" } },
]);

const adminBot = project([
  { id: "evt", type: "event_command", fields: { command: "/who" }, next: "if" },
  { id: "if", type: "logic_if", inputs: { condition: "isadmin" }, statements: { do: "msg" } },
  { id: "isadmin", type: "user_is_admin", inputs: { user: "sender" } },
  { id: "sender", type: "user_sender" },
  { id: "msg", type: "send_message", inputs: { text: "txt" } },
  { id: "txt", type: "text_literal", fields: { value: "Admin here" } },
]);

const walletBot = project([
  { id: "evt", type: "event_command", fields: { command: "/coin" }, next: "xp" },
  { id: "xp", type: "game_add_xp", inputs: { amount: "one" } },
  { id: "one", type: "number_literal", fields: { value: 5 } },
]);

beforeEach(() => window.localStorage.clear());

describe("stage 54 simulator and debugger pro", () => {
  it("steps forward and back in time, shows per-step variable/table diffs, hits breakpoints and never mutates the project or real state", () => {
    const irSnapshot = JSON.stringify(scoreBot);
    const previous: SimulatorState = {
      messages: [],
      variables: { old: 1 },
      tables: { keep: "yes" },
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
    const previousSnapshot = JSON.stringify(previous);
    const timeline = buildDebugTimeline(scoreBot, { text: "/point" }, { previousState: previous }, [
      "store",
    ]);
    expect(JSON.stringify(scoreBot)).toBe(irSnapshot);
    expect(JSON.stringify(previous)).toBe(previousSnapshot);
    expect(timeline.frames.length).toBeGreaterThanOrEqual(4);
    const first = timeline.frames.find((frame) => frame.blockId === "set")!;
    expect(first.diff.variables?.score).toEqual({ before: undefined, after: 7 });
    const store = timeline.frames.find((frame) => frame.blockId === "store")!;
    expect(store.breakpoint).toBe(true);
    expect(store.diff.tables?.last).toEqual({ before: undefined, after: "7" });
    expect(store.state.tables.keep).toBe("yes");
    let cursor = { ...timeline, cursor: 0 };
    expect(stateAt(cursor, 0).messages.some((message) => message.sender === "user")).toBe(true);
    cursor = stepForward(cursor);
    expect(cursor.cursor).toBe(1);
    cursor = stepBackward(cursor);
    expect(cursor.cursor).toBe(0);
    const withBreakpoint = toggleBreakpoint({ ...cursor, cursor: 0 }, "set");
    const jumped = nextBreakpoint({ ...withBreakpoint, cursor: 0 });
    expect(jumped.frames[jumped.cursor]?.blockId).toBe("set");
    const removed = toggleBreakpoint(jumped, "set");
    expect(removed.breakpoints).not.toContain("set");
  });

  it("supports personas, multi-user isolation, admin permissions and banned users", () => {
    expect(MOCK_PERSONAS.map((persona) => persona.role)).toEqual([
      "member",
      "member",
      "admin",
      "banned",
    ]);
    const banned = MOCK_PERSONAS.find((persona) => persona.role === "banned")!;
    expect(canPersonaAct(banned, "message")).toBe(false);
    expect(canPersonaAct(banned, "payment")).toBe(false);

    const admin = MOCK_PERSONAS.find((persona) => persona.role === "admin")!;
    const member = MOCK_PERSONAS.find((persona) => persona.role === "member")!;
    const adminRun = runMockScenario(adminBot, [
      { personaId: admin.id, kind: "message", text: "/who" },
      { personaId: member.id, kind: "message", text: "/who" },
    ]);
    expect(adminRun.events[0]?.replies).toEqual(["Admin here"]);
    expect(adminRun.events[1]?.replies).toEqual([]);

    const wallets = runMockScenario(
      walletBot,
      [
        { personaId: 2001, kind: "message", text: "/coin" },
        { personaId: 2002, kind: "message", text: "/coin" },
        { personaId: 2004, kind: "message", text: "/coin" },
      ],
      { groupMode: false },
    );
    expect(wallets.finalState.game.wallets["2001"]?.xp).toBe(5);
    expect(wallets.finalState.game.wallets["2002"]?.xp).toBe(5);
    expect(wallets.finalState.game.wallets["2004"]).toBeUndefined();
    expect(wallets.events[2]?.allowed).toBe(false);
  });

  it("records, replays byte-identically, converts to scenario tests and bug reports in one call", () => {
    const ir = scoreBot;
    let session = createSession();
    session = recordUpdate(session, { input: "/point" });
    session = recordUpdate(session, { input: "/unknown" });
    expect(saveSession(session)).toBe(true);
    expect(loadSession()?.updates).toHaveLength(2);
    expect(window.localStorage.getItem(SESSION_STORAGE_KEY)).toContain("/point");
    const first = replaySession(ir, session);
    const second = replaySession(ir, session);
    expect(first.signature).toBe(second.signature);
    expect(first.finalState.variables.score).toBe(7);
    expect(first.replies[1]).toEqual([]);

    const scenario = sessionToScenario(
      session,
      session.updates.map((update, i) => ({
        input: update.input,
        replies: first.replies[i] ?? [],
      })),
    );
    expect(scenario.steps).toHaveLength(2);
    expect(scenarioToTestCode(scenario)).toContain("/point");

    const bugScenario = bugReportToScenario({ input: "/point", expected: "nope", actual: "7" });
    expect(runScenario(ir, bugScenario).passed).toBe(false);
    const fixedScenario = bugReportToScenario({ input: "/point", expected: "Saved 7" });
    expect(runScenario(ir, fixedScenario).passed).toBe(true);
    window.localStorage.setItem(SESSION_STORAGE_KEY, "{bad");
    expect(loadSession()).toBeNull();
  });

  it("runs burst load simulation and verifies Telegram 429/5xx/timeout retry backoff", () => {
    const burst = makeBurstUpdates(60);
    const welcome = JSON.parse(readFixture("templates/welcome.json")) as ProjectIr;
    const result = runLoadSimulation(welcome, burst);
    expect(result.updates).toBe(60);
    expect(result.errors).toBe(0);
    expect(result.replies).toBeGreaterThan(0);
    expect(result.finalUpdatesCount).toBe(60);
    expect(result.averageMs).toBeLessThan(100);
    expect(classifyTelegramFailure(429)).toBe("rate-limit");
    expect(classifyTelegramFailure(503)).toBe("server");
    expect(classifyTelegramFailure("timeout")).toBe("timeout");
    expect(classifyTelegramFailure(200)).toBe("ok");
    expect(retryDecision(429, 1, 3)).toEqual({ retry: true, delayMs: 3000, attempt: 1 });
    expect(retryDecision(503, 2)).toEqual({ retry: true, delayMs: 1000, attempt: 2 });
    expect(retryDecision("timeout", 1)).toEqual({ retry: true, delayMs: 1000, attempt: 1 });
    expect(retryDecision(500, 5).retry).toBe(false);
    const sequence = simulateRetrySequence([429, 503, 200]);
    expect(sequence.delays).toEqual([1000, 1000]);
    expect(sequence.succeeded).toBe(true);
    expect(sequence.attempts).toBeGreaterThanOrEqual(2);
    expect(
      simulateRetrySequence(["timeout", "timeout", "timeout", "timeout", "timeout", "timeout"])
        .succeeded,
    ).toBe(false);
  });

  it("maps runtime errors back to the exact block with plain fa/en explanation and fix-it", () => {
    const result = runSimulation(assertBot, { text: "/check" });
    expect(result.errors.length).toBeGreaterThan(0);
    const trace = errorTraceFromSimulation(assertBot, result);
    expect(trace?.blockId).toBe("assert");
    expect(trace?.blockType).toBe("assert_condition");
    expect(trace?.title.en).toContain("check");
    expect(trace?.title.fa.length).toBeGreaterThan(0);
    expect(trace?.fixIt.en).toContain("check block");
    expect(trace?.fixIt.fa).toContain("بلوک");
    const httpTrace = traceRuntimeError(scoreBot, "timeout while calling api");
    expect(httpTrace.title.en).toContain("unexpected");
    expect(httpTrace.fixIt.fa.length).toBeGreaterThan(0);
    const retryTrace = traceRuntimeError(scoreBot, "retry failed");
    expect(retryTrace.fixIt.en).toContain("fallback");
    expect(traceRuntimeError(scoreBot, "x", "store").blockId).toBe("store");
    expect(
      errorTraceFromSimulation(scoreBot, runSimulation(scoreBot, { text: "/point" })),
    ).toBeNull();
  });
});
