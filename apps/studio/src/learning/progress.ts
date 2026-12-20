import { LESSON_IDS, getLesson } from "./lessons";

export const LEARNING_PROGRESS_STORAGE_KEY = "botforge.learning-progress.v1";

export interface LearningProgress {
  completedLessons: string[];
  activeLessonId: string | null;
  activeStepIndex: number;
  activeProjectId: string | null;
}

export function emptyLearningProgress(): LearningProgress {
  return {
    completedLessons: [],
    activeLessonId: null,
    activeStepIndex: 0,
    activeProjectId: null,
  };
}

export function normalizeLearningProgress(raw: unknown): LearningProgress {
  if (!raw || typeof raw !== "object") {
    return emptyLearningProgress();
  }
  const record = raw as Record<string, unknown>;
  const completed = Array.isArray(record.completedLessons)
    ? [
        ...new Set(
          record.completedLessons.filter(
            (id): id is string => typeof id === "string" && LESSON_IDS.includes(id),
          ),
        ),
      ]
    : [];
  const activeLessonId =
    typeof record.activeLessonId === "string" && LESSON_IDS.includes(record.activeLessonId)
      ? record.activeLessonId
      : null;
  let activeStepIndex = 0;
  if (activeLessonId) {
    const lesson = getLesson(activeLessonId);
    const rawIndex = record.activeStepIndex;
    const parsed =
      typeof rawIndex === "number" && Number.isFinite(rawIndex) ? Math.trunc(rawIndex) : 0;
    const maxIndex = Math.max(0, (lesson?.steps.length ?? 1) - 1);
    activeStepIndex = Math.min(Math.max(0, parsed), maxIndex);
  }
  const activeProjectId =
    activeLessonId &&
    typeof record.activeProjectId === "string" &&
    record.activeProjectId.length > 0
      ? record.activeProjectId
      : null;
  return {
    completedLessons: completed,
    activeLessonId: activeLessonId && activeProjectId ? activeLessonId : null,
    activeStepIndex: activeLessonId && activeProjectId ? activeStepIndex : 0,
    activeProjectId: activeLessonId && activeProjectId ? activeProjectId : null,
  };
}

export function loadLearningProgress(): LearningProgress {
  try {
    if (typeof window === "undefined") {
      return emptyLearningProgress();
    }
    const raw = window.localStorage.getItem(LEARNING_PROGRESS_STORAGE_KEY);
    return raw ? normalizeLearningProgress(JSON.parse(raw) as unknown) : emptyLearningProgress();
  } catch {
    return emptyLearningProgress();
  }
}

export function saveLearningProgress(progress: LearningProgress): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LEARNING_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    }
  } catch {
    return;
  }
}

export function startLessonProgress(
  progress: LearningProgress,
  lessonId: string,
  projectId: string,
  stepIndex = 0,
): LearningProgress {
  const lesson = getLesson(lessonId);
  if (!lesson) {
    return progress;
  }
  const clamped = Math.min(
    Math.max(0, Math.trunc(stepIndex)),
    Math.max(0, lesson.steps.length - 1),
  );
  return {
    ...progress,
    activeLessonId: lesson.id,
    activeStepIndex: clamped,
    activeProjectId: projectId,
  };
}

export function setLessonStepProgress(
  progress: LearningProgress,
  stepIndex: number,
): LearningProgress {
  const lesson = getLesson(progress.activeLessonId);
  if (!lesson) {
    return progress;
  }
  const clamped = Math.min(
    Math.max(0, Math.trunc(stepIndex)),
    Math.max(0, lesson.steps.length - 1),
  );
  return { ...progress, activeStepIndex: clamped };
}

export function completeLessonProgress(
  progress: LearningProgress,
  lessonId?: string | null,
): LearningProgress {
  const targetId = lessonId ?? progress.activeLessonId;
  if (!targetId || !LESSON_IDS.includes(targetId)) {
    return progress;
  }
  const completed = progress.completedLessons.includes(targetId)
    ? progress.completedLessons
    : [...progress.completedLessons, targetId];
  return {
    ...progress,
    completedLessons: completed,
    activeLessonId: null,
    activeStepIndex: 0,
    activeProjectId: null,
  };
}
