import type * as BlocklyTypes from "blockly/core";

import { Blockly } from "./blockly-runtime";

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface MagneticAdjustment {
  dx: number;
  dy: number;
  snappedX: boolean;
  snappedY: boolean;
}

export const MAGNET_THRESHOLD = 40;
export const CONNECT_ANIMATION_CLASS = "botforge-just-connected";
export const SNAP_SETTLE_CLASS = "botforge-snap-settling";
export const CONNECT_ANIMATION_MS = 420;
export const CULLING_THRESHOLD = 80;
export const CULLING_PADDING = 520;

export interface CullingViewport {
  left: number;
  top: number;
  width: number;
  height: number;
}

const sizeCache = new WeakMap<BlocklyTypes.Block, { width: number; height: number }>();

export interface CullingCandidate {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Chooses which top-level stacks need to exist in the DOM for the current
 * viewport. The canvas stays logically infinite, but a 1,000–5,000 block
 * workspace only paints the blocks near the viewport, keeping drags smooth.
 */
export function visibleTopLevelIds(
  candidates: readonly CullingCandidate[],
  viewport: CullingViewport,
  keepIds: readonly string[] = [],
  padding = CULLING_PADDING,
): Set<string> {
  const keep = new Set(keepIds);
  const visible = new Set<string>();
  const left = viewport.left - padding;
  const top = viewport.top - padding;
  const right = viewport.left + viewport.width + padding;
  const bottom = viewport.top + viewport.height + padding;
  for (const candidate of candidates) {
    const candidateRight = candidate.x + Math.max(1, candidate.width);
    const candidateBottom = candidate.y + Math.max(1, candidate.height);
    if (
      keep.has(candidate.id) ||
      (candidateRight >= left &&
        candidate.x <= right &&
        candidateBottom >= top &&
        candidate.y <= bottom)
    ) {
      visible.add(candidate.id);
    }
  }
  return visible;
}

/**
 * Finds the nearest visual alignment for a dragged top-level block. This is
 * deliberately pure so snapping rules (x/y independently, distance threshold)
 * stay fast and testable while Blockly keeps ownership of real connections.
 */
export function magneticFeedback(adjustment: MagneticAdjustment): "snap" | "none" {
  return adjustment.snappedX || adjustment.snappedY ? "snap" : "none";
}

export function magneticAdjustment(
  position: CanvasPoint,
  neighbours: readonly CanvasPoint[],
  threshold = MAGNET_THRESHOLD,
): MagneticAdjustment {
  let bestX = 0;
  let bestXDistance = threshold + 1;
  let bestY = 0;
  let bestYDistance = threshold + 1;

  for (const neighbour of neighbours) {
    const dx = neighbour.x - position.x;
    const dy = neighbour.y - position.y;
    if (Math.abs(dx) <= threshold && Math.abs(dx) < bestXDistance) {
      bestX = dx;
      bestXDistance = Math.abs(dx);
    }
    if (Math.abs(dy) <= threshold && Math.abs(dy) < bestYDistance) {
      bestY = dy;
      bestYDistance = Math.abs(dy);
    }
  }

  const snappedX = bestXDistance <= threshold;
  const snappedY = bestYDistance <= threshold;
  return {
    dx: snappedX ? bestX : 0,
    dy: snappedY ? bestY : 0,
    snappedX,
    snappedY,
  };
}

/**
 * Aligns a free (unconnected) block to nearby top-level blocks after a drag.
 * Only top-level blocks move, so dragging a stack never tears apart children.
 */
export function applyMagneticAlignment(
  workspace: BlocklyTypes.Workspace,
  blockId: string,
  threshold = MAGNET_THRESHOLD,
  animate = true,
): MagneticAdjustment {
  const block = workspace.getBlockById(blockId);
  if (!block || block.getParent()) {
    return { dx: 0, dy: 0, snappedX: false, snappedY: false };
  }
  const position = block.getRelativeToSurfaceXY();
  const neighbours = workspace
    .getTopBlocks(false)
    .filter((candidate) => candidate.id !== blockId)
    .map((candidate) => {
      const candidatePosition = candidate.getRelativeToSurfaceXY();
      return { x: candidatePosition.x, y: candidatePosition.y };
    });
  const adjustment = magneticAdjustment(position, neighbours, threshold);
  if (adjustment.dx !== 0 || adjustment.dy !== 0) {
    block.moveBy(adjustment.dx, adjustment.dy);
  }
  if (animate && magneticFeedback(adjustment) === "snap" && block instanceof Blockly.BlockSvg) {
    const svg = block.getSvgRoot();
    if (svg) {
      svg.classList.remove(SNAP_SETTLE_CLASS);
      svg.classList.add(SNAP_SETTLE_CLASS);
      if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
        window.setTimeout(() => svg.classList.remove(SNAP_SETTLE_CLASS), 360);
      }
    }
  }
  return adjustment;
}

