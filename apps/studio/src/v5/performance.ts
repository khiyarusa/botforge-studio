export interface V5PerformanceBudgets {
  coldStartMs: number;
  projectOpen500Ms: number;
  projectOpen2000Ms: number;
  validate2000Ms: number;
  idleRamMb: number;
  installerMb: number;
  interactionFrameMs: number;
  totalJsGzipBytes: number;
  entryJsGzipBytes: number;
}

export const V5_PERFORMANCE_BUDGETS: V5PerformanceBudgets = {
  coldStartMs: 1500,
  projectOpen500Ms: 300,
  projectOpen2000Ms: 900,
  validate2000Ms: 900,
  idleRamMb: 160,
  installerMb: 14,
  interactionFrameMs: 16.7,
  totalJsGzipBytes: 499 * 1024,
  entryJsGzipBytes: 162 * 1024,
};

export interface V5PerformanceReport {
  generatedAt: string;
  projectOpen500Ms: number;
  projectOpen2000Ms: number;
  validate2000Ms: number;
  virtualizationMs: number;
  stressBlocks: number;
  stressTables: number;
  visibleTopLevels: number;
  budgets: V5PerformanceBudgets;
  withinBudget: boolean;
}

export interface WeakProfile {
  throttled: boolean;
  lowRam: boolean;
  reducedMotion: boolean;
  lowEndGpu: boolean;
}

export interface AdaptiveQuality {
  motion: "full" | "reduced" | "none";
  minimap: boolean;
  particles: boolean;
  iconSet: "full" | "compact";
  canvasPadding: number;
  loadingMessage: { en: string; fa: string };
}

export function adaptiveQuality(profile: WeakProfile): AdaptiveQuality {
  const weak = profile.lowRam || profile.lowEndGpu || profile.throttled;
  if (profile.reducedMotion) {
    return {
      motion: "none",
      minimap: false,
      particles: false,
      iconSet: weak ? "compact" : "full",
      canvasPadding: weak ? 240 : 520,
      loadingMessage: { en: "Getting things ready…", fa: "در حال آماده‌سازی…" },
    };
  }
  return {
    motion: "full",
    minimap: !weak,
    particles: !weak,
    iconSet: weak ? "compact" : "full",
    canvasPadding: weak ? 280 : 520,
    loadingMessage: { en: "Getting things ready…", fa: "در حال آماده‌سازی…" },
  };
}

export function isWithinV5PerformanceBudget(measured: {
  projectOpen500Ms: number;
  projectOpen2000Ms: number;
  validate2000Ms: number;
  idleRamMb?: number;
  totalJsGzipBytes?: number;
  entryJsGzipBytes?: number;
}): boolean {
  if (measured.projectOpen500Ms > V5_PERFORMANCE_BUDGETS.projectOpen500Ms) return false;
  if (measured.projectOpen2000Ms > V5_PERFORMANCE_BUDGETS.projectOpen2000Ms) return false;
  if (measured.validate2000Ms > V5_PERFORMANCE_BUDGETS.validate2000Ms) return false;
  if (measured.idleRamMb !== undefined && measured.idleRamMb > V5_PERFORMANCE_BUDGETS.idleRamMb) {
    return false;
  }
  if (
    measured.totalJsGzipBytes !== undefined &&
    measured.totalJsGzipBytes > V5_PERFORMANCE_BUDGETS.totalJsGzipBytes
  ) {
    return false;
  }
  if (
    measured.entryJsGzipBytes !== undefined &&
    measured.entryJsGzipBytes > V5_PERFORMANCE_BUDGETS.entryJsGzipBytes
  ) {
    return false;
  }
  return true;
}
