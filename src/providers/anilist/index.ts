import { aniListAnimeSchema, validateRemote } from "../validation.js";
import type {
  Anime,
  Provider,
  Review,
  SearchInput,
} from "../../shared/types.js";
import { env } from "../../../server/config.js";
import { AppError, cachedFor, plain, Remote } from "../../../server/lib.js";
const fields = `id idMal title { romaji english native } synonyms coverImage { large medium } bannerImage description(asHtml:false) genres seasonYear format status averageScore meanScore popularity episodes duration siteUrl nextAiringEpisode { airingAt timeUntilAiring episode } stats { scoreDistribution { score amount } }`;
const remote = new Remote(env.ANILIST_MIN_INTERVAL_MS);
export function mapAniList(m: any): Anime {
  m = validateRemote(aniListAnimeSchema, m);
  return {
    id: `anilist:${m.id}`,
    malId: m.idMal || undefined,
    title: m.title.english || m.title.romaji || m.title.native,
    nativeTitle: m.title.native || null,
    titles: [...Object.values(m.title), ...(m.synonyms || [])].filter(
      Boolean,
    ) as string[],
    poster: m.coverImage?.large || null,
    // AniList's medium cover is only 100 px wide; keep large for 148–190 px cards.
    posterSmall: m.coverImage?.large || m.coverImage?.medium || null,
    banner: m.bannerImage || null,
    synopsis: plain(m.description),
    genres: m.genres || [],
    year: m.seasonYear || null,
    format: m.format || "UNKNOWN",
    status: m.status || "UNKNOWN",
    episodes: m.episodes ?? null,
    episodeMinutes: m.duration ?? null,
    scores:
      m.averageScore == null
        ? []
        : [
            {
              provider: "anilist",
              value: m.averageScore,
              scale: 100,
              votes: null,
              url: m.siteUrl,
            },
          ],
    popularity: m.popularity ?? null,
    url: m.siteUrl,
    updatedAt: new Date().toISOString(),
    provenance: {
      provider: "anilist",
      collectedAt: new Date().toISOString(),
      sourceUpdatedAt: null,
      sourceUpdatedAtAvailable: false,
    },
    distribution: (m.stats?.scoreDistribution || []).map((x: any) => ({
      score: x.score / 10,
      count: x.amount,
    })),
    liveActivity: m.nextAiringEpisode
      ? {
          provider: "anilist",
          status: m.status || "UNKNOWN",
          nextEpisode: m.nextAiringEpisode.episode,
          airingAt: new Date(m.nextAiringEpisode.airingAt * 1000).toISOString(),
          timeUntilAiring: m.nextAiringEpisode.timeUntilAiring,
          collectedAt: new Date().toISOString(),
        }
      : undefined,
  };
}
async function query(q: string, variables: Record<string, unknown>) {
  if (!env.ANILIST_ENABLED || !env.ANILIST_PERMISSION_CONFIRMED)
    throw new AppError(
      503,
      "AniList attend une autorisation adaptée à ce service.",
      "PROVIDER_DISABLED",
    );
  return cachedFor(
    `anilist:${q}:${JSON.stringify(variables)}`,
    q.includes("nextAiringEpisode")
      ? env.CACHE_TTL_LIVE_SECONDS * 1000
      : env.CACHE_TTL_AGGREGATES_SECONDS * 1000,
    () =>
      remote.json("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, variables }),
      }),
  );
}
export const anilist: Provider = {
  name: "anilist",
  status() {
    const enabled = env.ANILIST_ENABLED && env.ANILIST_PERMISSION_CONFIRMED;
    return {
      name: "anilist",
      enabled,
      available: enabled && !remote.lastError,
      reason: enabled
        ? "Activé ; état réseau indiqué après les requêtes."
        : "Autorisation de catalogue/suivi à confirmer avant activation.",
      capabilities: [
        "search",
        "metadata",
        "scores",
        "distribution",
        "recommendations",
        ...(env.EXTERNAL_REVIEW_TEXT_ALLOWED ? ["reviews"] : []),
      ],
      lastSuccess: remote.lastSuccess,
      lastError: remote.lastError,
    };
  },
  async search(i: SearchInput) {
    const data = await query(
      `query($search:String,$page:Int,$limit:Int,$genre:String,$year:Int,$format:MediaFormat,$sort:[MediaSort]){Page(page:$page,perPage:$limit){pageInfo{hasNextPage}media(type:ANIME,isAdult:false,search:$search,genre:$genre,seasonYear:$year,format:$format,sort:$sort){${fields}}}}`,
      {
        search: i.q || undefined,
        page: i.page,
        limit: i.limit,
        genre: i.genre,
        year: i.year,
        format: i.format,
        sort: [
          i.sort === "score"
            ? "SCORE_DESC"
            : i.sort === "title"
              ? "TITLE_ROMAJI"
              : "POPULARITY_DESC",
        ],
      },
    );
    return {
      items: data.data.Page.media.map(mapAniList),
      hasNextPage: data.data.Page.pageInfo.hasNextPage,
      page: i.page,
      warnings: [],
    };
  },
  async detail(id) {
    const d = await query(
      `query($id:Int){Media(id:$id,type:ANIME,isAdult:false){${fields}}}`,
      { id },
    );
    if (!d.data.Media) throw new AppError(404, "Anime introuvable.");
    return mapAniList(d.data.Media);
  },
  async match(anime) {
    if (!anime.malId) return null;
    const d = await query(
      `query($id:Int){Media(idMal:$id,type:ANIME,isAdult:false){${fields}}}`,
      { id: anime.malId },
    );
    return d.data.Media ? mapAniList(d.data.Media) : null;
  },
  async reviews(id, page) {
    if (!env.EXTERNAL_REVIEW_TEXT_ALLOWED)
      return { items: [], hasNextPage: false };
    const d = await query(
      `query($id:Int,$page:Int){Media(id:$id,type:ANIME){reviews(page:$page,perPage:20,sort:CREATED_AT_DESC){pageInfo{hasNextPage}nodes{id user{name}score rating ratingAmount createdAt siteUrl summary body(asHtml:false)}}}}`,
      { id, page },
    );
    return {
      items: (d.data.Media?.reviews.nodes || []).map((r: any): Review => ({
        id: `anilist:${r.id}`,
        externalId: String(r.id),
        provider: "anilist",
        animeId: `anilist:${id}`,
        author: r.user?.name || null,
        rating: r.score ?? null,
        scale: 100,
        publishedAt: r.createdAt
          ? new Date(r.createdAt * 1000).toISOString()
          : null,
        collectedAt: new Date().toISOString(),
        url: r.siteUrl,
        text: r.body || null,
        summary: r.summary || null,
        helpfulVotes: r.ratingAmount ?? undefined,
        sentiment: "unclassified",
      })),
      hasNextPage: !!d.data.Media?.reviews.pageInfo.hasNextPage,
    };
  },
  async recommendations(id) {
    const d = await query(
      `query($id:Int){Media(id:$id,type:ANIME){recommendations(perPage:12,sort:RATING_DESC){nodes{mediaRecommendation{${fields} isAdult}}}}}`,
      { id },
    );
    return (d.data.Media?.recommendations.nodes || [])
      .filter(
        (x: any) => x.mediaRecommendation && !x.mediaRecommendation.isAdult,
      )
      .map((x: any) => mapAniList(x.mediaRecommendation));
  },
};
