import { search } from "./catalog.js";
import { AppError, Cache } from "./lib.js";
import {
  ROULETTE_SLOTS,
  selectRouletteCandidates,
  type RoulettePreferences,
} from "../src/shared/roulette.js";
import type { Anime } from "../src/shared/types.js";
import { rankMemoryCandidates } from "./memory-ai.js";

export interface RouletteSelection {
  items: Anime[];
  considered: number;
  priority: RoulettePreferences["priority"];
  collectedAt: string;
  partial: boolean;
  aiAssisted: boolean;
  reasons: Record<string, string>;
}
const cache = new Cache<RouletteSelection>(90000, 40);
const flights = new Map<string, Promise<RouletteSelection>>();

export async function rouletteSelection(
  preferences: RoulettePreferences,
): Promise<RouletteSelection> {
  const key = JSON.stringify({
    ...preferences,
    genres: [...preferences.genres].sort(),
    excludeIds: [...preferences.excludeIds].sort(),
  });
  const hit = cache.get(key);
  if (hit) return hit;
  const pending = flights.get(key);
  if (pending) return pending;
  const task = (async () => {
    const items: Anime[] = [];
    let successful = false,
      partial = false;
    // A bounded shortlist from actual source responses, not an invented full catalogue.
    for (let page = 1; page <= 3; page++) {
      for (const genre of preferences.genres) {
        try {
          const result = await search({
            genre,
            sort: preferences.priority === "popular" ? "popular" : "score",
            page,
            limit: 24,
            ...(preferences.format === "movie" ? { format: "MOVIE" } : {}),
          });
          if (result.availability !== "not_configured") successful = true;
          partial ||= result.availability === "partial";
          items.push(...result.items);
        } catch (error) {
          if (error instanceof AppError && error.statusCode === 400)
            throw error;
          partial = true;
        }
      }
      if (
        !successful ||
        selectRouletteCandidates(items, preferences, { franchise: true })
          .length >= ROULETTE_SLOTS
      )
        break;
    }
    if (!successful)
      throw new AppError(
        503,
        "The anime catalogues are temporarily unavailable. Try again shortly.",
        "ROULETTE_UNAVAILABLE",
      );
    let selected = selectRouletteCandidates(items, preferences, {
      franchise: true,
    });
    let aiAssisted = false;
    let aiFallback = false;
    const reasons: Record<string, string> = {};
    if (preferences.mood.length >= 10 && selected.length) {
      const ranking = await rankMemoryCandidates(
        { description: preferences.mood, language: "en", mode: "story" },
        selected,
      );
      if (ranking && ranking.picks.length >= 2) {
        const byId = new Map(selected.map((anime) => [anime.id, anime]));
        selected = ranking.picks.flatMap((pick) => {
          const anime = byId.get(pick.id);
          if (!anime) return [];
          reasons[pick.id] = pick.reason;
          return [anime];
        });
        aiAssisted = selected.length > 0;
      } else aiFallback = true;
    }
    const result = {
      items: selected,
      considered: new Set(items.map((a) => (a.malId ? "mal:" + a.malId : a.id)))
        .size,
      priority: preferences.priority,
      collectedAt: new Date().toISOString(),
      partial,
      aiAssisted,
      aiFallback,
      reasons,
    };
    cache.set(key, result);
    return result;
  })().finally(() => flights.delete(key));
  flights.set(key, task);
  return task;
}
