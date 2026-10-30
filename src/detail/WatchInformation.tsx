import { ExternalLink } from "lucide-react";
import { trackOutboundEvent } from "../analytics";
import { watchPlatforms } from "../shared/watch-availability";
import type { Anime } from "../shared/types";

export function WatchInformation({ anime }: { anime: Anime }) {
  return (
    <section
      id="watch-section"
      className="detail-section watch-section"
      aria-labelledby="watch-title"
    >
      <div className="detail-section-heading watch-heading">
        <div>
          <span className="detail-eyebrow">Watch information</span>
          <h2 id="watch-title">Check official catalogues</h2>
        </div>
        <p>Search official platforms. Availability varies by country.</p>
      </div>
      <ul className="watch-links">
        {watchPlatforms.map((platform) => (
          <li key={platform.id}>
            <a
              href={platform.searchUrl(anime.title)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackOutboundEvent(platform.id, {
                  animeId: anime.id,
                  language: "en",
                  placement: "detail-watch",
                })
              }
            >
              <span
                className="watch-dot"
                style={{ backgroundColor: platform.brandColor }}
                aria-hidden="true"
              />
              {platform.name}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
