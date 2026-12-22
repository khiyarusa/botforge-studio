export const CHANNEL_OPS_STORAGE_KEY = "botforge.channel-ops.v2";

export interface AntiSpamConfig {
  floodWindowSeconds: number;
  maxMessages: number;
  blockedWords: string[];
  blockLinks: boolean;
  blockDuplicates: boolean;
}

export interface AntiSpamState {
  timestamps: Record<string, number[]>;
  lastMessages: Record<string, string>;
}

export type AntiSpamAction = "allow" | "warn" | "mute" | "block";

export interface AntiSpamResult {
  action: AntiSpamAction;
  reason: string;
  state: AntiSpamState;
}

export function defaultAntiSpamConfig(): AntiSpamConfig {
  return {
    floodWindowSeconds: 10,
    maxMessages: 5,
    blockedWords: ["scam", "spam"],
    blockLinks: true,
    blockDuplicates: true,
  };
}

export function emptyAntiSpamState(): AntiSpamState {
  return { timestamps: {}, lastMessages: {} };
}

export function checkAntiSpam(
  state: AntiSpamState,
  input: { userId: string; text: string; now?: number },
  config: AntiSpamConfig = defaultAntiSpamConfig(),
): AntiSpamResult {
  const now = input.now ?? Date.now();
  const text = input.text.trim().slice(0, 4096);
  const lower = text.toLowerCase();
  const windowMs = Math.max(1, config.floodWindowSeconds) * 1000;
  const history = (state.timestamps[input.userId] ?? []).filter((time) => now - time < windowMs);
  const last = state.lastMessages[input.userId] ?? "";
  const nextState: AntiSpamState = {
    timestamps: { ...state.timestamps, [input.userId]: history },
    lastMessages: { ...state.lastMessages, [input.userId]: last },
  };
  if (!text) return { action: "allow", reason: "empty", state: nextState };
  if (
    config.blockedWords.some((word) => word.trim() && lower.includes(word.trim().toLowerCase()))
  ) {
    return { action: "block", reason: "blocked-word", state: nextState };
  }
  if (config.blockLinks && /(https?:\/\/|t\.me\/|www\.)/i.test(lower)) {
    return { action: "block", reason: "link", state: nextState };
  }
  if (config.blockDuplicates && last && last.toLowerCase() === lower) {
    return { action: "block", reason: "duplicate", state: nextState };
  }
  if (history.length + 1 > Math.max(1, config.maxMessages)) {
    return { action: "mute", reason: "flood", state: nextState };
  }
  const updated: AntiSpamState = {
    timestamps: { ...nextState.timestamps, [input.userId]: [...history, now] },
    lastMessages: { ...nextState.lastMessages, [input.userId]: text },
  };
  return { action: "allow", reason: "ok", state: updated };
}

export interface CaptchaChallenge {
  id: string;
  question: string;
  answer: number;
  expiresAt: number;
  used: boolean;
}

export function createCaptcha(seed = Date.now(), lifetimeMs = 120_000): CaptchaChallenge {
  const safeSeed = Math.abs(Math.trunc(seed));
  const left = (safeSeed % 8) + 2;
  const right = (Math.floor(safeSeed / 7) % 8) + 1;
  return {
    id: `cap-${safeSeed.toString(36)}`,
    question: `${left} + ${right} = ?`,
    answer: left + right,
    expiresAt: safeSeed + lifetimeMs,
    used: false,
  };
}

export function verifyCaptcha(
  challenge: CaptchaChallenge,
  answer: string,
  now = Date.now(),
): { ok: boolean; error?: "expired" | "wrong" | "used"; challenge: CaptchaChallenge } {
  if (challenge.used) return { ok: false, error: "used", challenge };
  if (now > challenge.expiresAt) return { ok: false, error: "expired", challenge };
  const parsed = Number.parseInt(answer.trim(), 10);
  if (!Number.isFinite(parsed) || parsed !== challenge.answer) {
    return { ok: false, error: "wrong", challenge };
  }
  return { ok: true, challenge: { ...challenge, used: true } };
}

