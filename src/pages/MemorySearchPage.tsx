import { FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { animeHref } from "../shared/slug";
import { api, ApiError, useAPI, type Config } from "../api";
import { tr, useLocale } from "../i18n";
import { Loading, Notice } from "../components";
import type {
  MemorySearchResponse,
  MemorySearchResult,
} from "../shared/memory-search";

function MemoryCard({ anime }: { anime: MemorySearchResult }) {
  return (
    <article className="memory-result">
      <Link to={animeHref(anime)} className="memory-result-poster">
        {anime.poster ? (
          <img src={anime.posterSmall || anime.poster} alt={tr("Affiche de {0}", [anime.title])} width="120" height="171" loading="lazy" decoding="async" />
        ) : (
          <span>{anime.title.slice(0, 1)}</span>
        )}
      </Link>
      <div>
        <h2>
          <Link to={animeHref(anime)}>{anime.title}</Link>
        </h2>
        <p className="small muted">{anime.match}</p>
        <p>{anime.synopsis || tr("Synopsis non disponible auprès de cette source.")}</p>
        <Link className="text-link" to={animeHref(anime)}>
          {tr("Voir la fiche")}
        </Link>
      </div>
    </article>
  );
}

export default function MemorySearchPage() {
  const language = useLocale();
  const config = useAPI<Config>("/config");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState<MemorySearchResponse>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [refining, setRefining] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setError("");
    setResult(undefined);
    setPending(true);
    setRefining(false);
    const body = JSON.stringify({ description, language, mode: "memory" });
    try {
      const local = await api<MemorySearchResponse>("/memory-search", {
        method: "POST",
        body,
        signal: request.signal,
      });
      if (request.signal.aborted) return;
      setResult(local);
      setPending(false);
      if (config.data?.memoryAiEnabled === false) return;
      setRefining(true);
      try {
        const refined = await api<MemorySearchResponse>(
          "/memory-search/refine",
          {
            method: "POST",
            body,
            signal: request.signal,
          },
        );
        if (request.signal.aborted) return;
        if (refined.method === "ai-assisted" && refined.items.length)
          setResult(refined);
      } catch {
        // Refinement is optional: keep the local matches already displayed.
      } finally {
        if (controller.current === request) setRefining(false);
      }
    } catch (cause) {
      if (request.signal.aborted) return;
      setError(
        cause instanceof ApiError
          ? cause.message
          : tr("La recherche est momentanément indisponible."),
      );
    } finally {
      if (controller.current === request) setPending(false);
    }
  };
  return (
    <div className="container page memory-search-page">
      <div className="eyebrow">{tr("ASSEMBLEZ LES INDICES")}</div>
      <h1>{tr("Retrouver un anime par souvenir")}</h1>
      <p className="lead">
        {tr(
          "Décrivez ce dont vous vous souvenez, même sans connaître le titre.",
        )}
      </p>
      <form className="memory-search-form" onSubmit={submit}>
        <label htmlFor="memory-description">{tr("Votre souvenir")}</label>
        <textarea
          id="memory-description"
          required
          minLength={10}
          maxLength={800}
          rows={5}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={tr(
            "Ex. : un garçon rejoint une école où les élèves possèdent des pouvoirs.",
          )}
        />
        <p className="small muted">
          {tr("Plus votre description contient de détails, plus la correspondance sera utile.")}
        </p>
        <button className="button" type="submit" disabled={pending}>
          {pending ? tr("Recherche en cours…") : tr("Trouver cet anime")}
        </button>
      </form>
      {pending && <Loading />}
      {refining && (
        <p className="small muted" role="status">
          {tr("Refining with AI…")}
        </p>
      )}
      {error && <Notice error>{error}</Notice>}
      {result?.warning && <Notice>{result.warning}</Notice>}
      {result && (
        <p className="small muted">
          {result.status === "no-match"
            ? tr("No reliable match was found in the available catalogue.")
            : result.status === "uncertain"
              ? tr("These are possible matches, not a confirmed identification.")
              : tr("These are catalogue matches, not proof of identity.")}{" "}
          {tr("Catalogue checked at")}{" "}
          {new Date(result.collectedAt).toLocaleString("en-GB")}.
        </p>
      )}
      {result && !result.items.length && (
        <section className="panel memory-empty" role="status">
          <h2>{tr("Aucune correspondance trouvée")}</h2>
          <p>{tr("Essayez une description plus précise ou explorez le catalogue.")}</p>
        </section>
      )}
      {!!result?.items.length && (
        <section aria-labelledby="memory-results-title">
          <h2 id="memory-results-title">{tr("Correspondances possibles")}</h2>
          <div className="memory-results">
            {result.items.map((anime) => (
              <MemoryCard anime={anime} key={anime.id} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
