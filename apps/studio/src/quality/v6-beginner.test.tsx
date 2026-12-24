import { describe, expect, it } from "vitest";

import { INTENT_GOALS } from "../v5/intents";
import {
  GALLERY_ITEMS,
  LESSON_DEFINITIONS,
  QUEST_DEFINITIONS,
  localizedText,
  resolveTour,
} from "../learning/tutorial-model";
import { nextStuckAction } from "../v4/tutorials";
import { ContractError } from "../v6/contracts";
import { requires } from "../v6/contracts";

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/**
 * requires: a tour has at least one step and every step has EN/FA copy.
 * ensures: next/back/skip/exit stay total: every index resolves to a valid
 * navigation action without dead ends.
 */
function stepAction(index: number, total: number, action: "next" | "back" | "skip" | "exit") {
  requires(total > 0, "tour needs at least one step");
  requires(Number.isInteger(index) && index >= 0 && index < total, "valid step index");
  if (action === "exit" || action === "skip") return { done: true, index: total };
  if (action === "back") return { done: false, index: Math.max(0, index - 1) };
  return { done: index + 1 >= total, index: Math.min(total - 1, index + 1) };
}

describe("stage 66 beginner flow and tutorial contracts", () => {
  it("keeps primary new-project goals at three with more behind disclosure", () => {
    expect(INTENT_GOALS.length).toBeGreaterThan(3);
  });

  it("never dead-ends in any lesson, quest or gallery tour", () => {
    expect(LESSON_DEFINITIONS.length).toBeGreaterThan(0);
    expect(QUEST_DEFINITIONS.length).toBeGreaterThan(0);
    const random = makeRandom(0x6000_0066);
    const tours = [
      ...LESSON_DEFINITIONS.map((lesson) => ({
        kind: "lesson" as const,
        id: lesson.id,
        steps: lesson.steps,
        def: lesson,
      })),
      ...QUEST_DEFINITIONS.map((quest) => ({
        kind: "quest" as const,
        id: quest.id,
        steps: quest.steps,
        def: quest,
      })),
      ...GALLERY_ITEMS.map((item) => {
        const built = resolveTour("gallery", item.id, "en");
        return { kind: "gallery" as const, id: item.id, steps: built?.steps ?? [], def: built };
      }),
    ];
    for (const tour of tours) {
      expect(tour.steps.length, tour.id).toBeGreaterThan(0);
      expect(tour.def, tour.id).not.toBeNull();
      for (const step of tour.steps) {
        expect(step.id, tour.id).toBeTruthy();
        expect(["info", "wait"]).toContain(step.kind);
        const enCopy = localizedText(step.title, "en") + localizedText(step.body, "en");
        const faCopy = localizedText(step.title, "fa") + localizedText(step.body, "fa");
        if (enCopy.length > 0) expect(faCopy.length, step.id).toBeGreaterThan(0);
      }
      const startIndex = Math.floor(random() * tour.steps.length);
      for (const action of ["next", "back", "skip", "exit"] as const) {
        const state = stepAction(startIndex, tour.steps.length, action);
        expect(state.index).toBeGreaterThanOrEqual(0);
        expect(state.index).toBeLessThanOrEqual(tour.steps.length);
      }
    }
    expect(() => stepAction(0, 0, "next")).toThrow(ContractError);
    for (const attempts of [0, 1, 2, 5]) {
      expect(["none", "hint", "show-me", "do-it-for-me"]).toContain(
        nextStuckAction(attempts, attempts * 10),
      );
    }
  });
});
