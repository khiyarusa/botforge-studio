import {
  COMMUNITY_BLOCKED_KEY,
  COMMUNITY_MODERATION_KEY,
  COMMUNITY_RATE_LIMIT_KEY,
  COMMUNITY_REVIEWS_KEY,
  COMMUNITY_TRUSTED_UNSIGNED_KEY,
  type CommunityRatings,
  type TemplateLineage,
  type TemplatePackage,
  rateItem,
} from "./model";

export const REVIEW_MIN_LENGTH = 4;
export const REVIEW_MAX_LENGTH = 280;
export const REVIEW_MAX_PER_ITEM = 20;
export const REVIEW_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const RATING_BURST_WINDOW_MS = 60_000;
export const RATING_BURST_MAX = 3;

export type ReportReason = "spam" | "unsafe" | "stolen" | "broken" | "other";
export type ModerationAction = "dismiss" | "hide" | "block";

export interface CommunityReview {
  id: string;
  itemId: string;
  author: string;
  stars: number;
  text: string;
  createdAt: string;
  status: "visible" | "hidden";
}

export type CommunityReviews = Record<string, CommunityReview[]>;

export interface ModerationReport {
  id: string;
  itemId: string;
  itemName: string;
  reason: ReportReason;
  detail: string;
  createdAt: string;
  status: "pending" | "dismissed" | "hidden" | "blocked";
  resolvedAt?: string;
}

export interface ModerationState {
  reports: ModerationReport[];
}

export interface BlockedItems {
  [itemId: string]: { blockedAt: string; reason: string };
}

export interface RateLimitLog {
  [itemId: string]: number[];
}

export type ReviewErrorCode =
  | "stars"
  | "short"
  | "long"
  | "author"
  | "unsafe"
  | "rate-limited"
  | "duplicate"
  | "limit"
  | "blocked";

