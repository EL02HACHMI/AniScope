import { ArrowUpRight, Play, ShoppingBag } from "lucide-react";
import { tr, useLocale } from "../i18n";
import {
  amazonSearchUrl,
  crunchyrollSearchUrl,
  type AffiliateConfig,
} from "../shared/affiliate";
import type { Anime } from "../shared/types";

type OutboundProvider = "amazon" | "crunchyroll";

function trackOutbound(
  provider: OutboundProvider,
  animeId: string,
  language: string,
) {
  // Keep the click useful even when analytics is blocked or unavailable.
  try {
    void fetch("/api/v1/events/outbound", {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        animeId,
        language,
        placement: "detail-watch",
      }),
    }).catch(() => undefined);
  } catch {
    // Outbound navigation must never depend on tracking.
  }
}

/**
 * High-intent links shown on every anime page. Amazon is commission-bearing
 * only when an Associates tag is configured; Crunchyroll is an official search
 * link so users can check availability without AniWorth hosting any video.
 */
export function WatchOptions({
  anime,
  title,
  affiliate,
}: {
  anime: Anime;
  title: string;
  affiliate?: AffiliateConfig;
}) {
  const language = useLocale();
  const amazonHref = amazonSearchUrl(title, affiliate);
  const crunchyrollHref = crunchyrollSearchUrl(title);
  const amazonAffiliate = Boolean(affiliate?.amazonTag);

  return (
    <section
      id="watch"
      className="detail-section watch-options"
      aria-labelledby="watch-title"
    >
      <div className="section-heading">
        <div>
          <div className="eyebrow">{tr("REGARDER OU ACHETER")}</div>
          <h2 id="watch-title">{tr("Où regarder et acheter")}</h2>
        </div>
      </div>
      <div className="watch-options-grid">
        <a
          className="watch-option"
          href={crunchyrollHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackOutbound("crunchyroll", anime.id, language)}
        >
          <span className="watch-option-icon" aria-hidden="true">
            <Play size={18} />
          </span>
          <span className="watch-option-copy">
            <strong>{tr("Chercher sur Crunchyroll")}</strong>
            <small>
              {tr(
                "Catalogue officiel. Disponibilité variable selon le pays.",
              )}
            </small>
          </span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
        <a
          className="watch-option"
          href={amazonHref}
          target="_blank"
          rel={amazonAffiliate ? "sponsored noopener noreferrer" : "noopener noreferrer"}
          onClick={() => trackOutbound("amazon", anime.id, language)}
        >
          <span className="watch-option-icon" aria-hidden="true">
            <ShoppingBag size={18} />
          </span>
          <span className="watch-option-copy">
            <strong>
              {amazonAffiliate
                ? tr("Acheter sur Amazon")
                : tr("Chercher sur Amazon")}
            </strong>
            <small>
              {tr(
                "Blu-ray, manga et produits dérivés. Ouvre Amazon dans un nouvel onglet.",
              )}
            </small>
          </span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
      {amazonAffiliate && (
        <p className="small muted watch-disclosure">
          {tr(
            "Certains liens sont des liens affiliés. AniWorth peut percevoir une commission sur les achats éligibles, sans surcoût pour vous.",
          )}
        </p>
      )}
      <p className="small muted watch-disclosure">
        {tr(
          "AniWorth ne diffuse pas d’anime. Vérifiez la disponibilité dans votre pays.",
        )}
      </p>
    </section>
  );
}
