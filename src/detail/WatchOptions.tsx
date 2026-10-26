import { ArrowUpRight, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { tr, useLocale } from "../i18n";
import { trackOutboundEvent } from "../analytics";
import { watchPlatforms } from "../shared/watch-availability";
import type { Anime } from "../shared/types";

/**
 * Official streaming catalogue searches shown on every anime page. AniWorth
 * does not host video and uses no commission-bearing links here: each card
 * opens the platform's own search for the title, so availability is always
 * verified at the source rather than asserted (possibly stale) by AniWorth.
 */
export function WatchOptions({ anime, title }: { anime: Anime; title: string }) {
  const language = useLocale();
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
        {watchPlatforms.map((platform) => (
          <a
            key={platform.id}
            className="watch-option"
            href={platform.searchUrl(title)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ "--watch-tint": platform.brandColor } as CSSProperties}
            onClick={() =>
              trackOutboundEvent(platform.id, {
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
              <strong>{tr("Chercher sur {0}", [platform.name])}</strong>
              <small>
                {tr(
                  "Catalogue officiel. Disponibilité variable selon le pays.",
                )}
              </small>
            </span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ))}
      </div>
      <p className="watch-note">
        {tr(
          "Les liens ouvrent la recherche officielle de chaque plateforme. AniWorth n’héberge aucune vidéo et n’utilise aucun lien affilié.",
        )}
      </p>
    </section>
  );
}
