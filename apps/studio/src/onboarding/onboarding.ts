export const ONBOARDING_STORAGE_KEY = "botforge.onboarding.v1";

export const ONBOARDING_STEPS = [
  "template",
  "rename",
  "break",
  "fix",
  "simulate",
  "export",
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

export interface OnboardingProgress {
  active: boolean;
  step: number;
  completed: boolean;
  skipped: boolean;
  projectId: string | null;
  updatedAt: string;
}

export function defaultOnboardingProgress(): OnboardingProgress {
  return {
    active: false,
    step: 0,
    completed: false,
    skipped: false,
    projectId: null,
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeOnboarding(raw: unknown): OnboardingProgress {
  if (!raw || typeof raw !== "object") {
    return defaultOnboardingProgress();
  }
  const record = raw as Record<string, unknown>;
  const step =
    typeof record.step === "number" && Number.isFinite(record.step)
      ? Math.min(ONBOARDING_STEPS.length - 1, Math.max(0, Math.trunc(record.step)))
      : 0;
  return {
    active: record.active === true,
    step,
    completed: record.completed === true,
    skipped: record.skipped === true,
    projectId: typeof record.projectId === "string" ? record.projectId : null,
    updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : new Date().toISOString(),
  };
}

export function loadOnboardingProgress(): OnboardingProgress {
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    return raw ? normalizeOnboarding(JSON.parse(raw)) : defaultOnboardingProgress();
  } catch {
    return defaultOnboardingProgress();
  }
}

export function saveOnboardingProgress(progress: OnboardingProgress): OnboardingProgress {
  const saved = { ...progress, updatedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Onboarding progress is best-effort; the screen still works.
  }
  return saved;
}

export function startOnboarding(projectId: string): OnboardingProgress {
  return {
    active: true,
    step: 0,
    completed: false,
    skipped: false,
    projectId,
    updatedAt: new Date().toISOString(),
  };
}

export function advanceOnboarding(
  progress: OnboardingProgress,
  step = progress.step + 1,
): OnboardingProgress {
  const nextStep = Math.min(ONBOARDING_STEPS.length - 1, Math.max(0, step));
  if (nextStep >= ONBOARDING_STEPS.length - 1) {
    return { ...progress, active: true, step: nextStep };
  }
  return { ...progress, active: true, step: nextStep };
}

export function completeOnboarding(progress: OnboardingProgress): OnboardingProgress {
  return { ...progress, active: false, completed: true, skipped: false };
}

export function skipOnboarding(progress: OnboardingProgress): OnboardingProgress {
  return { ...progress, active: false, skipped: true };
}

export function onboardingStepId(progress: OnboardingProgress): OnboardingStepId {
  return ONBOARDING_STEPS[Math.min(ONBOARDING_STEPS.length - 1, Math.max(0, progress.step))]!;
}
