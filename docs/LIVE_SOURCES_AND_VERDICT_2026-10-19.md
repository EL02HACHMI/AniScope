# Sources and direct critical verdicts — 2026-10-19

## Real network checks

These results came from actual requests made locally, not fixture tests. They do not establish that Render has identical network access or configuration.

| Source | Observed result | Actual role |
| --- | --- | --- |
| AniList | Search returned 3 titles; 20 reviews retrieved for Fullmetal Alchemist: Brotherhood | Catalogue, ratings, distribution, written reviews |
| Tenrai | Search returned 3 titles; 20 reviews retrieved for MAL ID 5114 | MAL catalogue, ratings and written reviews through an unofficial API |
| Kitsu | Search returned 4 titles | Catalogue and cross-ratings; the current adapter does not expose written reviews |
| Jikan | Adapter returned `PROVIDER_NETWORK` | Not operational in this environment; disabled locally and already disabled in the Render blueprint. No bypass attempted |
| MyAnimeList official | No request sent: `MAL_CLIENT_ID` is missing | Configured adapter supports catalogue/ratings/recommendations, not written reviews |

A cross-source request for `tenrai:5114` retrieved **40 distinct reviews from Tenrai and AniList**. A current-year catalogue request returned **10 merged titles from 2026**, without provider warnings after disabling the failing Jikan source. This is one paginated result, not a claim to index every anime or every review.

Search already queried all enabled providers. Review retrieval previously consulted only the provider encoded in the page URL. It now joins enabled review-capable sources using a verified MAL ID, including an AniList ID lookup by MAL ID. It retains partial results and source-specific warnings on failure. It never guesses a sequel match from a similar title. A Kitsu-only record without a MAL ID retains that limitation.

MAL mirrors share one deduplication namespace; their copies do not become independent votes. Independent AniList reviews remain separate. Analyzed input is capped at `AI_MAX_REVIEWS` and sampled across platforms. Very low ratings are not excluded from this selection. Provenance and collection dates remain attached to the reviews.

No new provider permissions or reuse rights were asserted by these checks. Existing authorization flags remain in force. API access alone does not establish republication rights.

## Real OpenAI check

- Local `.env` contained a key, but `AI_PROVIDER=local` prevented the OpenAI path from being selected. It was changed to `openai-compatible`; no secret was printed or committed.
- `GET /v1/models/gpt-6-luna`: **HTTP 200**. The key can access this model's metadata.
- A real generation request to `POST /v1/responses`, using retrieved audience reviews: **HTTP 429**. The app returned `AI_QUOTA` and retained its deterministic thematic fallback.
- Therefore **no successful real AI-written verdict was demonstrated**. Verify the account's API credit/quota and rate limits before declaring generation operational. Model access does not prove available generation quota.
- Requests use JSON mode, server-side credentials and output validation, following [OpenAI structured-output documentation](https://developers.openai.com/api/docs/guides/structured-outputs). No training or fine-tuning is needed for this use case.

## Resulting editorial behavior

- Removed the emoji from the verdict heading and the trophy emoji on discovery cards.
- A disputed aspect no longer automatically labels the entire anime “DIVISIVE ANIME”. A strong positive consensus can remain a recommendation with a caveat.
- Generated output returns one explicit decision (`MUST_WATCH`, `WORTH_WATCHING`, `MIXED` or `SKIP`). Both the displayed title and the critical paragraph use that decision.
- The prompt requires a connected explanation of why the experience works or fails, avoids stock neutrality and source/report language, and prohibits spoilers and invented details. Evidence IDs remain internal and validated; methodology remains available on demand.
- Public verdict generation is enabled by `AI_PUBLIC_VERDICTS=true`, within the existing daily AI budget and shared cache. Personal affinity and deeper Premium endpoints retain subscription checks. Thematic fallback is visibly identified when AI is unavailable.
- Popularity and rating sorting now apply after multi-source catalogue merging, rather than only inside individual provider pages.

## Deployment and retesting

Render needs `AI_PROVIDER=openai-compatible`, `AI_BASE_URL=https://api.openai.com/v1`, the intended `AI_MODEL`, `AI_API_KEY`, and `AI_PUBLIC_VERDICTS=true`. The last setting is in `render.yaml`; a manually configured service may need the environment value set in its dashboard.

The public shared verdict is cached for 30 minutes. Failed generations also cache their supported fallback to avoid repeated paid/quota-limited attempts. After resolving quota, allow the cache to expire or restart the backend before retesting. Browser tests use fixtures and cannot validate production keys.

Local evidence is retained in ignored `.local/live-sources-audit.log`, `.local/live-verdict-test.log` and `.local/live-auth-releases.log`. Raw review input and credentials are excluded from Git.

## Regression verification

- Full unit suite: 139 passed, 6 database tests skipped in this run. A subsequently added minority-criticism case was checked in a targeted run: 13 verdict/watch-guide/source-aggregation tests passed. The database model did not change; the preceding deployment repair ran all 143 then-existing tests on actual local PostgreSQL.
- Browser suite: **32 passed**, using compiled assets and intercepted fixture data. This is UI evidence, not proof of live generation.
- Production build, TypeScript, lint, rendered HTML and local compiled-server smoke checks passed. The public key/credential scan found no secret in Git candidates or the client bundle.
- Live AI verdict readiness remains **BLOCKED by HTTP 429**, independently of these passing simulated and local checks.
