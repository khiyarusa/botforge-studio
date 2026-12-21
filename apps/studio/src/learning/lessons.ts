import { LESSON_DEFINITIONS } from "./tutorial-model";
import type { Messages } from "../i18n";

export interface LessonStepDefinition {
  id: string;
  focusBlock?: string;
  command?: string;
}

export interface LessonDefinition {
  id: string;
  templateId: string;
  steps: readonly LessonStepDefinition[];
}

export interface LessonStepText {
  title: string;
  body: string;
  tip: string;
}

export interface LessonText {
  title: string;
  summary: string;
  badge: string;
  steps: Record<string, LessonStepText>;
}

export const LESSONS: readonly LessonDefinition[] = LESSON_DEFINITIONS.map((lesson) => ({
  id: lesson.id,
  templateId: lesson.templateId,
  steps: lesson.steps.map((step) => ({
    id: step.id,
    ...(step.focusBlock ? { focusBlock: step.focusBlock } : {}),
    ...(step.command ? { command: step.command } : {}),
  })),
}));

export const LESSON_IDS: readonly string[] = LESSONS.map((lesson) => lesson.id);

export function getLesson(lessonId: string | null | undefined): LessonDefinition | null {
  if (!lessonId) {
    return null;
  }
  return LESSONS.find((lesson) => lesson.id === lessonId) ?? null;
}

export function getLessonText(messages: Messages, lessonId: string): LessonText {
  const lessons = messages.learning.lessons as unknown as Record<string, LessonText>;
  return lessons[lessonId]!;
}

export function nextLessonAfter(lessonId: string): LessonDefinition | null {
  const index = LESSONS.findIndex((lesson) => lesson.id === lessonId);
  if (index < 0) {
    return null;
  }
  return LESSONS[index + 1] ?? null;
}

export function nextIncompleteLesson(completedLessons: readonly string[]): LessonDefinition | null {
  return LESSONS.find((lesson) => !completedLessons.includes(lesson.id)) ?? null;
}
