import { ArrowUpRight, Play } from "lucide-react";
import { tr, useLocale } from "../i18n";
import { trackOutboundEvent } from "../analytics";
import { crunchyrollSearchUrl } from "../shared/affiliate";
import type { Anime } from "../shared/types";

/**
 * Official catalogue search shown on every anime page. AniWorth does not host
 * video or use commission-bearing links.
 */
export function WatchOptions({ anime, title }: { anime: Anime; title: string }) {
  const language = useLocale();
  const crunchyrollHref = crunchyrollSearchUrl(title);

  return (
    <section
      id="watch"
      className="detail-section watch-options"
      aria-labelledby="watch-title"
    >
      <div className="section-heading">
        <div>
          <div className="eyebrow">{tr("OÙ REGARDER")}</div>
          <h2 id="watch-title">{tr("Où regarder")}</h2>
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
      </div>
    </section>
  );
}
