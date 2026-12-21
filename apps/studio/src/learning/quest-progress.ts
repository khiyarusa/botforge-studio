import {
  GALLERY_ITEMS,
  GALLERY_TOUR_STEP_COUNT,
  QUEST_DEFINITIONS,
  getQuestDefinition,
  parseTourProgressId,
  tourProgressId,
  type TourDefinition,
  type TourKind,
} from "./tutorial-model";

export const QUEST_PROGRESS_STORAGE_KEY = "botforge.quest-progress.v1";

export interface QuestProgress {
  xp: number;
  completedTours: string[];
  badges: string[];
  activeTourId: string | null;
  activeStepIndex: number;
  activeProjectId: string | null;
}

const KNOWN_TOUR_IDS = new Set<string>([
  ...QUEST_DEFINITIONS.map((quest) => tourProgressId("quest", quest.id)),
  ...GALLERY_ITEMS.map((item) => tourProgressId("gallery", item.id)),
]);
const KNOWN_BADGES = new Set<string>(QUEST_DEFINITIONS.map((quest) => quest.badge.id));
export const XP_PER_LEVEL = 100;

export function emptyQuestProgress(): QuestProgress {
  return {
    xp: 0,
    completedTours: [],
    badges: [],
    activeTourId: null,
    activeStepIndex: 0,
    activeProjectId: null,
  };
}

function clampStepForTour(tourId: string, stepIndex: number): number {
  const parsed = parseTourProgressId(tourId);
  if (!parsed) {
    return 0;
  }
  const stepCount =
    parsed.kind === "quest"
      ? (getQuestDefinition(parsed.id)?.steps.length ?? 1)
      : GALLERY_ITEMS.some((item) => item.id === parsed.id)
        ? GALLERY_TOUR_STEP_COUNT
        : 1;
  const maxStep = Math.max(0, stepCount - 1);
  const safe = Number.isFinite(stepIndex) ? Math.trunc(stepIndex) : 0;
  return Math.min(Math.max(0, safe), maxStep);
}

export function normalizeQuestProgress(raw: unknown): QuestProgress {
  if (!raw || typeof raw !== "object") {
    return emptyQuestProgress();
  }
  const record = raw as Record<string, unknown>;
  const xp =
    typeof record.xp === "number" && Number.isFinite(record.xp)
      ? Math.min(1_000_000, Math.max(0, Math.trunc(record.xp)))
      : 0;
  const completedTours = Array.isArray(record.completedTours)
    ? [
        ...new Set(
          record.completedTours.filter(
            (id): id is string => typeof id === "string" && KNOWN_TOUR_IDS.has(id),
          ),
        ),
      ]
    : [];
  const badges = Array.isArray(record.badges)
    ? [
        ...new Set(
          record.badges.filter(
            (id): id is string => typeof id === "string" && KNOWN_BADGES.has(id),
          ),
        ),
      ]
    : [];
  const activeTourId =
    typeof record.activeTourId === "string" && KNOWN_TOUR_IDS.has(record.activeTourId)
      ? record.activeTourId
      : null;
  const activeProjectId =
    activeTourId && typeof record.activeProjectId === "string" && record.activeProjectId.length > 0
      ? record.activeProjectId
      : null;
  const rawStep =
    typeof record.activeStepIndex === "number" && Number.isFinite(record.activeStepIndex)
      ? record.activeStepIndex
      : 0;
  return {
    xp,
    completedTours,
    badges,
    activeTourId: activeTourId && activeProjectId ? activeTourId : null,
    activeStepIndex: activeTourId && activeProjectId ? clampStepForTour(activeTourId, rawStep) : 0,
    activeProjectId: activeTourId && activeProjectId ? activeProjectId : null,
  };
}

export function loadQuestProgress(): QuestProgress {
  try {
    if (typeof window === "undefined") {
      return emptyQuestProgress();
    }
    const raw = window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY);
    return raw ? normalizeQuestProgress(JSON.parse(raw) as unknown) : emptyQuestProgress();
  } catch {
    return emptyQuestProgress();
  }
}

export function saveQuestProgress(progress: QuestProgress): QuestProgress {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(QUEST_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    }
  } catch {
    // Quest progress is best-effort; the quests still work for this session.
  }
  return progress;
}

export function startTourProgress(
  progress: QuestProgress,
  kind: TourKind,
  tourId: string,
  projectId: string,
  stepIndex = 0,
): QuestProgress {
  const activeTourId = tourProgressId(kind, tourId);
  if (!KNOWN_TOUR_IDS.has(activeTourId)) {
    return progress;
  }
  return {
    ...progress,
    activeTourId,
    activeStepIndex: clampStepForTour(activeTourId, stepIndex),
    activeProjectId: projectId,
  };
}

export function setTourStepProgress(progress: QuestProgress, stepIndex: number): QuestProgress {
  if (!progress.activeTourId) {
    return progress;
  }
  return {
    ...progress,
    activeStepIndex: clampStepForTour(progress.activeTourId, stepIndex),
  };
}

export function completeTourProgress(
  progress: QuestProgress,
  tour: Pick<TourDefinition, "id" | "kind" | "xp" | "badge">,
): QuestProgress {
  const activeId = tourProgressId(tour.kind, tour.id);
  const alreadyCompleted = progress.completedTours.includes(activeId);
  const completedTours = alreadyCompleted
    ? progress.completedTours
    : [...progress.completedTours, activeId];
  const badges = tour.badge
    ? progress.badges.includes(tour.badge.id)
      ? progress.badges
      : [...progress.badges, tour.badge.id]
    : progress.badges;
  return {
    ...progress,
    xp: alreadyCompleted ? progress.xp : progress.xp + Math.max(0, tour.xp),
    completedTours,
    badges,
    activeTourId:
      progress.activeTourId === activeId || progress.activeTourId === null
        ? null
        : progress.activeTourId,
    activeStepIndex: progress.activeTourId === activeId ? 0 : progress.activeStepIndex,
    activeProjectId: progress.activeTourId === activeId ? null : progress.activeProjectId,
  };
}

export function clearActiveTourProgress(progress: QuestProgress): QuestProgress {
  return {
    ...progress,
    activeTourId: null,
    activeStepIndex: 0,
    activeProjectId: null,
  };
}

export function questLevel(xp: number): number {
  return 1 + Math.max(0, Math.floor(xp / XP_PER_LEVEL));
}

export function xpIntoLevel(xp: number): number {
  return Math.max(0, xp) % XP_PER_LEVEL;
}

export function isTourCompleted(progress: QuestProgress, kind: TourKind, id: string): boolean {
  return progress.completedTours.includes(tourProgressId(kind, id));
}

export function findTourGrant(
  kind: TourKind,
  id: string,
  locale: "en" | "fa" | "es" | "de" | "tr" | "ar",
): { xp: number; badgeId: string | null; badgeName: string | null; title: string } | null {
  if (kind === "quest") {
    const quest = getQuestDefinition(id);
    if (!quest) return null;
    return {
      xp: quest.xp,
      badgeId: quest.badge.id,
      badgeName: quest.badge.name[locale === "fa" ? "fa" : "en"],
      title: quest.title[locale === "fa" ? "fa" : "en"],
    };
  }
  const item = GALLERY_ITEMS.find((candidate) => candidate.id === id);
  if (!item) return null;
  return {
    xp: 10,
    badgeId: null,
    badgeName: null,
    title: item.title[locale === "fa" ? "fa" : "en"],
  };
}
