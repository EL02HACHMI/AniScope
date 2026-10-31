import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Radio,
} from "lucide-react";
import { useAPI } from "../api";
import {
  aniwaPostBySlug,
  aniwaPosts,
  aniwaReadingMinutes,
  aniwaShareImage,
  type AniwaPost,
} from "../shared/aniwa";
import { guideCardMeta, guides } from "../shared/guides";
import { findGuideAnime } from "../shared/guide-artwork";
import { publicAnimePath } from "../shared/slug";
import { crunchyrollSearchUrl } from "../shared/affiliate";
import type { SearchResult } from "../shared/types";
import { PulsePoll, PulseShare } from "../PulseInteractions";
import { trackPulseAction } from "../pulse-analytics";
import { GuideArtwork } from "./GuideArtwork";
import { clearPulseSchema, setPulseMetadata } from "../pulse-metadata";

function FollowTheStory({ post }: { post: AniwaPost }) {
  const result = useAPI<SearchResult>(
    `/search?q=${encodeURIComponent(post.anime)}&limit=8`,
  );
  const anime = findGuideAnime(post.anime, result.data?.items ?? []);
  const relatedGuides = guides.filter(
    (guide) =>
      guideCardMeta(guide).name.toLowerCase() === post.anime.toLowerCase(),
  );
  return (
    <aside className="aniwa-follow" aria-labelledby="pulse-follow-title">
      <span className="aniwa-label">
        <BookOpen size={13} aria-hidden="true" /> TAKE IT FROM HERE
      </span>
      <h2 id="pulse-follow-title">From the conversation to your watchlist.</h2>
      <div className="aniwa-follow-links">
        <Link
          to={
            anime
              ? publicAnimePath(anime)
              : `/search?q=${encodeURIComponent(post.anime)}`
          }
          onClick={() => trackPulseAction("catalogue", post.slug)}
        >
          {anime
            ? `${post.anime}: reviews & verdict`
            : `Find ${post.anime} in the catalogue`}{" "}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        {relatedGuides.map((guide) => (
          <Link
            key={guide.slug}
            to={`/guides/${guide.slug}`}
            onClick={() => trackPulseAction("guide", post.slug)}
          >
            More anime like {post.anime}{" "}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        ))}
        {!relatedGuides.length && (
          <Link
            to="/guides"
            onClick={() => trackPulseAction("guide", post.slug)}
          >
            Find your next watch in our guides{" "}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        )}
        <a
          href={crunchyrollSearchUrl(post.anime)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Search Crunchyroll <ExternalLink size={14} aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={() => {
            trackPulseAction("memory", post.slug);
            window.dispatchEvent(new Event("aniworth:memory"));
          }}
        >
          Remember a similar scene? Try By Memory{" "}
          <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      </div>
      <p>
        Streaming availability varies by country and can change. A search link
        is not a promise that a title is licensed in your region; check the
        anime’s catalogue page for sourced watch links.
      </p>
    </aside>
  );
}

function PulseInfographic({
  infographic,
}: {
  infographic: NonNullable<AniwaPost["infographic"]>;
}) {
  return (
    <figure className="aniwa-infographic">
      <figcaption>
        <span className="aniwa-label">{infographic.eyebrow}</span>
        <strong>{infographic.title}</strong>
      </figcaption>
      <dl>
        {infographic.items.map((item) => (
          <div key={`${item.value}-${item.label}`}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
            <span>{item.note}</span>
          </div>
        ))}
      </dl>
      <p>{infographic.note}</p>
    </figure>
  );
}

export default function PulseArticlePage() {
  const { slug = "" } = useParams();
  const post = aniwaPostBySlug(slug);
  useEffect(() => {
    setPulseMetadata({
      title: post
        ? `${post.title} | Anime Pulse | AniWorth`
        : "Article not found | Anime Pulse",
      description:
        post?.excerpt ?? "Explore original Anime Pulse articles on AniWorth.",
      image: aniwaShareImage(post ?? aniwaPosts[0]),
      imageAlt:
        post?.imageAlt ??
        "AniWorth Anime Pulse editorial illustration",
      article: Boolean(post),
      post,
    });
    return clearPulseSchema;
  }, [post]);

  if (!post)
    return (
      <main className="aniwa-page" lang="en">
        <div className="container aniwa-empty">
          <Radio size={32} aria-hidden="true" />
          <h1>This conversation hasn’t started.</h1>
          <p>
            That article isn’t in the archive. There are plenty of other stories
            to explore.
          </p>
          <Link className="pulse-button" to="/pulse">
            Back to Anime Pulse
          </Link>
        </div>
      </main>
    );

  const related = aniwaPosts
    .filter((candidate) => candidate.slug !== post.slug)
    .sort(
      (a, b) =>
        Number(b.anime === post.anime) - Number(a.anime === post.anime) ||
        Number(b.category === post.category) -
          Number(a.category === post.category),
    )
    .slice(0, 3);
  const firstSource = post.sources[0];
  return (
    <main className="aniwa-page" lang="en">
      <article className="container aniwa-article">
        <Link to="/pulse" className="aniwa-back">
          <ArrowLeft size={14} aria-hidden="true" /> All Anime Pulse articles
        </Link>
        <header className="aniwa-article-header">
          <span className="aniwa-label">
            {post.category} / {post.anime}
          </span>
          <h1>{post.title}</h1>
          <p className="aniwa-article-question">{post.question}</p>
          <div className="aniwa-meta">
            <span>AniWorth editorial</span>
            <span>
              <Clock3 size={13} aria-hidden="true" />{" "}
              {aniwaReadingMinutes(post)} min read
            </span>
            <time dateTime={post.published}>{post.published}</time>
            <span>English · Spoiler-aware</span>
          </div>
        </header>
        <div className="aniwa-article-visual">
          <img
            className="aniwa-article-hero"
            src={post.image}
            alt={post.imageAlt}
            width="1200"
            height="630"
            fetchPriority="high"
          />
          <GuideArtwork
            className="aniwa-article-catalogue"
            title={post.anime}
            landscape
            eager
          />
          <span className="aniwa-article-image-shade" aria-hidden="true" />
          <span className="aniwa-article-image-caption">
            {post.anime}
            <small>ANIME PULSE / THE BIGGER PICTURE</small>
          </span>
        </div>
        <div className="aniwa-reading-layout">
          <div className="aniwa-prose">
            <aside
              className="aniwa-context"
              aria-labelledby="pulse-context-title"
            >
              <span className="aniwa-label">
                <CheckCircle2 size={13} aria-hidden="true" /> THE SOURCE CHECK
              </span>
              <h2 id="pulse-context-title">Why this topic is in Pulse</h2>
              <p>{post.sections[0]?.paragraphs[0]}</p>
              <div className="aniwa-context-source">
                Checked <time dateTime={post.published}>{post.published}</time>
                {firstSource && (
                  <>
                    {" "}
                    ·{" "}
                    <a
                      href={firstSource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {firstSource.label}{" "}
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </>
                )}
              </div>
              <p className="aniwa-context-note">
                An editorial selection, not a measured trending rank. Sources
                describe the status when checked; announcements and scores may
                change.
              </p>
            </aside>
            <p className="aniwa-standfirst">{post.excerpt}</p>
            {post.sections.map((section, index) => (
              <section
                className="aniwa-section"
                id={`section-${index + 1}`}
                key={section.heading}
              >
                <h2>{section.heading}</h2>
                {(index === 0
                  ? section.paragraphs.slice(1)
                  : section.paragraphs
                ).map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.bullets && (
                  <ul>
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
                {index === 1 && post.infographic && (
                  <PulseInfographic infographic={post.infographic} />
                )}
              </section>
            ))}
            <aside className="aniwa-answer">
              <span className="aniwa-label">THE ANIWORTH TAKE</span>
              <h2>The short version</h2>
              <p>{post.takeaway}</p>
            </aside>
            <section
              className="aniwa-discussion"
              aria-labelledby="pulse-question-title"
            >
              <span className="aniwa-label">YOUR SIDE OF THE CONVERSATION</span>
              <h2 id="pulse-question-title">{post.discussion}</h2>
              <p>
                Take the question to a friend, or share the article with your
                own take. Public replies aren’t open yet.
              </p>
              <PulsePoll
                slug={post.slug}
                question="Are you watching it?"
                key={post.slug}
              />
            </section>
            <section
              className="aniwa-sources"
              aria-labelledby="pulse-sources-title"
            >
              <h2 id="pulse-sources-title">Sources & further reading</h2>
              <p>
                Checked {post.published}. External pages may contain story
                spoilers. The analysis here is AniWorth’s; linked sources
                support the facts.
              </p>
              <ol>
                {post.sources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {source.label}{" "}
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ol>
              <p>
                Spotted an outdated fact?{" "}
                <Link to="/contact">Send an editorial correction.</Link>
              </p>
            </section>
          </div>
          <aside className="aniwa-sidebar">
            <nav className="aniwa-contents" aria-label="In this article">
              <span className="aniwa-label">IN THIS ARTICLE</span>
              {post.sections.map((section, index) => (
                <a key={section.heading} href={`#section-${index + 1}`}>
                  {section.heading}
                </a>
              ))}
            </nav>
            <PulseShare slug={post.slug} title={post.title} />
            <p className="aniwa-sidebar-note">
              Read with curiosity. Disagree without spoiling the next episode.
            </p>
          </aside>
        </div>
        <FollowTheStory post={post} />
        <nav
          className="aniwa-related"
          aria-label="Related Anime Pulse articles"
        >
          <span className="aniwa-label">ONE MORE BEFORE YOU GO?</span>
          <h2>Keep the curiosity going.</h2>
          <div>
            {related.map((item) => (
              <Link key={item.slug} to={`/pulse/${item.slug}`}>
                <span>{item.category}</span>
                <strong>{item.title}</strong>
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            ))}
          </div>
          <Link to="/pulse" className="aniwa-all-link">
            Browse all {aniwaPosts.length} articles{" "}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </nav>
      </article>
    </main>
  );
}
