import { ensures, requires } from "./contracts";

/**
 * Stage 63 motion system.
 *
 * BotForge's motion language is deliberately small:
 * - motion only answers "what just changed?";
 * - every chrome animation stays at or below 240 ms;
 * - reduced/off and OS prefers-reduced-motion apply state changes instantly;
 * - every animation run has a terminal state and can be interrupted safely.
 */
export const MOTION_SETTINGS = ["on", "reduced", "off"] as const;
export type MotionSetting = (typeof MOTION_SETTINGS)[number];

export type MotionLevel = "full" | "reduced" | "off";

/** Durations in ms (chrome <= 240 ms; see docs/92-motion-identity.md). */
export const MOTION_DURATIONS = {
  chromeMs: 140,
  baseMs: 220,
  blockLandMs: 240,
  wireDrawMs: 220,
  targetGlowMs: 180,
  runPulseMs: 240,
  sparkMs: 240,
  panelMs: 200,
  helpFadeMs: 180,
  homeStepMs: 45,
  highlightGlideMs: 220,
} as const;

export const MAX_CHROME_MOTION_MS = 240;

/**
 * requires: nothing (total over unknown persisted values).
 * ensures: always returns one of "on", "reduced", "off". Legacy boolean
 * `reduceMotion: true` migrates to "reduced"; invalid/missing values become "on".
 */
export function normalizeMotionSetting(
  value: unknown,
  legacyReduceMotion?: unknown,
): MotionSetting {
  if (typeof value === "string" && (MOTION_SETTINGS as readonly string[]).includes(value)) {
    return value as MotionSetting;
  }
  if (legacyReduceMotion === true) return "reduced";
  return "on";
}

/**
 * requires: setting is a MotionSetting.
 * ensures: OS reduce-motion maps full motion to reduced, while an explicit
 * "off" stays off; result is always a valid MotionLevel.
 */
export function effectiveMotion(
  setting: MotionSetting,
  osPrefersReducedMotion: boolean,
): MotionLevel {
  requires(
    (MOTION_SETTINGS as readonly string[]).includes(setting),
    "motion setting must be on, reduced or off",
  );
  if (setting === "off") return "off";
  if (setting === "reduced" || osPrefersReducedMotion) return "reduced";
  return "full";
}

/** requires: setting is valid. ensures: true only when travel/spring animations may run. */
export function motionActive(setting: MotionSetting, osPrefersReducedMotion: boolean): boolean {
  return effectiveMotion(setting, osPrefersReducedMotion) === "full";
}

export function osPrefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export type MotionRunStatus = "running" | "finished" | "interrupted" | "disabled";

export interface MotionRunState {
  className: string;
  durationMs: number;
  elapsedMs: number;
  status: MotionRunStatus;
}

/**
 * requires: className is non-empty and durationMs is a finite positive number.
 * ensures: reduced/off starts in "disabled" terminal state; full motion starts
 * "running" with elapsed 0 and class visible.
 */
export function beginMotion(
  className: string,
  durationMs: number,
  setting: MotionSetting,
  osReduced: boolean,
): MotionRunState {
  requires(className.trim().length > 0, "motion class name is required");
  requires(
    Number.isFinite(durationMs) && durationMs > 0,
    "motion duration must be a positive finite number",
  );
  const enabled = motionActive(setting, osReduced);
  const state: MotionRunState = {
    className,
    durationMs,
    elapsedMs: 0,
    status: enabled ? "running" : "disabled",
  };
  ensures(!motionClassHeld(state) || state.status === "running", "start state must be coherent");
  return state;
}

/** requires: state came from beginMotion/advanceMotion/interruptMotion. ensures: never resurrects a terminal run. */
export function advanceMotion(state: MotionRunState, deltaMs: number): MotionRunState {
  requires(state !== null && typeof state === "object", "motion state is required");
  if (state.status !== "running") return state;
  const delta = Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs : 0;
  const elapsedMs = Math.min(state.durationMs, state.elapsedMs + delta);
  return {
    ...state,
    elapsedMs,
    status: elapsedMs >= state.durationMs ? "finished" : "running",
  };
}

/** requires: any valid motion state. ensures: terminal "interrupted" state releases the class immediately. */
export function interruptMotion(state: MotionRunState): MotionRunState {
  requires(state !== null && typeof state === "object", "motion state is required");
  if (state.status === "disabled" || state.status === "finished") return state;
  return {
    ...state,
    elapsedMs: state.durationMs,
    status: "interrupted",
  };
}

/** requires: any valid motion state. ensures: terminal "finished" state releases the class. */
export function finishMotion(state: MotionRunState): MotionRunState {
  requires(state !== null && typeof state === "object", "motion state is required");
  if (state.status === "disabled") return state;
  return {
    ...state,
    elapsedMs: state.durationMs,
    status: "finished",
  };
}

/** requires: state is a MotionRunState. ensures: class is held only while actively running. */
export function motionClassHeld(state: MotionRunState): boolean {
  return state.status === "running";
}

/** requires: state is terminal or running. ensures: true only for terminal states. */
export function motionRunTerminal(state: MotionRunState): boolean {
  return state.status !== "running";
}

const classTimers = new WeakMap<object, Map<string, ReturnType<typeof setTimeout>>>();

/**
 * requires: target is a DOM-like element or null; durationMs > 0.
 * ensures: when motion is not full, no class is added (state is instantly final);
 * when active, class is added now and always removed by the timer or cancel().
 */
export function playMotionClass(
  target: { classList: { add(name: string): void; remove(name: string): void } } | null | undefined,
  className: string,
  durationMs: number,
  active: boolean,
): () => void {
  requires(className.trim().length > 0, "motion class name is required");
  requires(
    Number.isFinite(durationMs) && durationMs > 0,
    "motion duration must be a positive finite number",
  );
  if (!target || !active) return () => undefined;
  let timers = classTimers.get(target);
  if (!timers) {
    timers = new Map();
    classTimers.set(target, timers);
  }
  const previous = timers.get(className);
  if (previous !== undefined) clearTimeout(previous);
  target.classList.remove(className);
  target.classList.add(className);
  const timer = setTimeout(() => {
    target.classList.remove(className);
    timers?.delete(className);
  }, durationMs);
  timers.set(className, timer);
  return () => {
    clearTimeout(timer);
    target.classList.remove(className);
    timers?.delete(className);
  };
}
