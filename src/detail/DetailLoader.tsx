import catMark from "../assets/aniworth-cat-mark.png";

const phases = {
  catalogue: {
    title: "Loading your anime",
    detail: "Getting the catalogue ready",
  },
  evaluation: {
    title: "Calculating your score",
    detail: "Ratings, reviews and seven criteria",
  },
};

/** Indeterminate branding only: the request, not an animation timer, controls completion. */
export function DetailLoader({
  phase,
  layout = "screen",
  announce = true,
  titleId,
}: {
  phase: keyof typeof phases;
  layout?: "screen" | "inline" | "panel";
  announce?: boolean;
  titleId?: string;
}) {
  const copy = phases[phase];
  return (
    <div
      className={`detail-brand-loader detail-brand-loader-${layout}`}
      role={announce ? "status" : undefined}
      aria-label={announce ? copy.title : undefined}
      aria-atomic={announce ? true : undefined}
    >
      <div className="detail-loader-mark">
        <span className="detail-loader-halo" aria-hidden="true" />
        <img
          src={catMark}
          alt="AniWorth"
          width="128"
          height="128"
          decoding="async"
          fetchPriority="high"
        />
      </div>
      <div className="detail-loader-copy">
        <span className="detail-loader-wordmark">
          Ani<span>Worth</span>
        </span>
        <strong id={titleId}>{copy.title}</strong>
        <p>{copy.detail}</p>
        <div className="detail-loader-signal" aria-hidden="true">
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index} style={{ animationDelay: `${index * -180}ms` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
