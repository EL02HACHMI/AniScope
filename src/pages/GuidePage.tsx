import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useAPI, type Config } from "../api";
import { trackOutboundEvent } from "../analytics";
import { Empty } from "../components";
import {
  amazonSearchUrl,
  crunchyrollSearchUrl,
  type AffiliateConfig,
} from "../shared/affiliate";
import { guideBySlug, guideCardMeta, guideSectionID } from "../shared/guides";
import { GuideArtwork } from "./GuideArtwork";
import { setEditorialMetadata } from "../editorial-metadata";

function initialAffiliate(): AffiliateConfig | undefined {
  try {
    const serialized = document.getElementById("aniworth-affiliate")?.textContent;
    if (!serialized) return undefined;
    return JSON.parse(serialized) as AffiliateConfig;
  } catch {
    return undefined;
  }
}

export default function GuidePage() {
  const { slug = "" } = useParams();
  const guide = guideBySlug(slug);
  const config = useAPI<Config>("/config");
  const [serverAffiliate] = useState(initialAffiliate);
  const affiliate = config.data?.affiliate ?? serverAffiliate;
  const amazonAffiliate = Boolean(affiliate?.amazonTag);

  useEffect(() => {
    setEditorialMetadata({
      title: guide ? `${guide.title} — AniWorth` : "Guide not found — AniWorth",
      description:
        guide?.description || "Browse practical anime guides on AniWorth.",
      image: guide?.image ?? "/social/aniworth-default.jpg",
      imageAlt:
        guide?.imageAlt ?? "AniWorth anime guide editorial illustration",
    });
  }, [guide]);

  if (!guide)
    return (
      <div className="container page">
        <Empty
          title="This guide does not exist"
          text="Browse the guide index to find another route into the catalogue."
        />
        <Link className="button" to="/guides">
          Back to guides
        </Link>
      </div>
    );

  return (
    <main className="container page guide-article" lang="en">
      <Link className="guide-back" to="/guides">
        <ArrowLeft size={15} aria-hidden="true" />
        All guides
      </Link>
      <header className="guide-header">
        <div className="eyebrow">ANIWORTH / GUIDE</div>
        <h1>{guide.title}</h1>
        <p className="lead">{guide.intro}</p>
        <p className="guide-meta">Updated {guide.updated}</p>
        <img
          className="guide-hero"
          src={guide.image}
          alt={guide.imageAlt}
          width="1200"
          height="630"
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
        {guideCardMeta(guide).artTitle && (
          <GuideArtwork
            className="guide-hero-anime"
            title={guideCardMeta(guide).artTitle}
          />
        )}
      </header>
      {guide.sections.length > 1 && (
        <nav className="guide-toc" aria-label="On this page">
          <span className="guide-toc-label">On this page</span>
          <ol>
            {guide.sections.map((section, index) => (
              <li key={section.heading}>
                <a href={`#${guideSectionID(index)}`}>{section.heading}</a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {guide.jumpLinks?.length ? (
        <nav className="guide-jumps" aria-label="Browse related genres">
          {guide.jumpLinks.map((link) => (
            <Link key={link.href} to={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      ) : null}
      {guide.sections.map((section, index) => (
        <section
          className="guide-section"
          id={guideSectionID(index)}
          key={section.heading}
        >
          <h2>{section.heading}</h2>
          {section.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {section.bullets?.length ? (
            <ul className="guide-bullets">
              {section.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          ) : null}
          {section.picks && (
            <ol className="guide-picks">
              {section.picks.map((pick) => {
                const amazonHref = amazonSearchUrl(pick.title, affiliate);
                const crunchyrollHref = crunchyrollSearchUrl(pick.title);
                return (
                  <li
                    className={`guide-pick${pick.rank ? " guide-pick-ranked" : ""}`}
                    key={pick.title}
                  >
                    {pick.rank ? (
                      <span
                        className="guide-pick-rank"
                        aria-label={`Rank ${pick.rank}`}
                      >
                        #{String(pick.rank).padStart(2, "0")}
                      </span>
                    ) : (
                      <GuideArtwork
                        className="guide-pick-art"
                        title={pick.title}
                      />
                    )}
                    <div className="guide-pick-copy">
                      <h3>
                        <Link to={pick.href}>{pick.title}</Link>
                      </h3>
                      {pick.meta && (
                        <p className="guide-pick-meta">{pick.meta}</p>
                      )}
                      <p>{pick.reason}</p>
                      {pick.audience && (
                        <p className="guide-pick-audience">{pick.audience}</p>
                      )}
                      <div className="guide-pick-actions">
                        {affiliate && (
                          <a
                            className="guide-pick-action guide-pick-buy"
                            href={amazonHref}
                            target="_blank"
                            rel={
                              amazonAffiliate
                                ? "sponsored nofollow noopener noreferrer"
                                : "noopener noreferrer"
                            }
                            onClick={() =>
                              trackOutboundEvent("amazon", {
                                animeId: `guide:${guide.slug}`,
                                placement: "guide",
                              })
                            }
                          >
                            {amazonAffiliate
                              ? "Buy on Amazon"
                              : "Search on Amazon"}
                            {amazonAffiliate && (
                              <span className="affiliate-badge">Affiliate</span>
                            )}
                            <span aria-hidden="true">↗</span>
                          </a>
                        )}
                        <a
                          className="guide-pick-action"
                          href={crunchyrollHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            trackOutboundEvent("crunchyroll", {
                              animeId: `guide:${guide.slug}`,
                              placement: "guide",
                            })
                          }
                        >
                          Search Crunchyroll
                          <span aria-hidden="true">↗</span>
                        </a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {section.picks && amazonAffiliate && (
            <p className="guide-disclosure">
              As an Amazon Associate, AniWorth earns from qualifying purchases.
            </p>
          )}
        </section>
      ))}
      {guide.sources?.length ? (
        <section
          className="guide-sources"
          aria-labelledby="guide-sources-title"
        >
          <h2 id="guide-sources-title">Sources and further reading</h2>
          <ul>
            {guide.sources.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {source.label}
                  <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
          <p>
            These links support factual details and catalogue information.
            Rankings, verdicts and recommendations are AniWorth editorial
            judgment.
          </p>
        </section>
      ) : null}
      <aside className="guide-callout">
        <p>
          Open any anime page to see its sourced verdict, audience context and
          legal watch or purchase links.
        </p>
        <Link className="button secondary" to="/discover">
          Explore the catalogue
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </aside>
      <nav className="guide-related" aria-label="Related guides and catalogues">
        {guide.related.map((link) => (
          <Link key={link.href} to={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}
