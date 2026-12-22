import { describe, expect, it } from "vitest";

import {
  ONBOARDING_STEPS,
  ONBOARDING_STORAGE_KEY,
  advanceOnboarding,
  completeOnboarding,
  defaultOnboardingProgress,
  loadOnboardingProgress,
  normalizeOnboarding,
  onboardingStepId,
  saveOnboardingProgress,
  skipOnboarding,
  startOnboarding,
} from "./onboarding";

describe("first 10 minutes onboarding state", () => {
  it("starts at template, clamps steps and reports step names", () => {
    const started = startOnboarding("project-1");
    expect(started).toMatchObject({
      active: true,
      step: 0,
      completed: false,
      skipped: false,
      projectId: "project-1",
    });
    expect(onboardingStepId(started)).toBe("template");
    for (let index = 0; index < ONBOARDING_STEPS.length; index += 1) {
      const stepped = advanceOnboarding(started, index);
      expect(stepped.step).toBe(index);
      expect(onboardingStepId(stepped)).toBe(ONBOARDING_STEPS[index]);
    }
    expect(advanceOnboarding(started, 99).step).toBe(ONBOARDING_STEPS.length - 1);
    expect(advanceOnboarding(started, -5).step).toBe(0);
  });

  it("completes and skips cleanly", () => {
    const started = advanceOnboarding(startOnboarding("p"), 4);
    expect(onboardingStepId(started)).toBe("simulate");
    const done = completeOnboarding(started);
    expect(done).toMatchObject({ active: false, completed: true, skipped: false });
    const skipped = skipOnboarding(started);
    expect(skipped).toMatchObject({ active: false, completed: false, skipped: true });
  });

  it("normalizes hostile persisted values and survives bad JSON", () => {
    const defaults = defaultOnboardingProgress();
    expect(normalizeOnboarding(null)).toEqual({ ...defaults, updatedAt: expect.any(String) });
    expect(normalizeOnboarding({ active: "yes", step: Number.NaN, projectId: 42 })).toMatchObject({
      active: false,
      step: 0,
      projectId: null,
    });
    expect(normalizeOnboarding({ step: 999, active: true, projectId: "p" }).step).toBe(
      ONBOARDING_STEPS.length - 1,
    );
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "{bad json");
    const fallback = loadOnboardingProgress();
    expect(fallback).toMatchObject({
      active: false,
      step: 0,
      completed: false,
      skipped: false,
      projectId: null,
    });
    expect(fallback.updatedAt).toBeTruthy();
  });

  it("persists resumable progress so reload resumes the same step", () => {
    const progress = saveOnboardingProgress(advanceOnboarding(startOnboarding("p-42"), 3));
    expect(progress.step).toBe(3);
    const loaded = loadOnboardingProgress();
    expect(loaded).toMatchObject({
      active: true,
      step: 3,
      projectId: "p-42",
      completed: false,
      skipped: false,
    });
    expect(loaded.updatedAt).toBeTruthy();
  });
});
