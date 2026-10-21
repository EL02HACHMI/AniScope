import { ArrowUpRight, Play, ShoppingBag } from "lucide-react";
import { tr, useLocale } from "../i18n";
import { trackOutboundEvent } from "../analytics";
import {
  amazonSearchUrl,
  crunchyrollSearchUrl,
  type AffiliateConfig,
} from "../shared/affiliate";
import type { Anime } from "../shared/types";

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
          onClick={() =>
            trackOutboundEvent("crunchyroll", {
              animeId: anime.id,
              language,
              placement: "detail-watch",
            })
          }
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
          onClick={() =>
            trackOutboundEvent("amazon", {
              animeId: anime.id,
              language,
              placement: "detail-watch",
            })
          }
        >
          <span className="watch-option-icon" aria-hidden="true">
            <ShoppingBag size={18} />
          </span>
          <span className="watch-option-copy">
            <strong>
              {amazonAffiliate
                ? tr("Acheter sur Amazon")
                : tr("Chercher sur Amazon")}
              {amazonAffiliate && (
                <span className="affiliate-badge">{tr("Affilié")}</span>
              )}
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
            "En tant que Partenaire Amazon, AniWorth perçoit une commission sur les achats éligibles.",
          )}
        </p>
      )}
    </section>
  );
}
