import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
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

const CYCLE_QUESTION_MS = 1500;
const CYCLE_ANSWER_MS = 3800;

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
  const pacing = evaluation.criteria.find(
    (criterion) => criterion.key === "pacingImmersion",
  );
  const verdict = worth?.verdict || evaluation.verdict;
  const title = anime.title;

  const reduceMotion = useMemo(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    [],
  );

  const pairs: QuickPair[] = [
    {
      q: `Is ${title} worth watching?`,
      a:
        verdict.kind === "NOT_ENOUGH_EVIDENCE"
          ? "AniWorth does not have enough supported signals to say yet. Unsupported scores are left blank."
          : `${verdict.label}: ${verdict.explanation}`,
      icon: CheckCircle2,
      accent: "#f96228",
    },
    {
      q: `Does ${title} have a satisfying ending?`,
      a:
        decision && decision.ending.kind !== "UNVERIFIED"
          ? `${decision.ending.label}. ${decision.ending.evidenceCount} usable, spoiler-safe reviews support this.`
          : anime.status === "FINISHED"
            ? "Catalogue shows the run is complete, but a satisfying ending is not yet verified by enough reviews."
            : anime.status === "RELEASING"
              ? "The series is still airing, so no ending exists to assess yet."
              : "The catalogue does not list an aired ending yet.",
      icon: Flag,
      accent: "#2dd4bf",
    },
    {
      q: `When does ${title} get good?`,
      a:
        decision && decision.hook.kind !== "UNVERIFIED"
          ? `${decision.hook.label}. ${decision.hook.evidenceCount} usable reviews support this.`
          : pacing && pacing.score !== null
            ? `No opening signal is repeated in enough reviews yet. Pacing averages ${pacing.score.toFixed(1)}/10 across ${pacing.evidenceCount} relevant reviews, which is the closest supported reading.`
            : pacing && pacing.evidenceCount > 0
              ? `Only ${pacing.evidenceCount} review${pacing.evidenceCount === 1 ? " discusses" : "s discuss"} pacing so far, which is not enough to place the hook.`
              : "No usable reviews discuss the opening yet. AniWorth leaves this blank rather than guessing.",
      icon: Hourglass,
      accent: "#a78bfa",
    },
    {
      q: `How long does it really take to watch ${title}?`,
      a:
        investment.totalMinutes !== null
          ? `About ${formatMinutes(investment.totalMinutes)} (${investment.featureFilms} two-hour films). A three-episode trial is ${investment.checkpointMinutes !== null ? formatMinutes(investment.checkpointMinutes) : "short"}.${investment.minutesEstimate ? ` Estimated from typical ${formatLabel(investment.format)} length.` : ""}`
          : investment.episodesAvailable
            ? `${investment.episodes} episodes; per-episode runtime is not provided by the source.`
            : investment.episodeMinutes !== null
              ? `About ${investment.episodeMinutes} minutes per episode; the total episode count is not supplied by the source.`
              : "Runtime is not supplied by the source.",
      icon: Clock3,
      accent: "#38bdf8",
    },
    {
      q: `Is the audience divided on ${title}?`,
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

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"question" | "answer">("question");

  // Auto-rotate infinitely unless the visitor prefers reduced motion.
  useEffect(() => {
    if (reduceMotion) return;
    const showAnswer = setTimeout(() => setPhase("answer"), CYCLE_QUESTION_MS);
    const advance = setTimeout(() => {
      setPhase("question");
      setIndex((current) => (current + 1) % pairs.length);
    }, CYCLE_ANSWER_MS);
    return () => {
      clearTimeout(showAnswer);
      clearTimeout(advance);
    };
  }, [index, reduceMotion, pairs.length]);

  const goTo = (next: number) => {
    setPhase("question");
    setIndex(((next % pairs.length) + pairs.length) % pairs.length);
  };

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
  }, [anime.id, evaluation, decision, worth, pairs]);

  return (
    <section
      id="quick-answers"
      className={`detail-section quick-answers-section${reduceMotion ? " is-reduced" : ""}`}
      aria-labelledby="quick-answers-title"
    >
      <div className="detail-section-heading">
        <div>
          <span className="detail-eyebrow">Straight answers</span>
          <h2 id="quick-answers-title">Quick answers</h2>
        </div>
        <span className="detail-data-chip">Grounded in real data</span>
      </div>

      <div className="qa-stage">
        <button
          type="button"
          className="qa-nav"
          aria-label="Previous question"
          onClick={() => goTo(index - 1)}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>

        <div className="qa-carousel">
          {pairs.map((p, i) => {
            const isActive = i === index;
            const flipped = isActive && phase === "answer";
            return (
              <div
                key={p.q}
                className={`qa-flip${isActive ? " is-active" : ""}${flipped ? " is-flipped" : ""}`}
                onClick={() => {
                  setPhase(flipped ? "question" : "answer");
                  goTo(i);
                }}
              >
                <div className="qa-flip-inner">
                  <div className="qa-face qa-front">
                    <span className="quick-answer-icon" aria-hidden="true">
                      <p.icon size={18} />
                    </span>
                    <h3>{p.q}</h3>
                    <small>Q {i + 1} / {pairs.length}</small>
                  </div>
                  <div className="qa-face qa-back">
                    <span className="quick-answer-icon" aria-hidden="true">
                      <p.icon size={18} />
                    </span>
                    <p>{p.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className="qa-nav"
          aria-label="Next question"
          onClick={() => goTo(index + 1)}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="qa-progress" role="tablist" aria-label="Quick answer selection">
        {pairs.map((p, i) => (
          <button
            key={p.q}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={p.q}
            className={i === index ? "is-current" : ""}
            onClick={() => goTo(i)}
          />
        ))}
      </div>
    </section>
  );
}
