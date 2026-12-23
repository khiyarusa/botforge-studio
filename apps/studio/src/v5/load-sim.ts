import { runSimulation, type SimulatorState } from "../simulator/engine";
import type { ProjectIr } from "../ir/types";

export interface LoadSimulationResult {
  updates: number;
  replies: number;
  errors: number;
  totalMs: number;
  averageMs: number;
  maxMs: number;
  updatesPerSecond: number;
  finalUpdatesCount: number;
}

export function runLoadSimulation(
  ir: ProjectIr,
  burst: readonly string[],
  options: { groupMode?: boolean; admin?: boolean } = {},
): LoadSimulationResult {
  const started = performance.now();
  let state: SimulatorState | undefined;
  let replies = 0;
  let errors = 0;
  let maxMs = 0;
  for (const input of burst) {
    const updateStart = performance.now();
    const result = runSimulation(ir, { text: input }, { ...options, previousState: state });
    state = result.finalState;
    replies += result.newMessages.filter((message) => message.sender === "bot").length;
    errors += result.errors.length;
    maxMs = Math.max(maxMs, performance.now() - updateStart);
  }
  const totalMs = performance.now() - started;
  const updates = burst.length;
  return {
    updates,
    replies,
    errors,
    totalMs,
    averageMs: updates > 0 ? totalMs / updates : 0,
    maxMs,
    updatesPerSecond: totalMs > 0 ? (updates / totalMs) * 1000 : 0,
    finalUpdatesCount: state?.updatesCount ?? 0,
  };
}

export function makeBurstUpdates(count: number, command = "/start"): string[] {
  return Array.from({ length: Math.max(0, Math.trunc(count)) }, (_, index) =>
    index % 5 === 4 ? "/unknown" : command,
  );
}

export type TelegramFailureKind = "ok" | "rate-limit" | "server" | "timeout" | "network";

export interface RetryDecision {
  retry: boolean;
  delayMs: number;
  attempt: number;
}

export function classifyTelegramFailure(
  status: number | "timeout" | "network",
): TelegramFailureKind {
  if (status === "timeout") return "timeout";
  if (status === "network") return "network";
  if (status === 429) return "rate-limit";
  if (status >= 500) return "server";
  if (status >= 200 && status < 300) return "ok";
  return "network";
}

export function retryDecision(
  status: number | "timeout" | "network",
  attempt: number,
  retryAfterSeconds?: number,
): RetryDecision {
  const kind = classifyTelegramFailure(status);
  const safeAttempt = Math.max(1, Math.trunc(attempt));
  if (kind === "ok" || safeAttempt >= 5) {
    return { retry: false, delayMs: 0, attempt: safeAttempt };
  }
  if (kind === "rate-limit") {
    const base =
      retryAfterSeconds !== undefined && Number.isFinite(retryAfterSeconds)
        ? Math.max(1, retryAfterSeconds) * 1000
        : 1000 * 2 ** (safeAttempt - 1);
    return { retry: true, delayMs: Math.min(60_000, base), attempt: safeAttempt };
  }
  const base = kind === "server" ? 500 : 1000;
  return {
    retry: true,
    delayMs: Math.min(30_000, base * 2 ** (safeAttempt - 1)),
    attempt: safeAttempt,
  };
}

export function simulateRetrySequence(
  failures: ReadonlyArray<number | "timeout" | "network">,
  maxAttempts = 5,
): { attempts: number; delays: number[]; succeeded: boolean } {
  const delays: number[] = [];
  let attempt = 1;
  while (attempt <= maxAttempts) {
    const failure = failures[attempt - 1];
    if (failure === undefined || classifyTelegramFailure(failure) === "ok") {
      return { attempts: attempt - 1, delays, succeeded: true };
    }
    const decision = retryDecision(failure, attempt);
    if (!decision.retry) {
      return { attempts: attempt, delays, succeeded: false };
    }
    delays.push(decision.delayMs);
    attempt += 1;
  }
  return { attempts: maxAttempts, delays, succeeded: false };
}
