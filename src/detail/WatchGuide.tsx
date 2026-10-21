import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { api } from "../api";
import { tr } from "../i18n";
import { number } from "./format";
import type {
  WatchGuideArgument,
  WatchGuideResult,
} from "../shared/watch-guide";
import type { AnimeVerdict, VerdictKind } from "../shared/verdict";

const scale: { kind: VerdictKind; label: string }[] = [
  { kind: "SKIP", label: "Skip" },
  { kind: "MIXED", label: "Mixed" },
  { kind: "WORTH_WATCHING", label: "Worth it" },
  { kind: "MUST_WATCH", label: "Must-watch" },
];

export function WatchGuide({
  id,
  language,
  verdict,
}: {
  id: string;
  language: string;
  verdict: AnimeVerdict;
}) {
  const [expanded, setExpanded] = useState(false);
  const guide = useQuery({
    queryKey: ["watch-guide", id, language],
    queryFn: async ({ signal }) => {
      const value = await api<WatchGuideResult>(`/anime/${id}/watch-guide`, {
        method: "POST",
        body: JSON.stringify({ language, hideSpoilers: true }),
        signal,
      });
      if (
        !value.verdict ||
        !Array.isArray(value.watch) ||
        !Array.isArray(value.cautions) ||
        !Array.isArray(value.sources)
      )
        throw new Error("Invalid audience explanation");
      return value;
    },
    staleTime: 30 * 60000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const result = guide.data;
  const current = result?.verdict || verdict;
  // "MIXED" doubles as the fallback when no review has been classified yet.
  // Cached rows created before the flag existed fall back to the title.
  const insufficient =
    (current as AnimeVerdict & { insufficient?: boolean }).insufficient ??
    current.title === "Insufficient reviews";
  function argument(point: WatchGuideArgument) {
    return (
      <li key={point.text}>
        <p>{tr(point.text)}</p>
      </li>
    );
  }
  return (
    <section
      id="verdict"
      className={`verdict-card verdict-${current.kind}${expanded ? " verdict-expanded" : ""}${insufficient ? " verdict-unknown" : ""}`}
      aria-labelledby="verdict-title"
      aria-busy={guide.isPending}
    >
      <div className="verdict-card-heading">
        <div>
          <div className="eyebrow">
            {tr("Verdict AniWorth")} · {tr("Sans spoiler")}
            {result?.aiUnavailable && (
              <span
                className="verdict-provisional"
                title={tr(
                  "AI writing is temporarily unavailable. This is a provisional verdict from extracted review themes.",
                )}
              >
                {tr("Provisional")}
              </span>
            )}
          </div>
          <h2 id="verdict-title">{tr(current.title)}</h2>
        </div>
        <button
          type="button"
          className="verdict-toggle"
          aria-expanded={expanded}
          aria-controls="verdict-details"
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? tr("Masquer les détails") : tr("Voir les détails")}
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={
              expanded ? "verdict-toggle-icon open" : "verdict-toggle-icon"
            }
          />
        </button>
      </div>
      <ol
        className="verdict-scale"
        aria-label={tr("Verdict scale")}
      >
        {scale.map((step) => (
          <li
            key={step.kind}
            className={
              !insufficient && current.kind === step.kind ? "is-active" : undefined
            }
            aria-current={
              !insufficient && current.kind === step.kind ? "step" : undefined
            }
          >
            <span className="verdict-scale-dot" aria-hidden="true" />
            <span>{tr(step.label)}</span>
          </li>
        ))}
      </ol>
      {guide.isPending ? (
        <p className="watch-guide-summary is-loading" role="status">
          {tr("Reading the audience reviews…")}
        </p>
      ) : result?.summary ? (
        <p className="watch-guide-summary">{tr(result.summary.text)}</p>
      ) : (
        <p className="watch-guide-summary">
          {guide.isError
            ? tr("The audience explanation is temporarily unavailable.")
            : tr(
                "The available excerpts do not give precise enough reasons yet.",
              )}
        </p>
      )}
      {result?.aiUnavailable && (
        <p className="verdict-warning watch-guide-ai-note">
          {tr(
            "AI writing is temporarily unavailable. This is a provisional verdict from extracted review themes.",
          )}
        </p>
      )}
      {current.confidence !== null && (
        <div className="verdict-metrics">
          <div className="verdict-metric verdict-metric-meter">
            <strong>{number(current.confidence * 100, 0)}%</strong>
            <small>{tr("rate it 7+")}</small>
            <span className="verdict-meter" aria-hidden="true">
              <i
                style={{
                  width: `${Math.max(0, Math.min(100, current.confidence * 100))}%`,
                }}
              />
            </span>
          </div>
        </div>
      )}
      {expanded && (
        <div id="verdict-details">
          {result && (
            <>
              {(result.watch.length > 0 || result.cautions.length > 0) && (
                <div className="watch-guide-reasons">
                  {result.watch.length > 0 && (
                    <div>
                      <h3>{tr("Points forts")}</h3>
                      <ul>{result.watch.map(argument)}</ul>
                    </div>
                  )}
                  {result.cautions.length > 0 && (
                    <div>
                      <h3>{tr("Points faibles")}</h3>
                      <ul>{result.cautions.map(argument)}</ul>
                    </div>
                  )}
                </div>
              )}
              {result.fit && current.kind !== "SKIP" && (
                <p className="watch-guide-fit">
                  <strong>{tr("À regarder si…")}</strong> {tr(result.fit.text)}
                </p>
              )}
              <p
                className="watch-guide-method"
                title={`${result.model} · ${new Date(result.analyzedAt).toLocaleString("en-GB")}`}
              >
                {tr("Based on a sample of {0} reviews.", [
                  number(result.sampleSize, 0),
                ])}{" "}
                {result.mode === "generated"
                  ? tr("AI synthesis of the cited reviews.")
                  : result.mode === "insufficient"
                    ? tr("Too few reviews for a reliable recommendation.")
                    : tr("Automatic theme analysis, no generative AI.")}
              </p>
            </>
          )}
          {current.warning && (
            <p className="verdict-warning">{tr(current.warning)}</p>
          )}
        </div>
      )}
    </section>
  );
}
