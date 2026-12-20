import { CORE_BLOCKS } from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import { explainBlock } from "./block-explain";
import {
  LESSONS,
  LESSON_IDS,
  getLessonText,
  nextIncompleteLesson,
  nextLessonAfter,
} from "./lessons";
import {
  LEARNING_PROGRESS_STORAGE_KEY,
  completeLessonProgress,
  emptyLearningProgress,
  loadLearningProgress,
  normalizeLearningProgress,
  saveLearningProgress,
  setLessonStepProgress,
  startLessonProgress,
} from "./progress";

describe("learning path and progress (stage 11)", () => {
  it("has a complete six-lesson path with no dead ends and valid focus blocks", () => {
    expect(LESSONS).toHaveLength(6);
    expect(LESSONS.map((lesson) => lesson.id)).toEqual([
      "first-bot",
      "group",
      "database",
      "games",
      "shop",
      "publish",
    ]);
    const blockTypes = new Set(CORE_BLOCKS.map((block) => block.type));
    for (const lesson of LESSONS) {
      expect(lesson.steps.length, lesson.id).toBeGreaterThanOrEqual(3);
      expect(new Set(lesson.steps.map((step) => step.id)).size).toBe(lesson.steps.length);
      for (const step of lesson.steps) {
        if (step.focusBlock) {
          expect(blockTypes.has(step.focusBlock), `${lesson.id}:${step.focusBlock}`).toBe(true);
        }
      }
      const textEn = getLessonText(en as Messages, lesson.id);
      const textFa = getLessonText(fa as Messages, lesson.id);
      expect(textEn.title.length, lesson.id).toBeGreaterThan(3);
      expect(textFa.title.length, lesson.id).toBeGreaterThan(2);
      for (const step of lesson.steps) {
        expect(textEn.steps[step.id]?.title, `${lesson.id}:${step.id}`).toBeTruthy();
        expect(textFa.steps[step.id]?.body, `${lesson.id}:${step.id}`).toBeTruthy();
      }
    }
    for (let index = 0; index < LESSONS.length - 1; index += 1) {
      expect(nextLessonAfter(LESSONS[index]!.id)?.id).toBe(LESSONS[index + 1]!.id);
    }
    expect(nextLessonAfter(LESSONS[LESSONS.length - 1]!.id)).toBeNull();
    expect(nextLessonAfter("unknown")).toBeNull();
    expect(nextIncompleteLesson([])?.id).toBe("first-bot");
    expect(nextIncompleteLesson(["first-bot", "group"])?.id).toBe("database");
    expect(nextIncompleteLesson([...LESSON_IDS])).toBeNull();
  });

  it("saves, resumes and clamps learning progress safely", () => {
    expect(normalizeLearningProgress(null)).toEqual(emptyLearningProgress());
    expect(
      normalizeLearningProgress({
        completedLessons: ["first-bot", "first-bot", "fake", 7],
        activeLessonId: "fake",
        activeStepIndex: 99,
        activeProjectId: "p1",
      }),
    ).toEqual({
      completedLessons: ["first-bot"],
      activeLessonId: null,
      activeStepIndex: 0,
      activeProjectId: null,
    });

    const started = startLessonProgress(emptyLearningProgress(), "first-bot", "p1", 0);
    expect(started).toEqual({
      completedLessons: [],
      activeLessonId: "first-bot",
      activeStepIndex: 0,
      activeProjectId: "p1",
    });
    const stepped = setLessonStepProgress(started, 99);
    expect(stepped.activeStepIndex).toBe(3);
    const clamped = normalizeLearningProgress({ ...stepped, activeStepIndex: -5 });
    expect(clamped.activeStepIndex).toBe(0);

    saveLearningProgress(stepped);
    const stored = JSON.parse(
      window.localStorage.getItem(LEARNING_PROGRESS_STORAGE_KEY) ?? "{}",
    ) as { activeStepIndex: number };
    expect(stored.activeStepIndex).toBe(3);
    expect(loadLearningProgress()).toEqual(stepped);

    const completed = completeLessonProgress(stepped);
    expect(completed.completedLessons).toEqual(["first-bot"]);
    expect(completed.activeLessonId).toBeNull();
    expect(completed.activeProjectId).toBeNull();
    expect(completeLessonProgress(completed, "first-bot").completedLessons).toEqual(["first-bot"]);
    expect(completeLessonProgress(completed, "missing")).toEqual(completed);

    window.localStorage.setItem(LEARNING_PROGRESS_STORAGE_KEY, "{broken");
    expect(loadLearningProgress()).toEqual(emptyLearningProgress());
  });

  it("explains every block with an example, mistake, related blocks and mini lesson", () => {
    for (const block of CORE_BLOCKS) {
      const explanation = explainBlock(block.type, en as Messages);
      expect(explanation, block.type).not.toBeNull();
      expect(explanation!.description.length, block.type).toBeGreaterThan(5);
      expect(explanation!.example, block.type).not.toContain("%");
      expect(explanation!.example.length, block.type).toBeGreaterThan(0);
      expect(explanation!.lesson.length, block.type).toBeGreaterThan(10);
      expect(explanation!.mistake.length, block.type).toBeGreaterThan(10);
      const faExplanation = explainBlock(block.type, fa as Messages);
      expect(faExplanation?.example, `fa:${block.type}`).toBeTruthy();
    }
    const send = explainBlock("send_message", en as Messages)!;
    expect(send.example).toContain("Hello");
    expect(send.relatedTypes).toContain("send_buttons");
    const ban = explainBlock("ban_user", en as Messages)!;
    expect(ban.dangerous).toBe(true);
    expect(ban.mistake).toContain(en.learning.dangerousHint);
    expect(explainBlock("unknown_block", en as Messages)).toBeNull();
  });
});