/** Adds a short, reduced-motion-safe connection sparkle to a connected stack. */
export function flashBlockConnection(block: BlocklyTypes.Block, animate = true): void {
  if (!animate || !(block instanceof Blockly.BlockSvg)) {
    return;
  }
  const root = block.getRootBlock();
  if (!(root instanceof Blockly.BlockSvg)) {
    return;
  }
  const svg = root.getSvgRoot();
  if (!svg) {
    return;
  }
  svg.classList.remove(CONNECT_ANIMATION_CLASS);
  // Re-add in the next frame so repeated snaps replay the animation cleanly.
  if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(() => {
      svg.classList.add(CONNECT_ANIMATION_CLASS);
      window.setTimeout(() => svg.classList.remove(CONNECT_ANIMATION_CLASS), CONNECT_ANIMATION_MS);
    });
  } else {
    svg.classList.add(CONNECT_ANIMATION_CLASS);
  }
}

/** Tunes Blockly's built-in connection magnets to match the clay block feel. */
export function tuneBlocklyMagnets(): void {
  Blockly.config.snapRadius = 44;
  Blockly.config.connectingSnapRadius = 44;
  Blockly.config.currentConnectionPreference = 12;
}

/**
 * Applies viewport culling to an SVG workspace. Headless test workspaces and
 * small projects are left untouched so the editor and Blockly stay happy.
 */
export function updateBlockCulling(
  workspace: BlocklyTypes.Workspace,
  keepIds: readonly string[] = [],
): { visible: number; hidden: number } {
  const topBlocks = workspace.getTopBlocks(false);
  const hiddenState = { visible: topBlocks.length, hidden: 0 };
  if (topBlocks.length <= CULLING_THRESHOLD || !(workspace instanceof Blockly.WorkspaceSvg)) {
    return hiddenState;
  }

  let viewport: CullingViewport | null = null;
  try {
    const region = workspace.getMetricsManager().getViewMetrics(true);
    viewport = {
      left: region.left,
      top: region.top,
      width: region.width,
      height: region.height,
    };
  } catch {
    viewport = null;
  }
  if (!viewport || !Number.isFinite(viewport.left) || viewport.width <= 0) {
    return hiddenState;
  }

  const selected = Blockly.common.getSelected();
  const selectedRootId =
    selected &&
    typeof (selected as unknown as { getRootBlock?: () => { id?: string } }).getRootBlock ===
      "function"
      ? (selected as unknown as { getRootBlock: () => { id?: string } }).getRootBlock().id
      : undefined;
  const candidates: CullingCandidate[] = topBlocks.map((block) => {
    const position = block.getRelativeToSurfaceXY();
    let size = sizeCache.get(block);
    if (!size) {
      size =
        block instanceof Blockly.BlockSvg ? block.getHeightWidth() : { width: 200, height: 100 };
      sizeCache.set(block, size);
    }
    return {
      id: block.id,
      x: position.x,
      y: position.y,
      width: size.width,
      height: size.height,
    };
  });
  const visible = visibleTopLevelIds(candidates, viewport, [
    ...keepIds,
    ...(selectedRootId ? [selectedRootId] : []),
  ]);
  let visibleCount = 0;
  let hiddenCount = 0;
  for (const block of topBlocks) {
    if (!(block instanceof Blockly.BlockSvg)) {
      continue;
    }
    const shouldShow = visible.has(block.id);
    const svg = block.getSvgRoot();
    if (svg) {
      const nextDisplay = shouldShow ? "" : "none";
      if (svg.style.display !== nextDisplay) {
        svg.style.display = nextDisplay;
      }
    }
    if (shouldShow) visibleCount += 1;
    else hiddenCount += 1;
  }
  return { visible: visibleCount, hidden: hiddenCount };
}