export interface WelcomeFlowPlan {
  steps: Array<{ id: "captcha" | "rules" | "approve"; title: string; blockedUntilPassed: boolean }>;
  requiresCaptcha: boolean;
}

export function buildWelcomeFlow(input: {
  title: string;
  requireCaptcha: boolean;
  approveNewMembers: boolean;
}): WelcomeFlowPlan {
  const steps: WelcomeFlowPlan["steps"] = [];
  if (input.requireCaptcha) {
    steps.push({ id: "captcha", title: "Solve the welcome question", blockedUntilPassed: true });
  }
  steps.push({
    id: "rules",
    title: `${input.title.trim().slice(0, 60) || "Welcome"} rules`,
    blockedUntilPassed: input.approveNewMembers,
  });
  if (input.approveNewMembers) {
    steps.push({ id: "approve", title: "Wait for admin approval", blockedUntilPassed: true });
  }
  return { steps, requiresCaptcha: input.requireCaptcha };
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  points: number;
}

export function createQuizQuestion(input: {
  question: string;
  options: string[];
  correctIndex: number;
  points?: number;
  id?: string;
}): QuizQuestion | null {
  const question = input.question.trim().slice(0, 200);
  const options = input.options.map((option) => option.trim().slice(0, 80)).filter(Boolean);
  if (question.length < 3 || options.length < 2 || options.length > 10) return null;
  if (
    !Number.isInteger(input.correctIndex) ||
    input.correctIndex < 0 ||
    input.correctIndex >= options.length
  ) {
    return null;
  }
  return {
    id: input.id ?? `quiz-${Math.random().toString(36).slice(2, 7)}`,
    question,
    options,
    correctIndex: input.correctIndex,
    points: Math.max(1, Math.min(100, Math.trunc(input.points ?? 1))),
  };
}

export function gradeQuiz(
  question: QuizQuestion,
  answerIndex: number,
): {
  correct: boolean;
  points: number;
} {
  const correct = Number.isInteger(answerIndex) && answerIndex === question.correctIndex;
  return { correct, points: correct ? question.points : 0 };
}

export function summarizePoll(
  options: string[],
  responses: number[],
): {
  total: number;
  results: Array<{ option: string; votes: number; percent: number }>;
} {
  const counts = options.map((_option, index) => {
    const vote = responses[index] ?? 0;
    return Number.isFinite(vote) ? Math.max(0, Math.trunc(vote)) : 0;
  });
  const total = counts.reduce((sum, count) => sum + count, 0);
  return {
    total,
    results: options.map((option, index) => ({
      option,
      votes: counts[index]!,
      percent: total > 0 ? Math.round((counts[index]! / total) * 1000) / 10 : 0,
    })),
  };
}

export interface ScheduledPost {
  id: string;
  channel: string;
  text: string;
  publishAt: string;
  status: "scheduled" | "published" | "failed";
  publishedAt?: string;
}

