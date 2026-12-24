import { afterEach, describe, expect, it, vi } from "vitest";

import { loadSettings, saveSettings, SETTINGS_STORAGE_KEY, defaultSettings } from "../settings";
import { ContractError } from "../v6/contracts";
import {
  MAX_CHROME_MOTION_MS,
  MOTION_DURATIONS,
  MOTION_SETTINGS,
  advanceMotion,
  beginMotion,
  effectiveMotion,
  finishMotion,
  interruptMotion,
  motionActive,
  motionClassHeld,
  motionRunTerminal,
  normalizeMotionSetting,
  playMotionClass,
  type MotionSetting,
} from "../v6/motion";

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

afterEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
});

describe("v6 motion settings state machine", () => {
  it("normalizes every persisted value to on/reduced/off", () => {
    const random = makeRandom(0x6000_0063);
    const junk: unknown[] = [null, undefined, 0, 1, true, false, "", "on", "off", {}, []];
    for (let index = 0; index < 200; index += 1) {
      const value = index % 5 === 0 ? junk[Math.floor(random() * junk.length)] : `junk-${index}`;
      const normalized = normalizeMotionSetting(value, random() > 0.5);
      expect(MOTION_SETTINGS).toContain(normalized);
    }
    expect(normalizeMotionSetting("off")).toBe("off");
    expect(normalizeMotionSetting(undefined, true)).toBe("reduced");
    expect(normalizeMotionSetting(undefined, false)).toBe("on");
    expect(normalizeMotionSetting("reduced", false)).toBe("reduced");
  });

  it("maps OS prefers-reduced-motion and explicit settings to effective levels", () => {
    expect(effectiveMotion("on", false)).toBe("full");
    expect(effectiveMotion("on", true)).toBe("reduced");
    expect(effectiveMotion("reduced", false)).toBe("reduced");
    expect(effectiveMotion("off", false)).toBe("off");
    expect(effectiveMotion("off", true)).toBe("off");
    expect(motionActive("on", false)).toBe(true);
    expect(motionActive("on", true)).toBe(false);
    expect(motionActive("reduced", false)).toBe(false);
    expect(motionActive("off", false)).toBe(false);
    expect(() => effectiveMotion("neon" as MotionSetting, false)).toThrow(ContractError);
  });

  it("persists all three modes and migrates legacy reduceMotion booleans", () => {
    for (const motion of MOTION_SETTINGS) {
      saveSettings({ ...defaultSettings, motion, reduceMotion: motion !== "on" });
      const loaded = loadSettings();
      expect(loaded.motion).toBe(motion);
      expect(loaded.reduceMotion).toBe(motion !== "on");
    }
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ reduceMotion: true }));
    expect(loadSettings().motion).toBe("reduced");
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ motion: "off" }));
    expect(loadSettings()).toMatchObject({ motion: "off", reduceMotion: true });
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, "{broken");
    expect(loadSettings().motion).toBe("on");
  });
});

describe("v6 motion interruptible lifecycle", () => {
  it("never leaves a class held after any interruption timing", () => {
    const random = makeRandom(0x6000_0064);
    for (let run = 0; run < 500; run += 1) {
      const setting = MOTION_SETTINGS[Math.floor(random() * MOTION_SETTINGS.length)]!;
      const osReduced = random() > 0.65;
      const durationMs = Math.max(1, Math.round(random() * 400));
      let state = beginMotion("v6-test-motion", durationMs, setting, osReduced);
      const enabled = motionActive(setting, osReduced);
      expect(state.status).toBe(enabled ? "running" : "disabled");
      expect(motionClassHeld(state)).toBe(enabled);

      const actions = 1 + Math.floor(random() * 6);
      for (let step = 0; step < actions; step += 1) {
        const roll = random();
        if (roll < 0.5) {
          state = advanceMotion(state, Math.round(random() * 200));
        } else if (roll < 0.8) {
          state = interruptMotion(state);
        } else {
          state = finishMotion(state);
        }
        expect(state.elapsedMs).toBeGreaterThanOrEqual(0);
        expect(state.elapsedMs).toBeLessThanOrEqual(durationMs);
        if (motionRunTerminal(state)) {
          expect(motionClassHeld(state)).toBe(false);
          const snapshot = state;
          expect(advanceMotion(state, 500)).toEqual(snapshot);
          expect(interruptMotion(state)).toEqual(snapshot);
        }
      }
      const interrupted = interruptMotion(state);
      expect(motionClassHeld(interrupted)).toBe(false);
      expect(motionRunTerminal(interrupted)).toBe(true);
    }
    expect(() => beginMotion("", 100, "on", false)).toThrow(ContractError);
    expect(() => beginMotion("x", 0, "on", false)).toThrow(ContractError);
  });

  it("keeps chrome durations at or below 240ms and cleans up DOM classes", () => {
    for (const duration of Object.values(MOTION_DURATIONS)) {
      expect(duration).toBeLessThanOrEqual(MAX_CHROME_MOTION_MS);
    }
    vi.useFakeTimers();
    const classes = new Set<string>();
    const target = {
      classList: {
        add: (name: string) => classes.add(name),
        remove: (name: string) => classes.delete(name),
      },
    };
    expect(playMotionClass(target, "botforge-success-spark", 240, false)).toBeTypeOf("function");
    expect(classes.size).toBe(0);
    playMotionClass(target, "v6-timer-test", 240, true);
    expect(classes.has("v6-timer-test")).toBe(true);
    vi.advanceTimersByTime(239);
    expect(classes.has("v6-timer-test")).toBe(true);
    vi.advanceTimersByTime(1);
    expect(classes.has("v6-timer-test")).toBe(false);
    const cancelSpark = playMotionClass(target, "botforge-success-spark", 240, true);
    expect(classes.has("botforge-success-spark")).toBe(true);
    cancelSpark();
    expect(classes.has("botforge-success-spark")).toBe(false);
    playMotionClass(target, "botforge-block-land", 240, true);
    const cancelLand = playMotionClass(target, "botforge-block-land", 240, true);
    expect(classes.has("botforge-block-land")).toBe(true);
    cancelLand();
    expect(classes.has("botforge-block-land")).toBe(false);
  });
});
