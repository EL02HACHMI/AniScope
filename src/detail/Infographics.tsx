import { useState } from "react";
import catMark from "../assets/aniworth-cat-mark.png";

/** Native SVG keeps the score crisp at every screen size, with a text equivalent. */
export function ScoreRing({
  score,
  scale = 100,
  label,
}: {
  score: number | null;
  scale?: number;
  label: string;
}) {
  return (
    <div
      className={`score-ring${score === null ? " is-missing" : ""}`}
      role="img"
      aria-label={
        score === null
          ? `${label}: no data`
          : `${label} ${score} out of ${scale}`
      }
    >
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="score-ring-track" cx="60" cy="60" r="52" />
        {score !== null && (
          <circle
            className="score-ring-value"
            cx="60"
            cy="60"
            r="52"
            pathLength="100"
            strokeDasharray={`${Math.min(100, Math.max(0, (score / scale) * 100))} 100`}
            transform="rotate(-90 60 60)"
          />
        )}
      </svg>
      <div>
        <strong>{score === null ? "N/A" : score.toFixed(1)}</strong>
        <small>/{scale}</small>
      </div>
    </div>
  );
}

export function ScoreBar({
  value,
  scale = 100,
  label,
}: {
  value: number | null;
  scale?: number;
  label: string;
}) {
  return (
    <div
      className={`infographic-bar${value === null ? " is-missing" : ""}`}
      role="img"
      aria-label={
        value === null
          ? `${label}: not scored`
          : `${label}: ${value} out of ${scale}`
      }
    >
      {value !== null && (
        <span
          style={{
            width: `${Math.min(100, Math.max(0, (value / scale) * 100))}%`,
          }}
        />
      )}
    </div>
  );
}

/** Only render artwork URLs supplied by the catalogue. Failed images get a composed fallback. */
export function DetailArtwork({
  src,
  title,
  eager = false,
}: {
  src: string | null | undefined;
  title: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return src && failed !== src ? (
    <img
      src={src}
      alt={`Artwork for ${title}`}
      width="480"
      height="640"
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      onError={() => setFailed(src)}
    />
  ) : (
    <div
      className="detail-artwork-fallback"
      role="img"
      aria-label={`Artwork unavailable for ${title}`}
    >
      <span aria-hidden="true">{title.slice(0, 1)}</span>
      <small>Artwork unavailable</small>
    </div>
  );
}

/** AniWorth-branded illustration for "no data / not verified" states. */
export function MissingData({
  label,
  hint,
  large = false,
}: {
  label: string;
  hint?: string;
  large?: boolean;
}) {
  return (
    <span className={`missing-data${large ? " missing-data-large" : ""}`}>
      <span
        className="missing-data-mark"
        role="img"
        aria-label={hint || `${label}: awaiting data`}
      >
        <img src={catMark} alt="" width="28" height="28" />
        <span className="missing-data-q" aria-hidden="true">
          ?
        </span>
      </span>
      <em>{label}</em>
    </span>
  );
}

export function FilmEquivalent({ films }: { films: number }) {
  const displayed = Math.min(8, Math.ceil(films));
  return (
    <figure className="film-equivalent">
      <div className="film-units" aria-hidden="true">
        {Array.from({ length: displayed }, (_, index) => (
          <svg key={index} viewBox="0 0 32 40">
            <rect
              className="film-unit-track"
              x="1"
              y="1"
              width="30"
              height="38"
              rx="4"
            />
            <rect
              className="film-unit-fill"
              x="2"
              y="2"
              width={28 * Math.min(1, films - index)}
              height="36"
              rx="2"
            />
            <path
              d="M7 1v38M25 1v38"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="3 4"
            />
          </svg>
        ))}
        {films > 8 && <span>+{Number((films - 8).toFixed(1))}</span>}
      </div>
      <figcaption>
        ≈ <strong>{films} films</strong> <span>· 2h each</span>
      </figcaption>
    </figure>
  );
}
