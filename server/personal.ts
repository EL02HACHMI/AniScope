import { env } from "./config.js";
import { AppError } from "./lib.js";

/**
 * Stateless personal import. The server exchanges an OAuth code for a token,
 * fetches the user's rated anime, reduces it to a small genre profile, and
 * discards everything. No token, account or personal data is stored on the
 * server. The browser keeps only the tiny derived profile.
 */

export const personalProviders = ["anilist", "myanimelist"] as const;
export type PersonalProvider = (typeof personalProviders)[number];

interface ProviderCfg {
  authorizeUrl(redirect: string, verifier: string): string;
  tokenUrl: string;
  clientId(): string;
  clientSecret(): string;
}

const config: Record<PersonalProvider, ProviderCfg> = {
  anilist: {
    authorizeUrl: (redirect) =>
      `https://anilist.co/api/v2/oauth/authorize?client_id=${env.ANILIST_OAUTH_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirect)}&response_type=code`,
    tokenUrl: "https://anilist.co/api/v2/oauth/token",
    clientId: () => env.ANILIST_OAUTH_CLIENT_ID,
    clientSecret: () => env.ANILIST_OAUTH_CLIENT_SECRET,
  },
  myanimelist: {
    // MAL requires PKCE: the browser generates the verifier and sends it back
    // with the code on import.
    authorizeUrl: (redirect, verifier) =>
      `https://myanimelist.net/v1/oauth2/authorize?client_id=${env.MAL_OAUTH_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirect)}&response_type=code&code_challenge=${encodeURIComponent(verifier)}&code_challenge_method=plain`,
    tokenUrl: "https://myanimelist.net/v1/oauth2/token",
    clientId: () => env.MAL_OAUTH_CLIENT_ID,
    clientSecret: () => env.MAL_OAUTH_CLIENT_SECRET,
  },
};

export function personalConfigured(provider: PersonalProvider): boolean {
  const cfg = config[provider];
  return Boolean(cfg.clientId() && cfg.clientSecret());
}

function requireConfigured(provider: PersonalProvider) {
  if (!personalConfigured(provider))
    throw new AppError(
      503,
      "Personal import is not configured for this provider.",
      "NOT_CONFIGURED",
    );
}

/** Redirect targets must stay on the configured site or local dev origins. */
export function parsePersonalRedirect(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(400, "Invalid redirect URL.", "INVALID_REDIRECT");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new AppError(400, "Invalid redirect URL.", "INVALID_REDIRECT");
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(env.PUBLIC_URL).hostname);
  } catch {
    /* PUBLIC_URL may be unset in tests */
  }
  allowed.add("localhost");
  allowed.add("127.0.0.1");
  if (!allowed.has(url.hostname))
    throw new AppError(400, "Invalid redirect URL.", "INVALID_REDIRECT");
  return url.toString();
}

export function personalAuthorizeUrl(
  provider: PersonalProvider,
  redirect: string,
  verifier: string,
): string {
  requireConfigured(provider);
  return config[provider].authorizeUrl(redirect, verifier);
}

async function exchangeToken(
  provider: PersonalProvider,
  code: string,
  redirect: string,
  verifier?: string,
): Promise<string> {
  requireConfigured(provider);
  const cfg = config[provider];
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: cfg.clientId(),
    client_secret: cfg.clientSecret(),
    code,
    redirect_uri: redirect,
  });
  if (verifier) body.set("code_verifier", verifier);
  let response: Response;
  try {
    response = await fetch(cfg.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      body: body.toString(),
    });
  } catch {
    throw new AppError(
      502,
      "The provider token endpoint is temporarily unavailable.",
      "PROVIDER_ERROR",
    );
  }
  if (!response.ok) {
    throw new AppError(
      502,
      "The provider rejected the authorization code.",
      "PROVIDER_ERROR",
    );
  }
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token)
    throw new AppError(
      502,
      "The provider returned no access token.",
      "PROVIDER_ERROR",
    );
  return data.access_token;
}

export interface PersonalGenreSlice {
  genre: string;
  count: number;
}

export interface PersonalEntry {
  title: string;
  score: number;
  genres: string[];
}

export interface PersonalProfile {
  source: PersonalProvider;
  username: string;
  ratedCount: number;
  genres: PersonalGenreSlice[];
  /** Compact sample of the rated titles used for shared-genre personal fit. */
  entries: PersonalEntry[];
}

async function fetchAniListProfile(token: string): Promise<PersonalProfile> {
  const gql = async (query: string, variables?: Record<string, unknown>) => {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        accept: "application/json",
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) throw new AppError(502, "AniList personal import failed.", "PROVIDER_ERROR");
    const json = (await res.json()) as { data?: any; errors?: Array<{ message?: string }> };
    if (!json.data || json.errors?.length)
      throw new AppError(502, "AniList personal import failed.", "PROVIDER_ERROR");
    return json.data;
  };
  const viewer = await gql("query { Viewer { id name } }");
  const page = await gql(
    `query ($id: Int) { Page(perPage: 50) { mediaList(userId: $id, type: ANIME, sort: SCORE_DESC) { score media { genres title { romaji } } } } }`,
    { id: viewer.Viewer.id },
  );
  const mediaList = (page.Page?.mediaList || []) as Array<Record<string, any>>;
  const entries: PersonalEntry[] = mediaList
    .map((row) => ({
      title: row.media?.title?.romaji || "Untitled",
      score: Number(row.score) / 10,
      genres: (row.media?.genres || []).map((genre: string) => genre.toLowerCase()),
    }))
    .filter((entry) => Number.isFinite(entry.score) && entry.score > 0);
  return reduceProfile("anilist", viewer.Viewer.name, entries);
}

async function fetchMALProfile(token: string): Promise<PersonalProfile> {
  const res = await fetch(
    "https://api.myanimelist.net/v2/users/@me/animelist?limit=50&fields=list_status%7Bscore%7D,node%7Bgenres,title%7D",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok)
    throw new AppError(502, "MyAnimeList personal import failed.", "PROVIDER_ERROR");
  const json = (await res.json()) as { data?: Array<{ node?: any; list_status?: { score?: number } }> };
  const entries: PersonalEntry[] = (json.data || [])
    .map((row) => ({
      title: row.node?.title || "Untitled",
      score: Number(row.list_status?.score),
      genres: (row.node?.genres || []).map((genre: any) =>
        String(genre?.name || genre).toLowerCase(),
      ),
    }))
    .filter((entry) => Number.isFinite(entry.score) && entry.score > 0);
  const me = (await fetch("https://api.myanimelist.net/v2/users/@me", {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json())) as { name?: string };
  return reduceProfile("myanimelist", me.name || "MyAnimeList", entries);
}

export function reduceProfile(
  source: PersonalProvider,
  username: string,
  entries: Array<{ title?: string; score: number; genres: string[] }>,
): PersonalProfile {
  const counts = new Map<string, number>();
  for (const entry of entries)
    for (const genre of entry.genres)
      counts.set(genre, (counts.get(genre) || 0) + 1);
  const genres = [...counts.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre))
    .slice(0, 8);
  return {
    source,
    username,
    ratedCount: entries.length,
    genres,
    entries: entries.slice(0, 30).map((entry) => ({
      title: entry.title || "Untitled",
      score: entry.score,
      genres: entry.genres,
    })),
  };
}

export async function importPersonalProfile(
  provider: PersonalProvider,
  code: string,
  redirect: string,
  verifier?: string,
): Promise<PersonalProfile> {
  const token = await exchangeToken(provider, code, redirect, verifier);
  return provider === "anilist"
    ? fetchAniListProfile(token)
    : fetchMALProfile(token);
}
