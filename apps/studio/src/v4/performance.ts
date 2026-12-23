export interface V4PerformanceBudgets {
  coldStartMs: number;
  projectOpenMs: number;
  idleRamMb: number;
  installerMb: number;
  interactionFrameMs: number;
  totalJsGzipBytes: number;
  entryJsGzipBytes: number;
}

export const V4_PERFORMANCE_BUDGETS: V4PerformanceBudgets = {
  coldStartMs: 2000,
  projectOpenMs: 1000,
  idleRamMb: 180,
  installerMb: 15,
  interactionFrameMs: 16.7,
  totalJsGzipBytes: 500 * 1024,
  entryJsGzipBytes: 200 * 1024,
};

export interface V4PerformanceReport {
  generatedAt: string;
  projectOpenMs: number;
  validate1000Ms: number;
  snapshotDiff500Ms: number;
  budgets: V4PerformanceBudgets;
  withinBudget: boolean;
}

export function scheduleIdleTask(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  const idleWindow = window as unknown as {
    requestIdleCallback?: (cb: () => void, options?: { timeout?: number }) => number;
    cancelIdleCallback?: (handle: number) => void;
  };
  if (typeof idleWindow.requestIdleCallback === "function") {
    const handle = idleWindow.requestIdleCallback(() => callback(), { timeout: 1200 });
    return () => idleWindow.cancelIdleCallback?.(handle);
  }
  const timer = window.setTimeout(callback, 0);
  return () => window.clearTimeout(timer);
}

export function isWithinV4PerformanceBudget(measured: {
  projectOpenMs: number;
  coldStartMs?: number;
  idleRamMb?: number;
}): boolean {
  if (measured.projectOpenMs > V4_PERFORMANCE_BUDGETS.projectOpenMs) return false;
  if (
    measured.coldStartMs !== undefined &&
    measured.coldStartMs > V4_PERFORMANCE_BUDGETS.coldStartMs
  ) {
    return false;
  }
  if (measured.idleRamMb !== undefined && measured.idleRamMb > V4_PERFORMANCE_BUDGETS.idleRamMb) {
    return false;
  }
  return true;
}

export function lazyPanelFallbackLabel(locale: string): string {
  return locale === "fa" ? "در حال آماده‌سازی…" : "Getting ready…";
}
