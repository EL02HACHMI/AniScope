import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { anilist } from "../src/providers/anilist/index.js";
import type { Anime } from "../src/shared/types.js";
import { publicAnimePath } from "../src/shared/slug.js";
import { env } from "./config.js";

/**
 * A crawler-facing index of the most popular catalogue titles. It exists so a
 * sitemap can list titles that were never visited before, instead of only the
 * pages that already produced a request.
 *
 * The index is built from the live catalogue, never invented. When the
 * provider is unavailable the sitemap falls back to the pages that were really
 * rendered (`seo-index.json`), so nothing fabricated is ever published.
 */

export type UniverseEntry = {
  key: string;
  path: string;
  title: string;
  year: number | null;
  format: string;
  genres: string[];
  popularity: number | null;
  poster: string | null;
};

const PAGE_SIZE = 50;
const TTL = 12 * 3600000;
const STORE = resolve(".local", "seo", "universe.json");
const storeSchema = z.object({
  version: z.literal(2),
  generatedAt: z.string().datetime(),
  entries: z.array(
    z.object({
      key: z.string().regex(/^anilist:[1-9]\d{0,8}$/),
      path: z.string().startsWith("/anime/"),
      title: z.string().min(1),
      year: z.number().int().nullable(),
      format: z.string(),
      genres: z.array(z.string()),
      popularity: z.number().nullable(),
      poster: z.string().nullable(),
    }),
  ),
});

let snapshot: UniverseEntry[] = [];
let snapshotAt = 0;
let loaded = false;
let inflight: Promise<UniverseEntry[]> | null = null;

function universePages() {
  const requested = Number(process.env.SEO_UNIVERSE_PAGES || 12);
  if (!Number.isFinite(requested)) return 12;
  return Math.min(40, Math.max(1, Math.floor(requested)));
}

function toEntry(anime: Anime): UniverseEntry {
  return {
    key: anime.id,
    path: publicAnimePath({
      id: anime.id,
      title: anime.title,
      malId: anime.malId,
    }),
    title: anime.title,
    year: anime.year,
    format: anime.format,
    genres: anime.genres,
    popularity: anime.popularity,
    poster: anime.poster,
  };
}

async function loadStore() {
  try {
    const parsed = storeSchema.parse(
      JSON.parse(await readFile(STORE, "utf8")),
    );
    snapshot = parsed.entries;
    snapshotAt = Date.parse(parsed.generatedAt);
  } catch {
    // No previous index yet; the next refresh will create it.
  } finally {
    loaded = true;
  }
}

async function refresh() {
  const pages = universePages();
  const collected = new Map<string, UniverseEntry>();
  for (let page = 1; page <= pages; page++) {
    const result = await anilist.search({
      q: "",
      page,
      limit: PAGE_SIZE,
      sort: "popular",
    });
    for (const anime of result.items) {
      // Match the indexability rule used by the HTML renderer so the sitemap
      // never advertises a thin page that would be served as noindex.
      if (!anime.poster || anime.synopsis.trim().length < 100) continue;
      const entry = toEntry(anime);
      if (!collected.has(entry.key)) collected.set(entry.key, entry);
    }
    if (!result.hasNextPage) break;
  }
  const entries = [...collected.values()].sort(
    (left, right) =>
      (right.popularity ?? -1) - (left.popularity ?? -1) ||
      left.title.localeCompare(right.title),
  );
  if (!entries.length) return snapshot;
  snapshot = entries;
  snapshotAt = Date.now();
  try {
    await mkdir(resolve(".local", "seo"), { recursive: true });
    await writeFile(
      STORE,
      JSON.stringify({
        version: 2,
        generatedAt: new Date(snapshotAt).toISOString(),
        entries,
      }),
    );
  } catch {
    // A read-only filesystem still keeps the in-memory index.
  }
  return entries;
}

async function ensureLoaded() {
  if (!loaded) await loadStore();
}

/**
 * Returns the cached index immediately. A stale or empty index triggers a
 * background refresh so a crawler never waits on dozens of provider calls.
 * Use `warmUniverse()` when a caller can wait for a fresh build.
 */
export async function universeEntries(): Promise<UniverseEntry[]> {
  await ensureLoaded();
  const fresh = snapshot.length > 0 && Date.now() - snapshotAt < TTL;
  if (!fresh && !inflight) {
    inflight = refresh()
      .catch(() => snapshot)
      .finally(() => {
        inflight = null;
      });
  }
  return snapshot;
}

/** Builds the index now, for a startup warmup or a CLI preparation step. */
export async function warmUniverse(): Promise<UniverseEntry[]> {
  await ensureLoaded();
  if (snapshot.length > 0 && Date.now() - snapshotAt < TTL) return snapshot;
  if (!inflight)
    inflight = refresh()
      .catch(() => snapshot)
      .finally(() => {
        inflight = null;
      });
  return inflight;
}

export function sharedGenres(
  left: UniverseEntry,
  right: UniverseEntry,
): string[] {
  const rightGenres = new Set(right.genres);
  return left.genres.filter((genre) => rightGenres.has(genre));
}

export type RivalPair = {
  a: UniverseEntry;
  b: UniverseEntry;
  genres: string[];
};

/**
 * Deterministic duel pairs for internal links and the comparison sitemap: each
 * popular title is matched with the most popular titles that share at least two
 * catalogue genres. No editorial guess and no random pairing.
 */
export function rivalPairs(
  entries: UniverseEntry[],
  options: { titles?: number; rivalsPerTitle?: number } = {},
): RivalPair[] {
  const titles = Math.min(entries.length, options.titles ?? 80);
  const rivalsPerTitle = Math.max(1, options.rivalsPerTitle ?? 2);
  const ranked = entries.slice(0, titles);
  const seen = new Set<string>();
  const pairs: RivalPair[] = [];
  for (const a of ranked) {
    const candidates = ranked
      .filter((b) => b.key !== a.key)
      .map((b) => ({ b, genres: sharedGenres(a, b) }))
      .filter((row) => row.genres.length >= 2)
      .sort(
        (left, right) =>
          (right.b.popularity ?? -1) - (left.b.popularity ?? -1) ||
          left.b.title.localeCompare(right.b.title),
      );
    let taken = 0;
    for (const { b, genres } of candidates) {
      if (taken >= rivalsPerTitle) break;
      const id = [a.key, b.key].sort().join("|");
      if (seen.has(id)) continue;
      seen.add(id);
      pairs.push({ a, b, genres });
      taken += 1;
    }
  }
  return pairs;
}

export function comparePath(a: UniverseEntry, b: UniverseEntry) {
  return `/compare/${encodeURIComponent(
    a.path.replace(/^\/anime\//, ""),
  )}-vs-${encodeURIComponent(b.path.replace(/^\/anime\//, ""))}`;
}

/** Small helper shared by scripts and diagnostics. */
export function universeSummary(entries: UniverseEntry[]) {
  return {
    entries: entries.length,
    pages: universePages(),
    provider: "anilist",
    environment: env.NODE_ENV,
  };
}
