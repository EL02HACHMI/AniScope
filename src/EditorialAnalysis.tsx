import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { api, ApiError } from "./api";
import { useLocale, intlLocale } from "./i18n";
import { Notice } from "./components";
import { editorialCopy, type EditorialCopy } from "./editorial-copy";
import type { EditorialArgument, EditorialResult } from "./shared/editorial";
import { PremiumLock } from "./PremiumLock";

function Argument({
  argument,
  result,
  copy,
}: {
  argument: EditorialArgument | null;
  result: EditorialResult;
  copy: EditorialCopy;
}) {
  if (!argument) return <p className="editorial-missing">{copy("missing")}</p>;
  const evidence = argument.reviewIds
    .map((id) => result.evidence.find((review) => review.id === id))
    .filter((row) => !!row);
  return (
    <div className="editorial-argument">
      <p dir="auto">{argument.text}</p>
      <details className="editorial-evidence evidence">
        <summary>
          {copy("deepen")} <ArrowUpRight size={12} aria-hidden="true" />
        </summary>
        <p className="small muted">
          {evidence.length === 1
            ? copy("isolated")
            : `${evidence.length.toLocaleString(intlLocale())} ${copy("quoted")}`}
        </p>
        {evidence.map((review) => (
          <figure key={review.id}>
            <blockquote dir="auto">
              {review.excerpt}
              {review.truncated && <span aria-label="…">…</span>}
            </blockquote>
            <figcaption>
              {copy("original")} · {review.author || copy("unknownAuthor")} ·{" "}
              {review.provider}
              {review.url && (
                <>
                  {" "}
                  ·{" "}
                  <a href={review.url} target="_blank" rel="noreferrer">
                    {copy("sourceLink")}
                  </a>
                </>
              )}
            </figcaption>
            {review.context &&
              review.context.length > review.excerpt.length && (
                <details className="editorial-context">
                  <summary>{copy("context")}</summary>
                  <p dir="auto">{review.context}</p>
                </details>
              )}
          </figure>
        ))}
      </details>
    </div>
  );
}

