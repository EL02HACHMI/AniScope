# Anime Pulse

Anime Pulse lives at `/pulse`, under the **Explore** navigation group alongside Guides. It is an English-language editorial publication, not a public forum or a live popularity ranking.

## Launch content

The archive contains 20 original, cited articles:

- Five reader questions: ratings across genres/seasons; episodes, release dates and credits; recommendations from the 2016–2026 era; Legend of the Galactic Heroes; Monster.
- Fifteen topical conversations: Frieren, Jujutsu Kaisen, Dandadan, Chainsaw Man, Demon Slayer, Solo Leveling, One Piece, The Apothecary Diaries, Delicious in Dungeon, Re:Zero, Oshi no Ko, Sakamoto Days, Bleach, Blue Lock, and You and I Are Polar Opposites.

Data lives in `src/shared/aniwa-features.ts` and `src/shared/aniwa-conversations.ts`, combined by `src/shared/aniwa.ts`. The internal Aniwa names are editorial module names; public routes and branding are Anime Pulse.

## Publishing and maintaining an article

1. Add an `AniwaPost` entry with a unique, lower-case hyphenated slug. Each article needs a real question, concise excerpt, original analysis, specific sections, a takeaway, a discussion prompt, and source links.
2. Check primary announcements and credits. Distinguish an announced continuation from a confirmed date and from a reviewed release. Do not describe editorial selection as measured popularity.
3. Include a dated snapshot for any numerical ratings. Recheck cited sources when updating `published`; the page displays that date as its source-check date. Do not automatically refresh the date without reviewing the facts.
4. Use an existing relevant illustration or add original local art. Describe abstract fallback artwork honestly in its alt text. Catalogue imagery is loaded lazily only for an exact title or a known alias; failed images reveal the local fallback.
5. Generate PNG social previews after changes to titles/slugs:

   ```sh
   npx --no-install tsx scripts/generate-pulse-share-cards.ts
   ```

   This offline authoring tool needs installed Playwright Chromium and Python/Pillow. Generated 1200×630 PNG files live in `public/pulse/shares/`; they are ordinary static assets at runtime. Browser downloads also offer original SVG cards without a server call. Update the generator's catalogue-count assertion if adding articles beyond the initial 20.
6. Run TypeScript checks and the focused tests before publishing. Build and deploy through the existing project workflow; a Git push is not itself proof of a successful production deployment.

The sitemap and server-rendered article/index pages derive from the same shared catalogue. Every article includes canonical/social metadata and BlogPosting structured data. Unknown article slugs return a noindex 404.

## Honest participation

Polls are **personal, device-local choices** in `localStorage`, keyed by article slug. They are not sent to the server, do not aggregate community votes, and cannot indicate how many people agree. Visitors can change or clear their choice. Storage failures are reported without claiming a choice was saved.

There are no public replies, user-created posts, fabricated engagement counts, email subscriptions, or scheduled publishing jobs. Readers can share a link or download a card. Streaming destinations are explicitly search links; availability is not guaranteed for every country.

Before opening public discussions, implement authenticated posting, server-side validation, rate limiting, spoiler controls, reporting, moderation queues and removal tools. Do not reuse a private local poll as an implied community result.

## Measurement and growth

The existing page-view analytics measure entry paths. `pulse_catalogue_click`, `pulse_guide_click`, and `pulse_memory_click` record the next step only after the site's existing analytics consent is accepted. Payloads contain an article slug, not search text, responses, or poll choices. No new tracker or analytics endpoint is introduced.

A practical next step is a manually selected weekly feature after reviewing visits and catalogue clicks. Genuine French/Arabic editions need reviewed original localization and a deliberate canonical/hreflang strategy; the English articles are not automatically translated or advertised as localized content.
