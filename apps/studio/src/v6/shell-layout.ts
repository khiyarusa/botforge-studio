import { ensures, requires } from "./contracts";

export const V6_TOP_BAR_HEIGHT = 44;
export const V6_RIGHT_RAIL_WIDTH = 48;
export const V6_MIN_CANVAS_SHARE = 0.85;
export const V6_MIN_VIEWPORT = { width: 1024, height: 640 } as const;

export interface ViewportSize {
  width: number;
  height: number;
}

export interface CanvasRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * requires: viewport is at least 1024x640 (the smallest supported window).
 * ensures: default editing state (slim top bar + collapsed right rail, all
 * panels floating/closed) returns the canvas rect filling everything except
 * the top bar and the physical-right rail, with share >= 85%.
 */
export function defaultCanvasRect(viewport: ViewportSize): CanvasRect {
  requires(
    viewport.width >= V6_MIN_VIEWPORT.width && viewport.height >= V6_MIN_VIEWPORT.height,
    `viewport ${viewport.width}x${viewport.height} is below ${V6_MIN_VIEWPORT.width}x${V6_MIN_VIEWPORT.height}`,
  );
  const rect: CanvasRect = {
    x: 0,
    y: V6_TOP_BAR_HEIGHT,
    width: viewport.width - V6_RIGHT_RAIL_WIDTH,
    height: viewport.height - V6_TOP_BAR_HEIGHT,
  };
  ensures(rect.width > 0 && rect.height > 0, "canvas rect must have positive size");
  ensures(
    canvasShare(viewport, rect) >= V6_MIN_CANVAS_SHARE,
    "default canvas share must be >= 85%",
  );
  return rect;
}

/**
 * requires: viewport has positive area.
 * ensures: returns canvas area / viewport area clamped to [0, 1].
 */
export function canvasShare(viewport: ViewportSize, rect: CanvasRect): number {
  requires(viewport.width > 0 && viewport.height > 0, "viewport must have positive area");
  const share = (rect.width * rect.height) / (viewport.width * viewport.height);
  ensures(share >= 0 && share <= 1, "canvas share must be clamped to [0, 1]");
  return Math.max(0, Math.min(1, share));
}
