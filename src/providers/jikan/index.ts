import { z } from "zod";
import type {
  Anime,
  Provider,
  Review,
  SearchInput,
} from "../../shared/types.js";
import { env } from "../../../server/config.js";
import { AppError, cachedFor, plain, Remote } from "../../../server/lib.js";
import { validateRemote } from "../validation.js";
const httpsUrl = z
  .string()
  .url()
  .refine((value) => new URL(value).protocol === "https:");
const optionalText = z.string().nullable().optional();
const count = z.number().int().nonnegative().nullable().optional();
export function parseEpisodeMinutes(
  value: string | null | undefined,
): number | null {
  if (!value) return null;
  const match =
    /^(?:(\d+)\s*hr\.?\s*)?(?:(\d+)\s*min\.?)?(?:\s+per\s+ep\.?)?$/i.exec(
      value.trim(),
    );
  if (!match || (!match[1] && !match[2])) return null;
  const minutes = Number(match[1] || 0) * 60 + Number(match[2] || 0);
  return minutes > 0 && minutes <= 1440 ? minutes : null;
}
const genre = z.object({
  mal_id: z.number().int().positive(),
  name: z.string().min(1),
});
export const jikanAnimeSchema = z.object({
  mal_id: z.number().int().positive(),
  title: z.string().min(1),
  title_english: optionalText,
  title_japanese: optionalText,
  title_synonyms: z.array(z.string()).optional(),
  titles: z.array(z.object({ type: z.string(), title: z.string() })).optional(),
  images: z
    .object({
      jpg: z
        .object({
          image_url: httpsUrl.nullable().optional(),
          large_image_url: httpsUrl.nullable().optional(),
        })
        .optional(),
    })
    .optional(),
  synopsis: optionalText,
  genres: z.array(genre).optional(),
  year: z.number().int().min(1900).max(2200).nullable().optional(),
  aired: z.object({ from: optionalText }).optional(),
  type: optionalText,
  status: optionalText,
  episodes: count,
  duration: optionalText,
  score: z.number().min(0).max(10).nullable().optional(),
  scored_by: count,
  members: count,
});
const pagination = z.object({ has_next_page: z.boolean() }).optional();
const episodePagination = z
  .object({ has_next_page: z.boolean(), last_visible_page: z.number().int().positive().optional() })
  .optional();
const jikanEpisode = z.object({
  mal_id: z.number().int().positive(),
  filler: z.boolean().optional().default(false),
  recap: z.boolean().optional().default(false),
});
const animeList = z.object({ data: z.array(jikanAnimeSchema), pagination });
const jikanReview = z.object({
  mal_id: z.number().int().positive(),
  url: httpsUrl.refine((url) => new URL(url).hostname === "myanimelist.net"),
  date: z.string().datetime({ offset: true }),
  review: z.string().min(1),
  score: z.number().min(0).max(10).nullable().optional(),
  user: z
    .object({
      username: z.string().min(1),
      url: z.string().nullable().optional(),
      images: z
        .object({
          jpg: z
            .object({ image_url: z.string().nullable().optional() })
            .optional(),
          webp: z
            .object({ image_url: z.string().nullable().optional() })
            .optional(),
        })
        .optional(),
    })
    .optional(),
  is_spoiler: z.boolean().optional(),
  is_preliminary: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  reactions: z.object({
    nice: z.number().int().nonnegative().optional(),
    love_it: z.number().int().nonnegative().optional(),
    funny: z.number().int().nonnegative().optional(),
  }).optional(),
});
const scores = z
  .array(
    z.object({
      score: z.number().int().min(1).max(10),
      votes: z.number().int().nonnegative(),
    }),
  )
  .max(10)
  .refine((rows) => new Set(rows.map((r) => r.score)).size === rows.length);
