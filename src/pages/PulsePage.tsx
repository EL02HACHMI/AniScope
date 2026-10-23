import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowUpRight,
  Clock3,
  Radio,
  Search,
  Sparkles,
} from "lucide-react";
import {
  aniwaCategories,
  aniwaDescription,
  aniwaPosts,
  aniwaReadingMinutes,
  filterAniwaPosts,
  type AniwaPost,
} from "../shared/aniwa";
import { GuideArtwork } from "./GuideArtwork";
import { clearPulseSchema, setPulseMetadata } from "../pulse-metadata";

export function PulseCard({ post }: { post: AniwaPost }) {
  return (
    <article className="aniwa-card">
      <Link to={`/pulse/${post.slug}`} className="aniwa-card-link">
        <div className="aniwa-card-visual">
          <img
            className="aniwa-card-art"
            src={post.image}
            alt={post.imageAlt}
            width="1200"
            height="630"
            loading="lazy"
            decoding="async"
          />
          <GuideArtwork
            className="aniwa-card-catalogue"
            title={post.anime}
            landscape
          />
          <span className="aniwa-card-shade" aria-hidden="true" />
          <span className="aniwa-card-topic">{post.anime}</span>
          <ArrowUpRight
            className="aniwa-card-arrow"
            size={18}
            aria-hidden="true"
          />
        </div>
        <div className="aniwa-card-copy">
          <span className="aniwa-label">{post.category}</span>
          <h3>{post.title}</h3>
          <p>{post.excerpt}</p>
          <div className="aniwa-card-meta">
            <span>
              <Clock3 size={12} aria-hidden="true" />{" "}
              {aniwaReadingMinutes(post)} min read
            </span>
            <span>
              Checked <time dateTime={post.published}>{post.published}</time>
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

export default function PulsePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All posts");
  const posts = filterAniwaPosts(query, category);
  const featured = aniwaPosts.find(
    (post) => post.category === "In the conversation",
  )!;

  useEffect(() => {
    setPulseMetadata({
      title: "Anime Pulse — Curated anime conversations — AniWorth",
      description: aniwaDescription,
      image: "/social/aniworth-pulse.jpg",
      imageAlt:
        "AniWorth Anime Pulse wordmark on a dark plum editorial background",
      collection: true,
    });
    return clearPulseSchema;
  }, []);

  return (
    <main className="aniwa-page" lang="en">
      <section className="container aniwa-index">
        <header className="aniwa-hero">
          <div className="aniwa-hero-copy">
            <div className="aniwa-label">
              <Radio size={14} aria-hidden="true" /> THE CONVERSATION AFTER THE
              CREDITS
            </div>
            <h1>
              Anime <span>Pulse</span>
              <i aria-hidden="true">.</i>
            </h1>
            <p className="aniwa-lead">
              The shows on your mind.
              <br />
              The questions worth staying for.
            </p>
            <p className="aniwa-hero-description">
              Fresh context, honest takes, and a little help choosing what comes
              next. No hype scoreboard. Just anime worth talking about.
            </p>
            <a className="pulse-button" href="#pulse-stories">
              Find your next conversation{" "}
              <ArrowDown size={15} aria-hidden="true" />
            </a>
          </div>
          <Link
            className="aniwa-feature"
            to={`/pulse/${featured.slug}`}
            aria-label={`Featured: ${featured.title}`}
          >
            <img
              src={featured.image}
              alt=""
              width="1200"
              height="630"
              fetchPriority="high"
            />
            <GuideArtwork
              className="aniwa-feature-catalogue"
              title={featured.anime}
              landscape
              eager
            />
            <span className="aniwa-feature-shade" aria-hidden="true" />
            <span className="aniwa-feature-tag">
              <Sparkles size={12} aria-hidden="true" /> IN FOCUS
            </span>
            <span className="aniwa-feature-copy">
              <small>FRIEREN / THE ART OF TAKING YOUR TIME</small>
              <strong>
                Not every great story
                <br />
                needs to hurry.
              </strong>
              <span>
                Read the AniWorth take{" "}
                <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            </span>
          </Link>
        </header>
        <div className="aniwa-editorial-note">
          <span className="aniwa-live-dot" aria-hidden="true" />
          <p>
            Curated, not algorithm-ranked. Sources checked{" "}
            <time dateTime="2026-10-23">23 October 2026</time>. Release plans
            and ratings can change.
          </p>
          <span>{aniwaPosts.length} ORIGINAL READS</span>
        </div>
        <section
          id="pulse-stories"
          className="aniwa-library"
          aria-labelledby="pulse-stories-title"
        >
          <div className="aniwa-library-heading">
            <div>
              <span className="aniwa-label">FOLLOW YOUR CURIOSITY</span>
              <h2 id="pulse-stories-title">Less scrolling. More substance.</h2>
            </div>
            <Link to="/guides">
              Looking for recommendations?{" "}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="aniwa-tools">
            <div
              className="aniwa-filters"
              role="group"
              aria-label="Filter articles by topic"
            >
              {aniwaCategories.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <label className="aniwa-search">
              <Search size={16} aria-hidden="true" />
              <span className="aniwa-sr-only">Search Anime Pulse</span>
              <input
                type="search"
                placeholder="An anime, a question…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>
          <p className="aniwa-results" role="status">
            {posts.length} {posts.length === 1 ? "article" : "articles"} /{" "}
            {category}
          </p>
          {posts.length ? (
            <div className="aniwa-grid">
              {posts.map((post) => (
                <PulseCard key={post.slug} post={post} />
              ))}
            </div>
          ) : (
            <div className="aniwa-empty">
              <Search size={28} aria-hidden="true" />
              <h3>No stories found just yet.</h3>
              <p>Try another anime or explore all our conversations.</p>
              <button
                type="button"
                className="pulse-button"
                onClick={() => {
                  setQuery("");
                  setCategory("All posts");
                }}
              >
                Reset filters
              </button>
            </div>
          )}
        </section>
        <aside className="aniwa-memory">
          <div>
            <span className="aniwa-label">IT’S ON THE TIP OF YOUR TONGUE</span>
            <h2>A scene. A feeling. That one anime.</h2>
            <p>
              Describe what you remember. Our By Memory search can help you find
              the title.
            </p>
          </div>
          <button
            type="button"
            className="pulse-button pulse-button-secondary"
            onClick={() => window.dispatchEvent(new Event("aniworth:memory"))}
          >
            Find it by memory <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        </aside>
        <p className="aniwa-publication-note">
          English-language editorial. No public comments or vote totals yet;
          we’re starting with useful stories, not an empty forum.
        </p>
      </section>
    </main>
  );
}
