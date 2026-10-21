import { useEffect, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  guideCardBackground,
  guideCardMeta,
  guides,
} from "../shared/guides";
import { GuideArtwork } from "./GuideArtwork";

const petals = Array.from({ length: 18 }, (_, index) => index);

export default function GuidesPage() {
  useEffect(() => {
    document.title = "Anime guides — AniWorth";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        "Practical anime guides: find shows like the ones you loved, compare tones and decide what to watch next.",
      );
  }, []);

  return (
    <main className="guides-page">
      <section className="guides-world">
        <div className="guides-world-art" aria-hidden="true" />
        <div className="guides-aurora" aria-hidden="true" />
        <div className="guides-stars" aria-hidden="true" />
        <div className="guides-petals" aria-hidden="true">
          {petals.map((petal) => (
            <span
              className="guides-petal"
              key={petal}
              style={{ "--i": petal } as CSSProperties}
            />
          ))}
        </div>

        <div className="container guides-hero">
          <div className="guides-hero-copy">
            <div className="eyebrow">ANIWORTH / THE NIGHT GARDEN</div>
            <h1>
              Find the next show{" "}
              <span className="guides-title-accent">without guessing</span>
            </h1>
            <p className="lead">
              Short, opinionated guides built around what you actually liked:
              tone, pacing, setting and the kind of story you want next.
            </p>
            <div className="guides-hero-actions">
              <a className="guides-enter" href="#guide-archive">
                Enter the archive
                <span aria-hidden="true">&darr;</span>
              </a>
              <span className="guides-hero-note">
                {guides.length} curated routes &middot; spoiler-aware
              </span>
            </div>
          </div>

          <div className="guides-sigil" aria-hidden="true">
            <span className="guides-sigil-ring" />
            <span className="guides-sigil-ring guides-sigil-ring-inner" />
            <span className="guides-sigil-moon" />
            <span className="guides-sigil-flower guides-sigil-flower-a" />
            <span className="guides-sigil-flower guides-sigil-flower-b" />
            <span className="guides-sigil-flower guides-sigil-flower-c" />
            <span className="guides-sigil-core">
              <strong>{guides.length}</strong>
              <small>routes</small>
            </span>
          </div>
        </div>
      </section>

      <section
        className="container guides-archive"
        id="guide-archive"
        aria-labelledby="guides-archive-title"
      >
        <header className="guides-library-head">
          <div>
            <div className="eyebrow">THE ARCHIVE</div>
            <h2 id="guides-archive-title">Guides</h2>
          </div>
          <div className="guides-library-meta">
            <span>{guides.length} routes</span>
            <span>Updated October 2026</span>
          </div>
        </header>
        <p className="guides-library-intro">
          Start with the show you already love. Each card opens a spoiler-aware
          route to what to watch next.
        </p>

        <ol className="guides-poster-list">
          {guides.map((guide, index) => {
            const meta = guideCardMeta(guide);
            return (
              <li
                className="guides-poster-item"
                key={guide.slug}
                style={{ "--i": index } as CSSProperties}
              >
                <Link
                  className="guides-poster"
                  to={`/guides/${guide.slug}`}
                  aria-label={guide.title}
                >
                  <img
                    className="guides-poster-art"
                    src={guideCardBackground(guide)}
                    alt=""
                    width="1200"
                    height="630"
                    loading="lazy"
                    decoding="async"
                  />
                  <GuideArtwork
                    className="guides-poster-anime"
                    title={meta.name}
                  />
                  <span className="guides-poster-shade" aria-hidden="true" />
                  <span className="guides-poster-glow" aria-hidden="true" />
                  <span className="guides-poster-content">
                    <span className="guides-poster-heading">
                      <span className="guides-poster-kicker">
                        <span>Anime like</span>
                        <span>Updated {guide.updated.slice(0, 4)}</span>
                      </span>
                      <span className="guides-poster-title">{meta.name}</span>
                      <span className="guides-poster-subtitle">
                        {meta.subtitle}
                      </span>
                    </span>
                    <span className="guides-poster-tags">
                      {meta.genres.join(" · ")}
                    </span>
                  </span>
                  <span className="guides-poster-arrow" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>

        <aside className="guides-archive-cta">
          <div>
            <div className="eyebrow">NOT SURE YET?</div>
            <h2>Start with a memory, not a title.</h2>
            <p>
              Describe a scene you remember and let the catalogue narrow the
              field.
            </p>
          </div>
          <button
            className="guides-enter"
            type="button"
            onClick={() => window.dispatchEvent(new Event("aniworth:memory"))}
          >
            Open memory search
            <span aria-hidden="true">&#8599;</span>
          </button>
        </aside>
      </section>
    </main>
  );
}
