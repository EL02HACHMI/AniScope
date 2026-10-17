import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { tr } from "../i18n";
import { number, source } from "./format";
import type {
  WatchGuideArgument,
  WatchGuideResult,
} from "../shared/watch-guide";
import type { AnimeVerdict } from "../shared/verdict";

export function WatchGuide({
  id,
  language,
  verdict,
}: {
  id: string;
  language: string;
  verdict: AnimeVerdict;
}) {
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
  function argument(point: WatchGuideArgument) {
    const links = point.reviewIds
      .map((id) => result?.sources.find((r) => r.id === id))
      .filter((r) => r?.url);
    return (
      <li key={point.text}>
        <p>{tr(point.text)}</p>
        {links.length > 0 && (
          <details className="watch-guide-evidence">
            <summary>
              {tr("Source reviews")} · {point.reviewIds.length}
            </summary>
            <div>
              {links.map((r, index) => (
                <a key={r!.id} href={r!.url!} target="_blank" rel="noreferrer">
                  {source(r!.provider)} · {index + 1}
                </a>
              ))}
            </div>
            <small>
              {tr(
                "Original reviews may contain spoilers. Links open the source website.",
              )}
            </small>
          </details>
        )}
      </li>
    );
  }
  return (
    <section
      className={`verdict-card verdict-${current.kind}`}
      aria-labelledby="verdict-title"
      aria-busy={guide.isPending}
    >
      <div className="verdict-card-heading">
        <div>
          <div className="eyebrow">
            {tr("THE ANIWORTH VERDICT")} · {tr("Spoiler-free")}
          </div>
          <h2 id="verdict-title">{tr(current.title)}</h2>
        </div>
      </div>
      {guide.isPending ? (
        <p role="status">{tr("Reading the audience's arguments…")}</p>
      ) : result?.summary ? (
        <p className="watch-guide-summary">{tr(result.summary.text)}</p>
      ) : (
        <p>
          {guide.isError
            ? tr(
                "The audience explanation is temporarily unavailable. Ratings alone cannot explain whether you will enjoy this anime.",
              )
            : tr(
                "The available excerpts do not provide enough specific, spoiler-free reasons to explain a recommendation yet.",
              )}
        </p>
      )}
      {result && (
        <>
          {(result.watch.length > 0 || result.cautions.length > 0) && (
            <div className="watch-guide-reasons">
              {result.watch.length > 0 && (
                <div>
                  <h3>{tr("Why give it a try")}</h3>
                  <ul>{result.watch.map(argument)}</ul>
                </div>
              )}
              {result.cautions.length > 0 && (
                <div>
                  <h3>{tr("What could put you off")}</h3>
                  <ul>{result.cautions.map(argument)}</ul>
                </div>
              )}
            </div>
          )}
          {result.fit && (
            <p className="watch-guide-fit">
              <strong>{tr("A good fit if…")}</strong> {tr(result.fit.text)}
            </p>
          )}
          <p className="watch-guide-scope">
            {tr(
              "Based on {0} distinct reviews from the first available page, not the entire audience.",
              [number(result.sampleSize, 0)],
            )}{" "}
            {result.excludedSpoilers > 0 &&
              tr("{0} reviews containing spoiler warnings were excluded.", [
                number(result.excludedSpoilers, 0),
              ])}
          </p>
          <details className="watch-guide-method">
            <summary>{tr("How this explanation was produced")}</summary>
            <p>
              {result.mode === "generated"
                ? tr(
                    "AI synthesis of the cited review texts. Opinions are attributed to this sample.",
                  )
                : result.mode === "insufficient"
                  ? tr(
                      "Too few usable reviews for a dependable recommendation. Only supported themes are shown.",
                    )
                  : tr(
                      "Automatic theme analysis of the review texts, without generative AI. Only supported viewing qualities are shown.",
                    )}
            </p>
            {result.aiUnavailable && (
              <p>
                {tr(
                  "AI writing is temporarily unavailable; the explanation above uses the review themes instead.",
                )}
              </p>
            )}
            <small>
              {result.model} ·{" "}
              {new Date(result.analyzedAt).toLocaleString("en-GB")}
            </small>
          </details>
        </>
      )}
      {current.warning && (
        <p className="verdict-warning">{tr(current.warning)}</p>
      )}
      <div className="verdict-facts">
        {current.score !== null && <span>{number(current.score)}/10</span>}
        {current.votes !== null && (
          <span>
            {number(current.votes, 0)} {tr("votes")}
          </span>
        )}
        {current.confidence !== null && (
          <span>
            {number(current.confidence * 100, 0)}%{" "}
            {tr("positive recommendations in this sample")}
          </span>
        )}
      </div>
    </section>
  );
}
