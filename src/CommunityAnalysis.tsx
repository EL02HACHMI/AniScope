import { Link } from "react-router-dom";
import type {
  CommunityAnalysis as CommunityReport,
  CommunityClaim,
} from "./shared/community-analysis";
import "./community-analysis.css";

type Props = {
  report?: CommunityReport | null;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
};

/** Display exact quotations and source links supporting one claim. */
function Evidence({
  claim,
  report,
}: {
  claim: CommunityClaim;
  report: CommunityReport;
}) {
  return (
    <details className="community-evidence">
      <summary>View source evidence</summary>
      <div className="community-evidence-list">
        {claim.citations.map((citation, index) => {
          const review = report.evidence.find(
            (row) => row.id === citation.reviewId,
          );
          if (!review) return null;
          return (
            <figure key={`${citation.reviewId}:${index}`}>
              <blockquote>{citation.quote}</blockquote>
              <figcaption>
                {review.author || "Anonymous reviewer"} · {review.provider}
                {review.url && (
                  <a
                    href={review.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Read the original
                  </a>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </details>
  );
}

/** Keep editorial wording together with its inspectable evidence. */
function Claim({
  claim,
  report,
}: {
  claim: CommunityClaim;
  report: CommunityReport;
}) {
  return (
    <>
      <p>{claim.text}</p>
      <Evidence claim={claim} report={report} />
    </>
  );
}

/** Render supported points or an explicit state for an unsupported category. */
function ClaimList({
  claims,
  report,
}: {
  claims: CommunityClaim[];
  report: CommunityReport;
}) {
  if (!claims.length)
    return (
      <p className="community-muted">
        These reviews do not provide enough evidence for a specific point here.
      </p>
    );
  return (
    <ul className="community-claims">
      {claims.map((claim, index) => (
        <li key={index}>
          <Claim claim={claim} report={report} />
        </li>
      ))}
    </ul>
  );
}

/** Present a prepared report without initiating paid content generation. */
export function CommunityAnalysis({ report, loading, error, onRetry }: Props) {
  return (
    <section
      id="community-consensus"
      className="community-analysis detail-section"
      lang="en"
      dir="ltr"
      aria-labelledby="community-consensus-title"
    >
      <div className="community-heading">
        <span className="community-eyebrow">The AniWorth perspective</span>
        <h2 id="community-consensus-title">The community consensus</h2>
      </div>
      {loading && !report ? (
        <div
          className="community-loading"
          role="status"
          aria-label="Loading community analysis"
        >
          <span className="community-muted">Loading community analysis</span>
          <div className="community-skeleton skeleton" aria-hidden="true" />
          <div className="community-skeleton skeleton" aria-hidden="true" />
          <div
            className="community-skeleton community-skeleton-short skeleton"
            aria-hidden="true"
          />
        </div>
      ) : error && !report ? (
        <div className="community-state" role="alert">
          <p>We could not load the community analysis. Please try again.</p>
          {onRetry && (
            <button className="community-retry" type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      ) : !report ? (
        <div className="community-state">
          <p>An editorial reading of these reviews is not available yet.</p>
          <p className="community-muted">
            You can still explore the audience ratings and read the original
            reviews to decide whether this anime fits your taste.
          </p>
          <a href="#opinions">Read audience reviews</a>
        </div>
      ) : (
        <div className="community-content">
          <p className="community-scope">
            Based on {report.scope.analyzed} selected reviews from{" "}
            {report.scope.sources.join(", ")}. This sample does not represent
            the entire community.
          </p>
          {report.score && (
            <p className="community-score">
              <strong>
                Audience score: {report.score.value}/{report.score.scale}
              </strong>{" "}
              · {report.score.provider}
              {report.score.votes !== null
                ? ` · ${report.score.votes.toLocaleString("en")} ratings`
                : ""}
            </p>
          )}
          <div className="community-consensus">
            <Claim claim={report.consensus} report={report} />
          </div>
          <div className="community-columns">
            <section
              className="community-block"
              aria-labelledby="community-loved-title"
            >
              <h3 id="community-loved-title">What the community loved</h3>
              <ClaimList claims={report.loved} report={report} />
            </section>
            <section
              className="community-block"
              aria-labelledby="community-shortcomings-title"
            >
              <h3 id="community-shortcomings-title">Where it falls short</h3>
              <ClaimList claims={report.shortcomings} report={report} />
            </section>
          </div>
          <div className="community-columns">
            <section
              className="community-block"
              aria-labelledby="community-for-whom-title"
            >
              <h3 id="community-for-whom-title">Who is this for?</h3>
              {report.forWhom ? (
                <Claim claim={report.forWhom} report={report} />
              ) : (
                <p className="community-muted">
                  These reviews do not establish a clear audience profile.
                </p>
              )}
            </section>
            <section
              className="community-block"
              aria-labelledby="community-skip-title"
            >
              <h3 id="community-skip-title">Skip this if…</h3>
              {report.skipIf ? (
                <Claim claim={report.skipIf} report={report} />
              ) : (
                <p className="community-muted">
                  These reviews do not establish a specific reason to skip it.
                </p>
              )}
            </section>
          </div>
          {report.comparison && (
            <section
              className="community-comparison"
              aria-labelledby="community-comparison-title"
            >
              <h3 id="community-comparison-title">
                If you liked{" "}
                <Link to={report.comparison.path}>
                  {report.comparison.title}
                </Link>
                …
              </h3>
              <Claim claim={report.comparison.argument} report={report} />
              <p className="community-muted">
                Shared catalogue genres:{" "}
                {report.comparison.sharedGenres.join(", ")}. A possible fit,
                based on the traits discussed in these reviews.
              </p>
            </section>
          )}
          <p className="community-date">
            Editorial analysis generated from sourced reviews ·{" "}
            {new Date(report.generatedAt).toLocaleDateString("en", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </p>
        </div>
      )}
    </section>
  );
}