export function mapJikan(
  value: unknown,
  source: "jikan" | "tenrai" = "jikan",
): Anime {
  const m = validateRemote(jikanAnimeSchema, value);
  const year =
    m.year || (m.aired?.from ? new Date(m.aired.from).getUTCFullYear() : null);
  return {
    id: `${source}:${m.mal_id}`,
    malId: m.mal_id,
    title: m.title_english || m.title,
    japaneseTitle: m.title_japanese ?? null,
    titles: [
      ...new Set(
        [
          m.title,
          m.title_english,
          m.title_japanese,
          ...(m.title_synonyms || []),
          ...(m.titles || []).map((t) => t.title),
        ].filter((t): t is string => !!t),
      ),
    ],
    poster: m.images?.jpg?.large_image_url || m.images?.jpg?.image_url || null,
    posterSmall: m.images?.jpg?.image_url || m.images?.jpg?.large_image_url || null,
    banner: null,
    synopsis: plain(m.synopsis),
    genres: (m.genres || []).map((g) => g.name),
    year: year && Number.isFinite(year) ? year : null,
    format: (m.type || "UNKNOWN").toUpperCase().replaceAll(" ", "_"),
    status:
      (
        {
          "Finished Airing": "FINISHED",
          "Currently Airing": "RELEASING",
          "Not yet aired": "NOT_YET_RELEASED",
        } as Record<string, string>
      )[m.status || ""] || "UNKNOWN",
    episodes: m.episodes ?? null,
    episodeMinutes: parseEpisodeMinutes(m.duration),
    scores:
      m.score && m.scored_by !== 0
        ? [
            {
              provider: source,
              value: m.score,
              scale: 10,
              votes: m.scored_by ?? null,
              url: `https://myanimelist.net/anime/${m.mal_id}`,
            },
          ]
        : [],
    popularity: m.members ?? null,
    url: `https://myanimelist.net/anime/${m.mal_id}`,
    updatedAt: new Date().toISOString(),
    provenance: {
      provider: source,
      collectedAt: new Date().toISOString(),
      sourceUpdatedAt: null,
      sourceUpdatedAtAvailable: false,
    },
    distribution: [],
  };
}
export function createPublicMALProvider(options: {
  name: "jikan" | "tenrai";
  label: string;
  baseURL: string;
  interval: number;
  enabled: () => boolean;
  reviewsEnabled: () => boolean;
}): Provider {
  const remote = new Remote(options.interval);
  const name = options.name;
  const label = options.label;
  async function request(path: string, params: Record<string, string> = {}) {
    if (!options.enabled())
      throw new AppError(503, `${label} est désactivé.`, "PROVIDER_DISABLED");
    const url = new URL(options.baseURL + "/" + path);
    url.search = new URLSearchParams(params).toString();
    const layerTtl = path.includes("/reviews")
      ? env.CACHE_TTL_REVIEWS_SECONDS
      : env.CACHE_TTL_AGGREGATES_SECONDS;
    return cachedFor(`${name}:${url}`, layerTtl * 1000, () =>
      remote.json(url.toString(), { headers: { Accept: "application/json" } }),
    );
  }
  return {
    name,
    status() {
      return {
        name,
        enabled: options.enabled(),
        available:
          options.enabled() && !!remote.lastSuccess && !remote.lastError,
        reason: !options.enabled()
          ? `${label} est désactivé.`
          : remote.lastError
            ? `${label} est activé, mais la dernière requête réseau a échoué.`
            : remote.lastSuccess
              ? `${label} a répondu. Données MyAnimeList fournies par une API non officielle.`
              : `${label} est activé sans clé API ; la connexion reste à vérifier.`,
        capabilities: [
          "search",
          "metadata",
          "scores",
          "distribution",
          "recommendations",
          ...(options.reviewsEnabled() ? ["reviews"] : []),
        ],
        lastSuccess: remote.lastSuccess,
        lastError: remote.lastError,
      };
    },
    async search(i: SearchInput) {
      const params: Record<string, string> = {
        page: String(i.page),
        limit: String(i.limit),
        sfw: "true",
        order_by:
          i.sort === "score"
            ? "score"
            : i.sort === "title"
              ? "title"
              : "members",
        sort: i.sort === "title" ? "asc" : "desc",
      };
      const warnings: string[] = [];
      if (i.q) params.q = i.q;
      if (i.genre) {
        const list = validateRemote(
          z.object({ data: z.array(genre) }),
          await request("genres/anime"),
        );
        const requestedGenre = i.genre === "Thriller" ? "Suspense" : i.genre;
        const match = list.data.find(
          (g) => g.name.toLowerCase() === requestedGenre.toLowerCase(),
        );
        if (!match)
          throw new AppError(
            400,
            `Genre non reconnu par ${label}.`,
            "INVALID_INPUT",
          );
        params.genres = String(match.mal_id);
      }
      if (i.year) {
        params.start_date = `${i.year}-01-01`;
        params.end_date = `${i.year}-12-31`;
      }
      if (i.format) {
        params.type = i.format === "TV_SHORT" ? "tv" : i.format.toLowerCase();
        if (i.format === "TV_SHORT")
          warnings.push(
            `${label} ne distingue pas les séries TV courtes ; le filtre TV est appliqué.`,
          );
      }
      const data = validateRemote(animeList, await request("anime", params));
      const unique = new Map(
        data.data.map((a) => [a.mal_id, mapJikan(a, name)]),
      );
      return {
        items: [...unique.values()],
        page: i.page,
        hasNextPage: !!data.pagination?.has_next_page,
        warnings,
      };
    },
    async detail(id) {
      const d = validateRemote(
        z.object({ data: jikanAnimeSchema }),
        await request(`anime/${id}`),
      );
      return mapJikan(d.data, name);
    },
    async genres() {
      const list = validateRemote(
        z.object({ data: z.array(genre) }),
        await request("genres/anime"),
      );
      return list.data
        .map((row) => row.name)
        .filter((name) => !["Hentai", "Erotica"].includes(name));
    },
    async distribution(id) {
      const d = validateRemote(
        z.object({ data: z.object({ scores }) }),
        await request(`anime/${id}/statistics`),
      );
      return d.data.scores.map((r) => ({ score: r.score, count: r.votes }));
    },
    async episodeBreakdown(id) {
      const episodes = new Map<
        number,
        { mal_id: number; filler: boolean; recap: boolean }
      >();
      let page = 1;
      let hasNextPage = false;
      do {
        const d = validateRemote(
          z.object({ data: z.array(jikanEpisode), pagination: episodePagination }),
          await request(`anime/${id}/episodes`, { page: String(page) }),
        );
        for (const episode of d.data)
          episodes.set(episode.mal_id, {
            mal_id: episode.mal_id,
            filler: episode.filler ?? false,
            recap: episode.recap ?? false,
          });
        hasNextPage = !!d.pagination?.has_next_page;
        page++;
      } while (hasNextPage && page <= 10);
      if (hasNextPage || episodes.size === 0) return null;
      const rows = [...episodes.values()];
      return {
        classified: rows.length,
        filler: rows.filter((episode) => episode.filler).length,
        recap: rows.filter((episode) => episode.recap).length,
        provider: name,
        url: `https://myanimelist.net/anime/${id}/episode`,
      };
    },
    async reviews(id, page, sort = "recent") {
      if (!options.reviewsEnabled())
        throw new AppError(
          503,
          "Textes d’avis externes non activés : droits de réutilisation à confirmer.",
          "REVIEW_PERMISSION_REQUIRED",
        );
      const d = validateRemote(
        z.object({ data: z.array(jikanReview), pagination }),
        await request(`anime/${id}/reviews`, {
          page: String(page),
          ...(name === "tenrai"
            ? {
                spoilers: "false",
                preliminary: "false",
                sort: sort === "recent" ? "newest" : "most_helpful",
              }
            : { spoiler: "false", preliminary: "true" }),
        }),
      );
      const unique = new Map(
        d.data.filter((r) => !r.is_spoiler).map((r) => [r.mal_id, r]),
      );
      return {
        items: [...unique.values()].map((r): Review => ({
          id: `${name}:${r.mal_id}`,
          externalId: String(r.mal_id),
          provider: name,
          animeId: `${name}:${id}`,
          author: r.user?.username || null,
          authorUrl: r.user?.url || null,
          authorAvatar:
            r.user?.images?.jpg?.image_url ||
            r.user?.images?.webp?.image_url ||
            null,
          rating: r.score ?? null,
          scale: 10,
          publishedAt: r.date,
          collectedAt: new Date().toISOString(),
          spoiler: r.is_spoiler,
          textTruncated: name === "tenrai" && plain(r.review).length > 800,
          url: r.url,
          text:
            name === "tenrai"
              ? plain(r.review).slice(0, 800).trimEnd() +
                (plain(r.review).length > 800 ? "…" : "")
              : plain(r.review),
          sentiment:
            name === "tenrai"
              ? r.tags?.includes("Not Recommended")
                ? "negative"
                : r.tags?.includes("Mixed Feelings")
                  ? "mixed"
                  : r.tags?.includes("Recommended")
                    ? "positive"
                    : "unclassified"
              : "unclassified",
          helpful: r.tags?.some((tag) => /helpful/i.test(tag)) || undefined,
          helpfulVotes:
            (r.reactions?.nice || 0) +
            (r.reactions?.love_it || 0) +
            (r.reactions?.funny || 0),
          utility: {
            nice: r.reactions?.nice || 0,
            loveIt: r.reactions?.love_it || 0,
            funny: r.reactions?.funny || 0,
            total:
              (r.reactions?.nice || 0) +
              (r.reactions?.love_it || 0) +
              (r.reactions?.funny || 0),
          },
          sentimentOrigin:
            name === "tenrai" &&
            r.tags?.some((tag) =>
              ["Recommended", "Mixed Feelings", "Not Recommended"].includes(
                tag,
              ),
            )
              ? "source"
              : undefined,
          sourceLabel:
            name === "tenrai"
              ? r.tags?.find((tag) =>
                  ["Recommended", "Mixed Feelings", "Not Recommended"].includes(
                    tag,
                  ),
                )
              : undefined,
          viewingStatus: r.is_preliminary
            ? "Avis préliminaire déclaré par la source"
            : undefined,
        })),
        hasNextPage: !!d.pagination?.has_next_page,
      };
    },
    async recommendations(id) {
      const entry = z.object({
        mal_id: z.number().int().positive(),
        title: z.string().min(1),
        images: jikanAnimeSchema.shape.images,
      });
      const d = validateRemote(
        z.object({ data: z.array(z.object({ entry })) }),
        await request(`anime/${id}/recommendations`),
      );
      const unique = new Map(d.data.map((x) => [x.entry.mal_id, x.entry]));
      return [...unique.values()].slice(0, 12).map((e) => mapJikan(e, name));
    },
  };
}
export const jikan = createPublicMALProvider({
  name: "jikan",
  label: "Jikan",
  baseURL: "https://api.jikan.moe/v4",
  interval: env.JIKAN_MIN_INTERVAL_MS,
  enabled: () => env.JIKAN_ENABLED,
  reviewsEnabled: () => env.EXTERNAL_REVIEW_TEXT_ALLOWED,
});