export function EditorialAnalysis({
  id,
  enabled,
  local,
  audience,
}: {
  id: string;
  enabled: boolean;
  local: boolean;
  audience?: ReactNode;
}) {
  const premiumUnlocked = false;
  const language = useLocale();
  const copy = editorialCopy(language);
  const [preferences, setPreferences] = useState("");
  const [hideSpoilers, setHideSpoilers] = useState(true);
  const [result, setResult] = useState<EditorialResult | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  function clear() {
    generation.current++;
    setResult(null);
    setDetailsOpen(false);
    setError("");
    setPending(false);
  }
  async function analyze() {
    const current = ++generation.current;
    setPending(true);
    setResult(null);
    setDetailsOpen(false);
    setError("");
    try {
      const value = await api<EditorialResult>(`/anime/${id}/editorial`, {
        method: "POST",
        body: JSON.stringify({
          language,
          preferences: preferences.trim(),
          hideSpoilers,
        }),
      });
      if (generation.current === current) setResult(value);
    } catch (e) {
      if (generation.current === current) {
        const code = e instanceof ApiError ? e.code : "";
        setError(
          copy(
            code === "INSUFFICIENT_SAMPLE"
              ? "insufficient"
              : code === "AI_BUDGET" || code === "RATE_LIMIT"
                ? "budgetError"
                : code === "AI_AUTH"
                  ? "authError"
                  : code === "AI_QUOTA"
                    ? "quotaError"
                : code === "AI_INVALID_EVIDENCE" || code === "AI_INVALID_OUTPUT"
                  ? "invalidError"
                  : "serviceError",
          ),
        );
      }
    } finally {
      if (generation.current === current) setPending(false);
    }
  }
  const arg = (value: EditorialArgument | null) => (
    <Argument argument={value} result={result!} copy={copy} />
  );
  const sections =
    result?.mode === "generated"
      ? ([
          "verdict",
          "forWhom",
          "experience",
          "debate",
          "time",
          "sources",
        ] as const)
      : (["verdict", "time", "sources"] as const);
  return (
    <section
      className={"editorial" + (premiumUnlocked ? "" : " premium-locked")}
      id="editorial"
      aria-labelledby="editorial-title"
    >
      <div className="editorial-intro">
        <div className="eyebrow">{copy("eyebrow")}</div>
        <h2 id="editorial-title">{copy("title")}</h2>
        <p>{copy("lead")}</p>
      </div>
      {!premiumUnlocked && <PremiumLock />}
      <form
        className="editorial-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (premiumUnlocked && enabled && !pending) void analyze();
        }}
      >
        <label htmlFor="editorial-preferences">{copy("preferences")}</label>
        <textarea
          id="editorial-preferences"
          maxLength={800}
          rows={2}
          placeholder={copy("placeholder")}
          value={preferences}
          onChange={(event) => {
            clear();
            setPreferences(event.target.value);
          }}
        />
        <small className="muted">
          {local ? copy("privacyLocal") : copy("privacyCloud")}
        </small>
        <div className="editorial-form-actions">
          <label className="editorial-spoilers">
            <input
              type="checkbox"
              checked={hideSpoilers}
              onChange={(event) => {
                clear();
                setHideSpoilers(event.target.checked);
              }}
            />
            {copy("spoilers")}
          </label>
          <button
            type="submit"
            className="button"
            disabled={premiumUnlocked === false || pending || !enabled}
          >
            {pending ? copy("loading") : copy("analyze")}
          </button>
        </div>
        <small className="muted">{copy("spoilerHelp")}</small>
      </form>
      {!enabled && <Notice>{copy("disabled")}</Notice>}
      {error && <Notice error>{error}</Notice>}
      <div aria-busy={pending}>
        {pending && (
          <div className="editorial-loading" role="status">
            <span />
            {copy("loading")}
          </div>
        )}
        {result && (
          <div className="editorial-result">
            <section
              id="editorial-verdict"
              className="editorial-verdict editorial-section"
            >
              <div className="editorial-kicker">01 / {copy("verdict")}</div>
              <h3>{copy(result.verdict)}</h3>
              <button
                type="button"
                className="editorial-details-toggle"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((open) => !open)}
              >
                {detailsOpen ? copy("hideDetails") : copy("showDetails")}
              </button>
            </section>
            {detailsOpen && (
              <>
                <nav className="editorial-nav" aria-label={copy("title")}>
                  {sections?.map((section, index) => (
                    <a key={section} href={`#editorial-${section}`}>
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      {copy(section)}
                    </a>
                  ))}
                </nav>
                <div className="editorial-detail-content">
                  <div className="editorial-verdict-detail">
                    <div className="ai-summary">
                      {result.introduction ? (
                        arg(result.introduction)
                      ) : (
                        <p>
                          {copy(
                            result.mode === "extractive"
                              ? "extractive"
                              : "insufficient",
                          )}
                        </p>
                      )}
                    </div>
                    <div className="editorial-confidence">
                      <span
                        className={`confidence-dot ${result.sample.confidence}`}
                      />
                      {copy(result.sample.confidence)}
                    </div>
                    <p className="editorial-scope">{copy("scope")}</p>
                    {result.mode === "generated" && (
                      <div className="verdict-reasons">
                        <div>
                          <h4>{copy("watch")}</h4>
                          {arg(result.final.watch)}
                        </div>
                        <div>
                          <h4>{copy("skip")}</h4>
                          {arg(result.final.skip)}
                        </div>
                      </div>
                    )}
                    {result.hasPreferences && result.mode === "generated" && (
                      <div className="editorial-personalized">
                        <h4>{copy("personalized")}</h4>
                        {result.personalized ? (
                          arg(result.personalized)
                        ) : (
                          <p>{copy("noPersonalization")}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
            {detailsOpen && result.mode === "generated" && (
              <>
                <section
                  id="editorial-forWhom"
                  className="editorial-section editorial-profiles"
                >
                  <header>
                    <h3>{copy("forWhom")}</h3>
                  </header>
                  <div>
                    {(["love", "avoid", "surprise"] as const).map((profile) => (
                      <div
                        key={profile}
                        className={`editorial-profile ${profile}`}
                      >
                        <h4>{copy(profile)}</h4>
                        {result.profiles[profile].length ? (
                          result.profiles[profile].map((row, index) => (
                            <Argument
                              key={index}
                              argument={row}
                              result={result}
                              copy={copy}
                            />
                          ))
                        ) : (
                          <p className="editorial-missing">{copy("missing")}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
                <section
                  id="editorial-experience"
                  className="editorial-section editorial-experience"
                >
                  <div className="editorial-kicker">02</div>
                  <h3>{copy("experience")}</h3>
                  {result.experience.length ? (
                    result.experience.map((row, index) => (
                      <div className="editorial-experience-row" key={index}>
                        <h4>{copy(row.angle)}</h4>
                        {arg(row.argument)}
                      </div>
                    ))
                  ) : (
                    <p className="editorial-missing">{copy("missing")}</p>
                  )}
                </section>
              </>
            )}
            {detailsOpen &&
              result.mode !== "generated" &&
              (result.strengths.length > 0 || result.risks.length > 0) && (
                <div className="editorial-section editorial-balance">
                  {(["strengths", "risks"] as const).map((key) => (
                    <section key={key}>
                      <h3>{copy(key)}</h3>
                      {result[key].map((row, index) => (
                        <div key={index}>
                          {row.importance === "major" && (
                            <small className="editorial-importance">
                              {copy("important")}
                            </small>
                          )}
                          {arg(row)}
                        </div>
                      ))}
                    </section>
                  ))}
                </div>
              )}
            {detailsOpen && <section
              id="editorial-time"
              className="editorial-section editorial-time"
            >
              <div>
                <div className="editorial-kicker">{copy("time")}</div>
                <h3>
                  {result.time.engagement === "unknown"
                    ? copy("time")
                    : copy(
                        result.time.engagement === "moderate"
                          ? "medium"
                          : result.time.engagement,
                      )}
                </h3>
                <div className="editorial-time-facts">
                  {result.time.episodes && (
                    <p>
                      <strong>
                        {result.time.episodes.toLocaleString(intlLocale())}
                      </strong>
                      {copy("episodes")}
                    </p>
                  )}
                  {result.time.episodeMinutes && (
                    <p>
                      <strong>
                        {result.time.episodeMinutes.toLocaleString(
                          intlLocale(),
                        )}
                      </strong>
                      {copy("minutes")}
                    </p>
                  )}
                  {result.time.totalMinutes && (
                    <p>
                      <strong>
                        {(result.time.totalMinutes / 60).toLocaleString(
                          intlLocale(),
                          { maximumFractionDigits: 1 },
                        )}
                      </strong>
                      {copy("hours")}
                    </p>
                  )}
                </div>
                <p className="small muted">
                  {result.time.totalMinutes
                    ? copy("timeBasis")
                    : copy("unknownTime")}
                </p>
                {!result.time.complete && result.time.totalMinutes && (
                  <p className="small muted">{copy("unfinished")}</p>
                )}
                <a
                  href={result.time.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {copy("sources")}
                </a>
              </div>
              <div>
                {arg(result.final.tradeoff)}
                <p className="small muted">{copy("noTurning")}</p>
              </div>
            </section>}
            {detailsOpen && audience}
            {detailsOpen && result.mode === "generated" && (
              <>
                <section
                  id="editorial-debate"
                  className="editorial-section editorial-debates"
                >
                  <div className="editorial-kicker">04</div>
                  <h3>{copy("debate")}</h3>
                  {result.debates.length ? (
                    result.debates.map((debate, index) => (
                      <article key={index}>
                        <h4>{debate.topic}</h4>
                        <div className="editorial-debate-pair">
                          <div>
                            <h5>{copy("appreciation")}</h5>
                            {arg(debate.appreciation)}
                          </div>
                          <div>
                            <h5>{copy("criticism")}</h5>
                            {arg(debate.criticism)}
                          </div>
                        </div>
                        <div className="editorial-coexistence">
                          <h5>{copy("coexistence")}</h5>
                          {arg(debate.coexistence)}
                        </div>
                      </article>
                    ))
                  ) : (
                    <p className="editorial-missing">{copy("missing")}</p>
                  )}
                </section>
              </>
            )}
            {detailsOpen && <section id="editorial-sources" className="editorial-method">
              <h3>{copy("sources")}</h3>
              <p>
                {copy(
                  result.mode === "generated"
                    ? "generated"
                    : result.mode === "extractive"
                      ? "extractive"
                      : "insufficient",
                )}
              </p>
              <ul>
                {result.sample.reasons.map((reason) => (
                  <li key={reason}>{copy(reason)}</li>
                ))}
              </ul>
              <p className="small muted">
                {copy("dedup")}: {result.sample.duplicates} · {copy("excluded")}
                : {result.sample.excludedSpoilers}
              </p>
              <details>
                <summary>{copy("verdict")}</summary>
                <p>{copy("methodology")}</p>
              </details>
              <small>
                {new Date(result.analyzedAt).toLocaleString(intlLocale())}
              </small>
            </section>}
          </div>
        )}
      </div>
      {!result && audience}
      {(!result || detailsOpen) && result?.mode !== "generated" && (
        <section
          className="editorial-section editorial-debates"
          id="editorial-debate"
        >
          <div className="editorial-kicker">02</div>
          <h3>{copy("debate")}</h3>
          <p className="editorial-missing">
            {copy(result ? "missing" : "lead")}
          </p>
        </section>
      )}
    </section>
  );
}
