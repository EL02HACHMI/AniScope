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
import { guideBySlug } from "../shared/guides";
import { GuideArtwork } from "./GuideArtwork";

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
    document.title = guide ? `${guide.title} — AniWorth` : "Guide not found — AniWorth";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        guide?.description ||
          "Browse practical anime guides on AniWorth.",
      );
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
    <main className="container page guide-article">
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
        />
        <GuideArtwork
          className="guide-hero-anime"
          title={guide.title.replace(/^Anime like\s+/i, "").split(":")[0]}
        />
      </header>
      {guide.sections.map((section) => (
        <section className="guide-section" key={section.heading}>
          <h2>{section.heading}</h2>
          {section.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {section.picks && (
            <ol className="guide-picks">
              {section.picks.map((pick) => {
                const amazonHref = amazonSearchUrl(pick.title, affiliate);
                const crunchyrollHref = crunchyrollSearchUrl(pick.title);
                return (
                  <li className="guide-pick" key={pick.title}>
                    <GuideArtwork className="guide-pick-art" title={pick.title} />
                    <div className="guide-pick-copy">
                      <h3>
                        <Link to={pick.href}>{pick.title}</Link>
                      </h3>
                      <p>{pick.reason}</p>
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
