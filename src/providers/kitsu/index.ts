import { z } from "zod";
import type { Anime, Provider, Review, SearchInput } from "../../shared/types.js";
import { env } from "../../../server/config.js";
import { AppError, cached, plain, Remote } from "../../../server/lib.js";
import { validateRemote } from "../validation.js";

const optionalText = z.string().nullable().optional();
const image = z
  .object({
    original: optionalText,
    large: optionalText,
    medium: optionalText,
    small: optionalText,
  })
  .passthrough()
  .nullable()
  .optional();
const attributes = z
  .object({
    canonicalTitle: z.string().min(1),
    titles: z.record(z.string()).optional(),
    synopsis: optionalText,
    averageRating: z.string().nullable().optional(),
    userCount: z.number().int().nonnegative().nullable().optional(),
    startDate: optionalText,
    episodeCount: z.number().int().nonnegative().nullable().optional(),
    episodeLength: z.number().int().nonnegative().nullable().optional(),
    subtype: optionalText,
    status: optionalText,
    posterImage: image,
  })
  .passthrough();
const resource = z.object({
  id: z.string().regex(/^[1-9]\d*$/),
  attributes,
});
const response = z.object({ data: z.array(resource) });
const detailResponse = z.object({ data: resource });

function normalizeTitle(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function parseRating(value: string | null | undefined) {
  if (value == null) return null;
  const rating = Number(value);
  return Number.isFinite(rating) && rating >= 0 && rating <= 100
    ? rating
    : null;
}

export function mapKitsu(value: unknown): Anime {
  const m = validateRemote(resource, value);
  const a = m.attributes;
  const rating = parseRating(a.averageRating);
  const titles = [
    a.canonicalTitle,
    ...Object.values(a.titles || {}),
  ].filter((title, index, all) => !!title && all.indexOf(title) === index);
  const parsedYear = a.startDate ? Number(a.startDate.slice(0, 4)) : null;
  return {
    id: `kitsu:${m.id}`,
    title: a.canonicalTitle,
    titles,
    poster:
      a.posterImage?.original ||
      a.posterImage?.large ||
      a.posterImage?.medium ||
      a.posterImage?.small ||
      null,
    banner: null,
    posterSmall: a.posterImage?.small || a.posterImage?.medium || a.posterImage?.large || a.posterImage?.original || null,
    synopsis: plain(a.synopsis),
    genres: [],
    year:
      parsedYear !== null && Number.isInteger(parsedYear) && parsedYear >= 1900
        ? parsedYear
        : null,
    format: (a.subtype || "UNKNOWN").toUpperCase(),
    status: (a.status || "UNKNOWN").toUpperCase().replaceAll(" ", "_"),
    episodes: a.episodeCount ?? null,
    episodeMinutes: a.episodeLength ?? null,
    scores:
      rating === null
        ? []
        : [
            {
              provider: "kitsu",
              value: rating,
              scale: 100,
              votes: a.userCount ?? null,
              url: `https://kitsu.io/anime/${m.id}`,
            },
          ],
    popularity: a.userCount ?? null,
    url: `https://kitsu.io/anime/${m.id}`,
    updatedAt: new Date().toISOString(),
    provenance: {
      provider: "kitsu",
      collectedAt: new Date().toISOString(),
      sourceUpdatedAt: null,
      sourceUpdatedAtAvailable: false,
    },
    distribution: [],
  };
}

const remote = new Remote(env.KITSU_MIN_INTERVAL_MS);
async function request(path: string, params: Record<string, string> = {}) {
  if (!env.KITSU_ENABLED)
    throw new AppError(503, "Kitsu est désactivé.", "PROVIDER_DISABLED");
  const url = new URL(`https://kitsu.io/api/edge/${path}`);
  url.search = new URLSearchParams(params).toString();
  return cached(`kitsu:${url}`, () =>
    remote.json(url.toString(), {
      headers: { Accept: "application/vnd.api+json" },
    }),
  );
}

export const kitsu: Provider = {
  name: "kitsu",
  status() {
    const enabled = env.KITSU_ENABLED;
    return {
      name: "kitsu",
      enabled,
      available: enabled && !remote.lastError,
      reason: !enabled
        ? "Kitsu est désactivé."
        : remote.lastError
          ? "Kitsu est activé, mais la dernière requête réseau a échoué."
          : "Kitsu est activé pour le cross-rating et les métadonnées.",
      capabilities: ["search", "metadata", "scores", "cross-rating"],
      lastSuccess: remote.lastSuccess,
      lastError: remote.lastError,
    };
  },
  async search(input: SearchInput) {
    const params: Record<string, string> = {
      "page[limit]": String(input.limit),
      "page[offset]": String((input.page - 1) * input.limit),
      sort: input.sort === "title" ? "canonicalTitle" : "-averageRating",
    };
    if (input.q) params["filter[text]"] = input.q;
    if (input.year) params["filter[seasonYear]"] = String(input.year);
    const data = validateRemote(response, await request("anime", params));
    return {
      items: data.data.map(mapKitsu),
      page: input.page,
      hasNextPage: data.data.length === input.limit,
      warnings: [],
    };
  },
  async detail(id) {
    return mapKitsu(
      validateRemote(detailResponse, await request(`anime/${id}`)).data,
    );
  },
  async reviews(_id: number, _page: number): Promise<{ items: Review[]; hasNextPage: boolean }> {
    return { items: [], hasNextPage: false };
  },
  async recommendations(_id: number) {
    return [];
  },
  async match(anime) {
    const titles = [anime.title, ...anime.titles]
      .map(normalizeTitle)
      .filter(Boolean);
    if (!titles.length) return null;
    const data = validateRemote(
      response,
      await request("anime", {
        "page[limit]": "10",
        "filter[text]": anime.title,
      }),
    );
    const match = data.data.find((entry) => {
      const candidateTitles = [
        entry.attributes.canonicalTitle,
        ...Object.values(entry.attributes.titles || {}),
      ].map(normalizeTitle);
      return candidateTitles.some((candidate) => titles.includes(candidate));
    });
    return match ? mapKitsu(match) : null;
  },
};
