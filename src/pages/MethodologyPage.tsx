import { useEffect } from "react";
import { Link } from "react-router-dom";

/**
 * Public audit page. Every number here mirrors the code in
 * src/shared/evaluation.ts and src/shared/worth-score.ts so a reviewer can
 * verify any score. If a rule changes, update this page too.
 */

const weights = [
  { label: "Adjusted quality", value: 40, note: "Public rating (Bayesian-adjusted when a catalogue mean is configured), blended 65/35 with the review-grounded criteria score." },
  { label: "Rating confidence", value: 20, note: "Wilson 95% lower bound computed from the share of distribution votes rated at least 7/10." },
  { label: "Audience consistency", value: 15, note: "Inverse of the weighted standard deviation of the rating distribution, normalized to 100." },
  { label: "Episode retention", value: 15, note: "Combines the completion share (60%) and resistance to the steepest relative drop (40%)." },
  { label: "Personal fit", value: 10, note: "Browser-local only. Weighted average of your relevant shared-genre ratings, time-decayed by exp(-days/180)." },
];

const thresholds = [
  { label: "Watch", rule: "score ≥ 75. Thin coverage or a small rating sample makes the verdict provisional, not a veto." },
  { label: "Maybe", rule: "score from 55 to 74." },
  { label: "Skip", rule: "score < 55." },
  { label: "Not enough data", rule: "no composite can be formed because too few signals are available." },
];

const criteriaMinimum = "No criterion is scored unless at least three distinct, usable, spoiler-safe reviews discuss it. Missing evidence stays blank, never a zero.";

const changelog = [
  { date: "2026-11-02", note: "Watch now follows the composite score directly. Thin coverage or a small rating sample is labelled provisional instead of overriding the verdict." },
  { date: "2026-10-30", note: "Public methodology and audit page. Hero shows the score distribution and sample size. Quick-answer Q&A on detail pages." },
  { date: "2026-10-30", note: "AniList episode duration is now fetched instead of reported as unavailable for catalogue titles." },
  { date: "2026-10-30", note: "Time-investment panel reports partial data honestly; no fabricated default episode runtime." },
  { date: "2026-10-29", note: "Time-to-hook and ending signals require three matching reviews, otherwise they stay unverified." },
  { date: "2026-10-29", note: "Added polarization index from the real rating distribution (low/mid/high shares)." },
  { date: "2026-10-28", note: "Introduced the Worth It Score composite and the seven review-grounded criteria." },
];

export default function MethodologyPage() {
  useEffect(() => {
    document.title = "How AniWorth scores anime | AniWorth";
  }, []);

  return (
    <div className="container page prose">
      <div className="eyebrow">ANIWORTH / METHODOLOGY</div>
      <h1>How AniWorth scores anime</h1>
      <p className="lead">
        Every score on this site is derived from transparent rules. This page
        is the audit trail: the formulas, the thresholds, and the provenance
        of the data. Nothing here is a black box.
      </p>

      <section className="panel">
        <h2>One score, stated rules</h2>
        <p>
          The Worth It Score is a weighted composite from 0 to 100. It answers
          &ldquo;is this worth my time?&rdquo; using the signals below. When a
          signal&rsquo;s data is missing, it is left blank rather than guessed,
          and the visible coverage percentage reports how much of the model is
          actually active.
        </p>
        <table className="method-table">
          <thead>
            <tr><th>Signal</th><th>Weight</th><th>How it is computed</th></tr>
          </thead>
          <tbody>
            {weights.map((w) => (
              <tr key={w.label}>
                <td><strong>{w.label}</strong></td>
                <td>{w.value}%</td>
                <td>{w.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel">
        <h2>Verdict thresholds</h2>
        <ul>
          {thresholds.map((t) => (
            <li key={t.label}><strong>{t.label}:</strong> {t.rule}</li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Review-grounded criteria</h2>
        <p>{criteriaMinimum}</p>
        <p>
          Seven criteria are scored from review language: Characters, Story,
          Emotional impact, Visual direction, Originality / world building,
          Pacing / immersion, and Music / voice acting. Each criterion&rsquo;s
          evidence list quotes the actual matching review sentences, with a
          link to the source.
        </p>
      </section>

      <section className="panel">
        <h2>Confidence and audience spread</h2>
        <p>
          <strong>Bayesian adjustment.</strong> When a documented catalogue-wide
          mean is configured, the public rating is shrunk toward that mean using
          the trust threshold. Without that mean, the source rating is shown as
          a provisional input rather than inventing a prior.
        </p>
        <p>
          <strong>Wilson confidence.</strong> Confidence uses the 95% lower
          bound of the binomial share of distribution votes rated at least
          7/10, so small samples cannot claim a high value.
        </p>
        <p>
          <strong>Polarization.</strong> The index normalizes the weighted
          standard deviation of the rating distribution. The label
          &ldquo;Highly divided&rdquo; additionally requires at least 18% of
          votes in both the high and low tails.
        </p>
      </section>

      <section className="panel">
        <h2>Data sources and lineage</h2>
        <p>
          Catalogue metadata and scores come from configured providers
          (MyAnimeList, AniList, Kitsu, Jikan). Each number carries its source
          and collection time. Reviews are matched to their public authors and
          original URLs when the provider exposes them. No viewing is presumed.
        </p>
        <p>
          Time investment uses the catalogue&rsquo;s episode count and duration.
          The three-episode checkpoint is a time reference, not a prediction
          about when the story hooks you.
        </p>
      </section>

      <section className="panel">
        <h2>Changelog</h2>
        <ul className="changelog">
          {changelog.map((entry, index) => (
            <li key={`${entry.date}:${index}`}><time>{entry.date}</time>: {entry.note}</li>
          ))}
        </ul>
      </section>

      <p>
        <Link to="/sources">Provider status and sources</Link> ·{" "}
        <Link to="/about">About AniWorth</Link>
      </p>
    </div>
  );
}
