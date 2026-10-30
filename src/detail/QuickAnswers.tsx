import { useEffect } from "react";
import type { CSSProperties } from "react";
import {
  CheckCircle2,
  Clock3,
  Flag,
  Hourglass,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { DecisionSignals } from "../shared/decision-signals";
import type { AnimeEvaluation } from "../shared/evaluation";
import {
  calculateTimeInvestment,
  formatLabel,
  formatMinutes,
} from "../shared/time-investment";
import type { Anime } from "../shared/types";
import type { WorthScore } from "../shared/worth-score";

interface QuickPair {
  q: string;
  a: string;
  icon: typeof CheckCircle2;
  accent: string;
}

/** Answers the questions people actually search, each grounded in real data. */
export function QuickAnswers({
  anime,
  evaluation,
  decision,
  worth,
}: {
  anime: Anime;
  evaluation: AnimeEvaluation;
  decision?: DecisionSignals;
  worth?: WorthScore;
}) {
  const investment = calculateTimeInvestment(anime);
  const verdict = worth?.verdict || evaluation.verdict;
  const title = anime.title;

  const pairs: QuickPair[] = [
    {
      q: `Is ${title} worth watching?`,
      a:
        verdict.kind === "NOT_ENOUGH_EVIDENCE"
          ? "AniWorth does not have enough supported signals to say yet. Unsupported scores are left blank."
          : `${verdict.label} — ${verdict.explanation}`,
      icon: CheckCircle2,
      accent: "#f96228",
    },
    {
      q: "Is the ending satisfying?",
      a:
        decision && decision.ending.kind !== "UNVERIFIED"
          ? `${decision.ending.label}. ${decision.ending.evidenceCount} usable, spoiler-safe reviews support this.`
          : anime.status === "FINISHED"
            ? "Catalogue shows the run is complete, but a satisfying ending is not yet verified by enough reviews."
            : "Ending status is not verified by enough sourced reviews.",
      icon: Flag,
      accent: "#2dd4bf",
    },
    {
      q: "Does it take time to get good?",
      a:
        decision && decision.hook.kind !== "UNVERIFIED"
          ? `${decision.hook.label}. ${decision.hook.evidenceCount} usable reviews support this.`
          : "Not verified — there is not yet enough review evidence to call it an instant hook or a slow burn.",
      icon: Hourglass,
      accent: "#a78bfa",
    },
    {
      q: "How long is it really?",
      a:
        investment.totalMinutes !== null
          ? `About ${formatMinutes(investment.totalMinutes)} (${investment.featureFilms} two-hour films). A three-episode trial is ${investment.checkpointMinutes !== null ? formatMinutes(investment.checkpointMinutes) : "short"}.${investment.minutesEstimate ? ` Estimated from typical ${formatLabel(investment.format)} length.` : ""}`
          : investment.episodesAvailable
            ? `${investment.episodes} episodes; per-episode runtime is not provided by the source.`
            : "Runtime is not supplied by the source.",
      icon: Clock3,
      accent: "#38bdf8",
    },
    {
      q: "Is the audience divided on it?",
      a:
        worth?.polarization
          ? `${worth.polarization.label} (polarization index ${worth.polarization.index}/100). ${worth.polarization.explanation}`
          : "A rating distribution is needed to measure how divided the audience is.",
      icon: Users,
      accent: "#fb7185",
    },
    {
      q: "Can I trust these numbers?",
      a:
        worth
          ? `The score uses ${worth.coverage}% of the model. ${worth.rating.votes ? `The public rating sample is ${worth.rating.votes.toLocaleString("en-US")} votes.` : "No public vote count is available."} ${worth.rating.bayesian !== null ? "A documented catalogue mean is active." : "Bayesian adjustment is pending until a documented catalogue mean is configured."}`
          : "Review and rating provenance is always shown on this page.",
      icon: ShieldCheck,
      accent: "#a3e635",
    },
  ];

  useEffect(() => {
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: pairs.map((p) => ({
        "@type": "Question",
        name: p.q,
        acceptedAnswer: { "@type": "Answer", text: p.a },
      })),
    };
    const node = document.createElement("script");
    node.type = "application/ld+json";
    node.textContent = JSON.stringify(jsonLd);
    node.setAttribute("data-quick-faq", "");
    const prev = document.querySelector("script[data-quick-faq]");
    prev?.remove();
    document.head.append(node);
    return () => node.remove();
    // Pairs depend on evaluation/decision/worth which are stable per title load.
  }, [anime.id, evaluation, decision, worth]);

  return (
    <section
      id="quick-answers"
      className="detail-section quick-answers-section"
      aria-labelledby="quick-answers-title"
    >
      <div className="detail-section-heading">
        <div>
          <span className="detail-eyebrow">Straight answers</span>
          <h2 id="quick-answers-title">Quick answers</h2>
        </div>
        <span className="detail-data-chip">Grounded in real data</span>
      </div>
      <div className="quick-answers-grid">
        {pairs.map((p) => (
          <div
            className="quick-answer-card"
            key={p.q}
            style={{ "--qa-accent": p.accent } as CSSProperties}
          >
            <span className="quick-answer-icon" aria-hidden="true">
              <p.icon size={18} />
            </span>
            <h3>{p.q}</h3>
            <p>{p.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
