import { env } from "./config.js";
import { communityGenerationConfigured } from "./community-analysis.js";

// On-demand generation is opt-in and strictly bounded so a public visit never
// silently spends the AI budget beyond the configured daily allowance.

const active = new Set<string>();
const recentFailures = new Map<string, number>();
let budgetUsedToday = 0;
let budgetDay = "";

const FAILURE_COOLDOWN_MS = 6 * 60 * 60 * 1000;

function currentDay(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Feature and provider gates shared by scheduling and tests. */
export function communityAnalysisOnDemandEnabled(): boolean {
  return Boolean(env.COMMUNITY_ANALYSIS_ON_DEMAND) && communityGenerationConfigured();
}

/**
 * Schedule a background generation for one consulted anime when permitted.
 * Returns true only when a task was actually scheduled. The daily budget and a
 * per-anime single flight bound cost; a recent failure cooldowns that title.
 */
export function tryScheduleCommunityAnalysisOnDemand(
  animeId: string,
  start: () => Promise<void>,
): boolean {
  if (!communityAnalysisOnDemandEnabled()) return false;
  if (active.has(animeId)) return false;
  const failedAt = recentFailures.get(animeId);
  if (failedAt !== undefined && Date.now() - failedAt < FAILURE_COOLDOWN_MS)
    return false;
  const day = currentDay();
  if (day !== budgetDay) {
    budgetDay = day;
    budgetUsedToday = 0;
  }
  if (budgetUsedToday >= env.COMMUNITY_ANALYSIS_ON_DEMAND_DAILY_LIMIT)
    return false;
  active.add(animeId);
  budgetUsedToday++;
  void start()
    .then(() => recentFailures.delete(animeId))
    .catch(() => recentFailures.set(animeId, Date.now()))
    .finally(() => active.delete(animeId));
  return true;
}

/** Test helper: clear in-flight work, failures and the daily budget. */
export function resetCommunityAnalysisOnDemandState(): void {
  active.clear();
  recentFailures.clear();
  budgetUsedToday = 0;
  budgetDay = "";
}
