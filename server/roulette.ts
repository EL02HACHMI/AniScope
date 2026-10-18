import { search } from "./catalog.js";
import { AppError, Cache } from "./lib.js";
import {
  selectRouletteCandidates,
  type RoulettePreferences,
} from "../src/shared/roulette.js";
import type { Anime } from "../src/shared/types.js";

export interface RouletteSelection {
  items: Anime[];
  considered: number;
  priority: RoulettePreferences["priority"];
  collectedAt: string;
  partial: boolean;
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
    for (let page = 1; page <= 2; page++) {
      for (const genre of preferences.genres) {
        try {
          const result = await search({
            genre,
            sort: preferences.priority,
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
        selectRouletteCandidates(items, preferences).length >= 8
      )
        break;
    }
    if (!successful)
      throw new AppError(
        503,
        "The anime catalogues are temporarily unavailable. Try again shortly.",
        "ROULETTE_UNAVAILABLE",
      );
    const result = {
      items: selectRouletteCandidates(items, preferences),
      considered: new Set(items.map((a) => (a.malId ? "mal:" + a.malId : a.id)))
        .size,
      priority: preferences.priority,
      collectedAt: new Date().toISOString(),
      partial,
    };
    cache.set(key, result);
    return result;
  })().finally(() => flights.delete(key));
  flights.set(key, task);
  return task;
}