export function createScheduledPost(input: {
  channel: string;
  text: string;
  publishAt: string;
  id?: string;
}): { ok: true; post: ScheduledPost } | { ok: false; error: "invalid" | "past" } {
  const channel = input.channel.trim().slice(0, 80);
  const text = input.text.trim().slice(0, 2000);
  if (channel.length < 2 || text.length < 1) return { ok: false, error: "invalid" };
  const time = new Date(input.publishAt);
  if (Number.isNaN(time.getTime())) return { ok: false, error: "invalid" };
  return {
    ok: true,
    post: {
      id:
        input.id ?? `post-${time.getTime().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      channel,
      text,
      publishAt: time.toISOString(),
      status: "scheduled",
    },
  };
}

export function dueScheduledPosts(
  posts: readonly ScheduledPost[],
  now = Date.now(),
): ScheduledPost[] {
  return posts
    .filter((post) => post.status === "scheduled" && new Date(post.publishAt).getTime() <= now)
    .sort((a, b) => new Date(a.publishAt).getTime() - new Date(b.publishAt).getTime());
}

export function publishDuePosts(
  posts: readonly ScheduledPost[],
  now = Date.now(),
): { published: ScheduledPost[]; remaining: ScheduledPost[] } {
  const dueIds = new Set(dueScheduledPosts(posts, now).map((post) => post.id));
  const published: ScheduledPost[] = posts
    .filter((post) => dueIds.has(post.id))
    .map((post) => ({ ...post, status: "published", publishedAt: new Date(now).toISOString() }));
  const remaining = posts.map((post) => published.find((item) => item.id === post.id) ?? post);
  return { published, remaining };
}

export function channelStats(input: {
  members: number;
  previousMembers: number;
  posts: Array<{ views: number; reactions: number }>;
}): {
  growth: number;
  growthPercent: number;
  postCount: number;
  averageViews: number;
  averageReactions: number;
  engagementPercent: number;
} {
  const members = Math.max(0, Math.trunc(input.members));
  const previous = Math.max(0, Math.trunc(input.previousMembers));
  const growth = members - previous;
  const postCount = input.posts.length;
  const totalViews = input.posts.reduce((sum, post) => sum + Math.max(0, post.views), 0);
  const totalReactions = input.posts.reduce((sum, post) => sum + Math.max(0, post.reactions), 0);
  return {
    growth,
    growthPercent: previous > 0 ? Math.round((growth / previous) * 1000) / 10 : 0,
    postCount,
    averageViews: postCount > 0 ? Math.round(totalViews / postCount) : 0,
    averageReactions: postCount > 0 ? Math.round(totalReactions / postCount) : 0,
    engagementPercent: totalViews > 0 ? Math.round((totalReactions / totalViews) * 1000) / 10 : 0,
  };
}

export interface ChannelOpsStore {
  antiSpam: AntiSpamConfig;
  posts: ScheduledPost[];
  memberCount: number;
  previousMembers: number;
  views: number;
  reactions: number;
}

export function defaultChannelOpsStore(): ChannelOpsStore {
  return {
    antiSpam: defaultAntiSpamConfig(),
    posts: [],
    memberCount: 120,
    previousMembers: 100,
    views: 800,
    reactions: 64,
  };
}

export function loadChannelOpsStore(): ChannelOpsStore {
  try {
    if (typeof window === "undefined") return defaultChannelOpsStore();
    const raw = window.localStorage.getItem(CHANNEL_OPS_STORAGE_KEY);
    if (!raw) return defaultChannelOpsStore();
    const parsed = JSON.parse(raw) as Partial<ChannelOpsStore>;
    const defaults = defaultChannelOpsStore();
    const anti = parsed.antiSpam;
    return {
      antiSpam:
        anti && typeof anti === "object"
          ? {
              floodWindowSeconds: Math.max(1, Number(anti.floodWindowSeconds) || 10),
              maxMessages: Math.max(1, Number(anti.maxMessages) || 5),
              blockedWords: Array.isArray(anti.blockedWords)
                ? anti.blockedWords.filter((word): word is string => typeof word === "string")
                : defaults.antiSpam.blockedWords,
              blockLinks: anti.blockLinks !== false,
              blockDuplicates: anti.blockDuplicates !== false,
            }
          : defaults.antiSpam,
      posts: Array.isArray(parsed.posts)
        ? parsed.posts.filter(
            (post): post is ScheduledPost =>
              typeof post === "object" &&
              post !== null &&
              typeof (post as ScheduledPost).id === "string" &&
              typeof (post as ScheduledPost).text === "string",
          )
        : [],
      memberCount: Math.max(0, Number(parsed.memberCount) || defaults.memberCount),
      previousMembers: Math.max(0, Number(parsed.previousMembers) || defaults.previousMembers),
      views: Math.max(0, Number(parsed.views) || defaults.views),
      reactions: Math.max(0, Number(parsed.reactions) || defaults.reactions),
    };
  } catch {
    return defaultChannelOpsStore();
  }
}

export function saveChannelOpsStore(store: ChannelOpsStore): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(CHANNEL_OPS_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
