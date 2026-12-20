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

export const LESSONS: readonly LessonDefinition[] = [
  {
    id: "first-bot",
    templateId: "welcome",
    steps: [
      { id: "meet-blocks", focusBlock: "event_command" },
      { id: "send-hello", focusBlock: "send_message" },
      { id: "try-simulator", command: "/start" },
      { id: "finish" },
    ],
  },
  {
    id: "group",
    templateId: "group",
    steps: [
      { id: "meet-join", focusBlock: "event_join" },
      { id: "guard-links", focusBlock: "delete_message" },
      { id: "try-group" },
    ],
  },
  {
    id: "database",
    templateId: "score-game",
    steps: [
      { id: "save-data", focusBlock: "db_set" },
      { id: "leaderboard", focusBlock: "db_rank" },
      { id: "safe-migrations", focusBlock: "db_update" },
    ],
  },
  {
    id: "games",
    templateId: "quiz-game",
    steps: [
      { id: "question-buttons", focusBlock: "send_buttons" },
      { id: "safe-reward", focusBlock: "game_reward_once" },
      { id: "daily-lives", focusBlock: "game_daily_reward" },
      { id: "rank-board", focusBlock: "db_rank" },
    ],
  },
  {
    id: "shop",
    templateId: "shop-store",
    steps: [
      { id: "daily-coins", focusBlock: "game_daily_reward" },
      { id: "safe-buy", focusBlock: "shop_buy" },
      { id: "bag-receipt", focusBlock: "shop_receipt" },
      { id: "sales-report", focusBlock: "shop_sales_report" },
    ],
  },
  {
    id: "publish",
    templateId: "welcome",
    steps: [
      { id: "check-project", focusBlock: "send_message" },
      { id: "preview-export" },
      { id: "save-folder" },
    ],
  },
];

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