const UNSAFE_REVIEW_PATTERNS: readonly RegExp[] = [
  /https?:\/\//i,
  /www\./i,
  /\b(?:token|secret|password|api[_-]?key)\s*[:=]\s*\S+/i,
  /\b(?:ghp_|github_pat_|sk-|AKIA)[A-Za-z0-9_-]{8,}/,
  /<\s*(?:script|iframe)/i,
  /\b(?:porn|casino|crypto\s+giveaway)\b/i,
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStorage<T>(key: string, normalize: (value: unknown) => T, fallback: T): T {
  try {
    if (typeof window === "undefined") return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return normalize(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function normalizeReviews(value: unknown): CommunityReviews {
  if (!isRecord(value)) return {};
  const reviews: CommunityReviews = {};
  for (const [itemId, list] of Object.entries(value)) {
    if (!Array.isArray(list)) continue;
    const valid: CommunityReview[] = [];
    for (const item of list) {
      if (
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.author === "string" &&
        typeof item.text === "string" &&
        typeof item.createdAt === "string" &&
        typeof item.stars === "number" &&
        item.stars >= 1 &&
        item.stars <= 5 &&
        item.text.length <= REVIEW_MAX_LENGTH
      ) {
        valid.push({
          id: item.id,
          itemId,
          author: item.author,
          stars: Math.round(item.stars),
          text: item.text,
          createdAt: item.createdAt,
          status: item.status === "hidden" ? "hidden" : "visible",
        });
      }
    }
    if (valid.length > 0) reviews[itemId] = valid;
  }
  return reviews;
}

export function loadCommunityReviews(): CommunityReviews {
  return readStorage(COMMUNITY_REVIEWS_KEY, normalizeReviews, {});
}

export function saveCommunityReviews(reviews: CommunityReviews): boolean {
  return writeStorage(COMMUNITY_REVIEWS_KEY, reviews);
}

export function loadModerationState(): ModerationState {
  return readStorage<ModerationState>(
    COMMUNITY_MODERATION_KEY,
    (value) => {
      if (!isRecord(value) || !Array.isArray(value.reports)) return { reports: [] };
      const reports: ModerationReport[] = [];
      for (const item of value.reports) {
        if (
          isRecord(item) &&
          typeof item.id === "string" &&
          typeof item.itemId === "string" &&
          typeof item.itemName === "string" &&
          typeof item.detail === "string" &&
          typeof item.createdAt === "string" &&
          ["spam", "unsafe", "stolen", "broken", "other"].includes(String(item.reason)) &&
          ["pending", "dismissed", "hidden", "blocked"].includes(String(item.status))
        ) {
          reports.push({
            id: item.id,
            itemId: item.itemId,
            itemName: item.itemName,
            reason: item.reason as ReportReason,
            detail: item.detail.slice(0, 200),
            createdAt: item.createdAt,
            status: item.status as ModerationReport["status"],
            ...(typeof item.resolvedAt === "string" ? { resolvedAt: item.resolvedAt } : {}),
          });
        }
      }
      return { reports };
    },
    { reports: [] },
  );
}

export function saveModerationState(state: ModerationState): boolean {
  return writeStorage(COMMUNITY_MODERATION_KEY, state);
}

export function loadBlockedItems(): BlockedItems {
  return readStorage<BlockedItems>(
    COMMUNITY_BLOCKED_KEY,
    (value) => {
      if (!isRecord(value)) return {};
      const blocked: BlockedItems = {};
      for (const [itemId, item] of Object.entries(value)) {
        if (isRecord(item) && typeof item.blockedAt === "string") {
          blocked[itemId] = {
            blockedAt: item.blockedAt,
            reason: typeof item.reason === "string" ? item.reason : "moderation",
          };
        }
      }
      return blocked;
    },
    {},
  );
}

export function saveBlockedItems(blocked: BlockedItems): boolean {
  return writeStorage(COMMUNITY_BLOCKED_KEY, blocked);
}

export function loadRateLimitLog(): RateLimitLog {
  return readStorage<RateLimitLog>(
    COMMUNITY_RATE_LIMIT_KEY,
    (value) => {
      if (!isRecord(value)) return {};
      const log: RateLimitLog = {};
      for (const [itemId, times] of Object.entries(value)) {
        if (Array.isArray(times)) {
          const clean = times.filter(
            (time): time is number => typeof time === "number" && Number.isFinite(time),
          );
          if (clean.length > 0) log[itemId] = clean.slice(-20);
        }
      }
      return log;
    },
    {},
  );
}

export function saveRateLimitLog(log: RateLimitLog): boolean {
  return writeStorage(COMMUNITY_RATE_LIMIT_KEY, log);
}

export function loadTrustedUnsigned(): string[] {
  return readStorage<string[]>(
    COMMUNITY_TRUSTED_UNSIGNED_KEY,
    (value) =>
      Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string").slice(0, 200)
        : [],
    [],
  );
}

export function saveTrustedUnsigned(items: string[]): boolean {
  return writeStorage(COMMUNITY_TRUSTED_UNSIGNED_KEY, [...new Set(items)].slice(0, 200));
}

export function isItemBlocked(blocked: BlockedItems, itemId: string): boolean {
  return Boolean(blocked[itemId]);
}

export function blockCommunityItem(
  blocked: BlockedItems,
  itemId: string,
  reason: string,
  now = Date.now(),
): BlockedItems {
  return {
    ...blocked,
    [itemId]: { blockedAt: new Date(now).toISOString(), reason: reason.slice(0, 80) },
  };
}

export function unblockCommunityItem(blocked: BlockedItems, itemId: string): BlockedItems {
  const next = { ...blocked };
  delete next[itemId];
  return next;
}

export function validateReviewDraft(input: {
  stars: number;
  text: string;
  author: string;
}): ReviewErrorCode | null {
  if (!Number.isInteger(input.stars) || input.stars < 1 || input.stars > 5) {
    return "stars";
  }
  const text = input.text.trim();
  if (text.length < REVIEW_MIN_LENGTH) return "short";
  if (text.length > REVIEW_MAX_LENGTH) return "long";
  const author = input.author.trim();
  if (author.length < 2 || author.length > 40) return "author";
  if (UNSAFE_REVIEW_PATTERNS.some((pattern) => pattern.test(text) || pattern.test(author))) {
    return "unsafe";
  }
  return null;
}

export function submitReview(
  reviews: CommunityReviews,
  rateLog: RateLimitLog,
  input: {
    itemId: string;
    stars: number;
    text: string;
    author: string;
    now?: number;
  },
  blocked: BlockedItems = {},
):
  | { ok: true; reviews: CommunityReviews; rateLog: RateLimitLog; review: CommunityReview }
  | { ok: false; reviews: CommunityReviews; rateLog: RateLimitLog; error: ReviewErrorCode } {
  const now = input.now ?? Date.now();
  const list = reviews[input.itemId] ?? [];
  const reject = (error: ReviewErrorCode) => ({
    ok: false as const,
    reviews,
    rateLog,
    error,
  });
  if (isItemBlocked(blocked, input.itemId)) return reject("blocked");
  const draftError = validateReviewDraft(input);
  if (draftError) return reject(draftError);
  const visible = list.filter((review) => review.status === "visible");
  if (visible.length >= REVIEW_MAX_PER_ITEM) return reject("limit");
  const lastSubmission = (rateLog[input.itemId] ?? []).at(-1) ?? 0;
  if (lastSubmission > 0 && now - lastSubmission < REVIEW_COOLDOWN_MS) {
    return reject("rate-limited");
  }
  const normalized = input.text.trim().toLowerCase();
  if (visible.some((review) => review.text.trim().toLowerCase() === normalized)) {
    return reject("duplicate");
  }
  const review: CommunityReview = {
    id: `review-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    itemId: input.itemId,
    author: input.author.trim().slice(0, 40),
    stars: input.stars,
    text: input.text.trim(),
    createdAt: new Date(now).toISOString(),
    status: "visible",
  };
  const nextLog: RateLimitLog = {
    ...rateLog,
    [input.itemId]: [...(rateLog[input.itemId] ?? []).slice(-19), now],
  };
  return {
    ok: true,
    reviews: { ...reviews, [input.itemId]: [review, ...list].slice(0, REVIEW_MAX_PER_ITEM + 5) },
    rateLog: nextLog,
    review,
  };
}

export function visibleReviews(reviews: CommunityReviews, itemId: string): CommunityReview[] {
  return (reviews[itemId] ?? []).filter((review) => review.status === "visible");
}

export function hideReview(
  reviews: CommunityReviews,
  itemId: string,
  reviewId: string,
): CommunityReviews {
  return {
    ...reviews,
    [itemId]: (reviews[itemId] ?? []).map((review) =>
      review.id === reviewId ? { ...review, status: "hidden" } : review,
    ),
  };
}

export function checkRatingBurst(
  rateLog: RateLimitLog,
  itemId: string,
  now = Date.now(),
): { allowed: boolean; rateLog: RateLimitLog } {
  const recent = (rateLog[itemId] ?? []).filter((time) => now - time < RATING_BURST_WINDOW_MS);
  if (recent.length >= RATING_BURST_MAX) {
    return { allowed: false, rateLog: { ...rateLog, [itemId]: recent } };
  }
  return {
    allowed: true,
    rateLog: { ...rateLog, [itemId]: [...recent.slice(-(RATING_BURST_MAX - 1)), now] },
  };
}

export function rateItemWithLimit(
  ratings: CommunityRatings,
  rateLog: RateLimitLog,
  itemId: string,
  stars: number,
  seed: { total: number; count: number } | undefined,
  now = Date.now(),
):
  | { ok: true; ratings: CommunityRatings; rateLog: RateLimitLog }
  | { ok: false; ratings: CommunityRatings; rateLog: RateLimitLog; error: "rate-limited" } {
  const burst = checkRatingBurst(rateLog, itemId, now);
  if (!burst.allowed) {
    return { ok: false, ratings, rateLog: burst.rateLog, error: "rate-limited" };
  }
  return {
    ok: true,
    ratings: rateItem(ratings, itemId, stars, seed),
    rateLog: burst.rateLog,
  };
}

export function reportCommunityItem(
  state: ModerationState,
  input: {
    itemId: string;
    itemName: string;
    reason: ReportReason;
    detail?: string;
    now?: number;
  },
):
  | { ok: true; state: ModerationState; report: ModerationReport }
  | { ok: false; state: ModerationState; error: "invalid" | "duplicate" | "limit" } {
  const reasons: readonly ReportReason[] = ["spam", "unsafe", "stolen", "broken", "other"];
  if (
    typeof input.itemId !== "string" ||
    input.itemId.trim().length < 2 ||
    !reasons.includes(input.reason)
  ) {
    return { ok: false, state, error: "invalid" };
  }
  const detail = (input.detail ?? "").trim().slice(0, 200);
  if (UNSAFE_REVIEW_PATTERNS.some((pattern) => pattern.test(detail))) {
    return { ok: false, state, error: "invalid" };
  }
  if (
    state.reports.some(
      (report) =>
        report.itemId === input.itemId &&
        report.reason === input.reason &&
        report.status === "pending",
    )
  ) {
    return { ok: false, state, error: "duplicate" };
  }
  if (state.reports.filter((report) => report.status === "pending").length >= 100) {
    return { ok: false, state, error: "limit" };
  }
  const now = input.now ?? Date.now();
  const report: ModerationReport = {
    id: `report-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: input.itemId.trim().slice(0, 90),
    itemName: input.itemName.trim().slice(0, 90) || input.itemId,
    reason: input.reason,
    detail,
    createdAt: new Date(now).toISOString(),
    status: "pending",
  };
  return { ok: true, state: { reports: [report, ...state.reports] }, report };
}

export function resolveModerationReport(
  state: ModerationState,
  reportId: string,
  action: ModerationAction,
  now = Date.now(),
): { state: ModerationState; report?: ModerationReport } {
  let resolved: ModerationReport | undefined;
  const reports = state.reports.map((report) => {
    if (report.id !== reportId || report.status !== "pending") return report;
    resolved = {
      ...report,
      status: action === "dismiss" ? "dismissed" : action === "hide" ? "hidden" : "blocked",
      resolvedAt: new Date(now).toISOString(),
    };
    return resolved;
  });
  if (!resolved) return { state };
  // Hide/block also hides visible reviews for moderated items.
  return { state: { reports }, report: resolved };
}

export function pendingReports(state: ModerationState): ModerationReport[] {
  return state.reports.filter((report) => report.status === "pending");
}

export function lineageForSource(
  project: { sourceKind: string; sourceId: string | null },
  packages: readonly TemplatePackage[],
): TemplateLineage | undefined {
  if (project.sourceKind !== "template" || !project.sourceId) return undefined;
  const parent = packages.find((pkg) => pkg.id === project.sourceId);
  if (!parent) return undefined;
  return {
    parentId: parent.id,
    parentName: parent.name,
    parentAuthor: parent.author,
    parentVersion: parent.version,
    parentLicense: parent.license,
  };
}

export function lineageCredit(lineage: TemplateLineage): string {
  return `${lineage.parentName} by ${lineage.parentAuthor} (${lineage.parentLicense})`;
}
