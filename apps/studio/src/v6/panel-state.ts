import { ensures, requires } from "./contracts";

export const V6_PANEL_IDS = ["search", "help", "problems", "simulator", "inspector"] as const;
export type PanelId = (typeof V6_PANEL_IDS)[number];

export const PANEL_MIN_WIDTH = 260;
export const PANEL_MAX_WIDTH = 300;
export const PANEL_DEFAULT_WIDTH = 284;

export interface PanelLayoutState {
  /** Only one panel is open at a time, so panels never overlap each other. */
  open: PanelId | null;
  pinned: boolean;
  width: number;
}

export type PanelAction =
  | { type: "open"; panel: PanelId; pinned?: boolean }
  | { type: "close" }
  | { type: "toggle"; panel: PanelId }
  | { type: "toggle-pin" }
  | { type: "resize"; width: number };

export function panelStorageKey(projectId: string): string {
  return `botforge.v6.panels.v1.${projectId}`;
}

/**
 * requires: no input (pure default).
 * ensures: valid closed panel state with clamped default width.
 */
export function defaultPanelState(): PanelLayoutState {
  const state: PanelLayoutState = {
    open: null,
    pinned: false,
    width: PANEL_DEFAULT_WIDTH,
  };
  ensures(validPanelState(state), "default panel state must be valid");
  return state;
}

function clampWidth(width: number): number {
  const safe = Number.isFinite(width) ? width : PANEL_DEFAULT_WIDTH;
  return Math.max(PANEL_MIN_WIDTH, Math.min(PANEL_MAX_WIDTH, Math.round(safe)));
}

function isPanelId(value: unknown): value is PanelId {
  return typeof value === "string" && (V6_PANEL_IDS as readonly string[]).includes(value);
}

/**
 * requires: state has a valid open id/null and width.
 * ensures: open panel (if any) is one of V6_PANEL_IDS, width is in
 * [260, 300], and pinned can only be true while a panel is open.
 */
export function validPanelState(state: PanelLayoutState): boolean {
  return (
    (state.open === null || isPanelId(state.open)) &&
    Number.isFinite(state.width) &&
    state.width >= PANEL_MIN_WIDTH &&
    state.width <= PANEL_MAX_WIDTH &&
    (!state.pinned || state.open !== null)
  );
}

/**
 * requires: state is valid and action is one of PanelAction.
 * ensures: returns a valid state; opening an unpinned panel replaces any
 * previously open panel; closing resets pinned; width stays clamped.
 */
export function reducePanel(state: PanelLayoutState, action: PanelAction): PanelLayoutState {
  requires(validPanelState(state), "panel state must be valid before reducing an action");
  requires(
    typeof action === "object" && action !== null && typeof action.type === "string",
    "panel action must be an object with a type",
  );
  let next: PanelLayoutState;
  switch (action.type) {
    case "open":
      requires(isPanelId(action.panel), "open action needs a known panel id");
      // Only one unpinned panel is open at a time by default: opening a panel
      // replaces the current one instead of stacking floating windows.
      next = { ...state, open: action.panel, pinned: action.pinned === true };
      break;
    case "close":
      next = { ...state, open: null, pinned: false };
      break;
    case "toggle":
      requires(isPanelId(action.panel), "toggle action needs a known panel id");
      next =
        state.open === action.panel
          ? { ...state, open: null, pinned: false }
          : { ...state, open: action.panel, pinned: false };
      break;
    case "toggle-pin":
      next =
        state.open === null ? { ...state, pinned: false } : { ...state, pinned: !state.pinned };
      break;
    case "resize":
      next = { ...state, width: clampWidth(action.width) };
      break;
    default:
      requires(false, "unknown panel action");
  }
  ensures(validPanelState(next), "reduced panel state must remain valid");
  return next;
}

export function loadPanelState(projectId: string): PanelLayoutState {
  requires(projectId.trim().length > 0, "project id is required to load panel state");
  const fallback = defaultPanelState();
  try {
    if (typeof window === "undefined") return fallback;
    const raw = window.localStorage.getItem(panelStorageKey(projectId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PanelLayoutState>;
    const candidate: PanelLayoutState = {
      open: isPanelId(parsed.open) ? parsed.open : null,
      pinned: parsed.pinned === true,
      width: clampWidth(Number(parsed.width)),
    };
    if (candidate.open === null) candidate.pinned = false;
    return validPanelState(candidate) ? candidate : fallback;
  } catch {
    return fallback;
  }
}

export function savePanelState(projectId: string, state: PanelLayoutState): void {
  requires(projectId.trim().length > 0, "project id is required to save panel state");
  requires(validPanelState(state), "only valid panel state may be persisted");
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(panelStorageKey(projectId), JSON.stringify(state));
  } catch {
    // Layout memory is optional; failing storage must never block editing.
  }
}
