import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, useAPI } from "./api";
import { AnimeCard, Loading, Notice } from "./components";
import { tr, useLocale } from "./i18n";
import type { SearchResult } from "./shared/types";
import type { MemorySearchResponse } from "./shared/memory-search";
import { renderSynopsis } from "./AnimeIntroduction";
import { animeHref } from "./shared/slug";
import { DeferredImage } from "./DeferredImage";

type RailProps = {
  title: string;
  description: string;
  query: string;
  award?: boolean;
};

function Rail({ title, description, query, award = false }: RailProps) {
  const result = useAPI<SearchResult>(`/search?${query}&limit=12`);
  return (
    <section className={"home-rail" + (award ? " home-rail-awards" : "")}>
      <div className="home-rail-heading">
        <div>
          <div className="eyebrow">{award ? tr("LES ANIME PRIMÉS") : tr("À LA UNE")}</div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <Link to={"/search?" + query}>{tr("Tout explorer")}</Link>
      </div>
      {result.isLoading ? (
        <Loading cards />
      ) : result.isError ? (
        <Notice error>{tr("Cette sélection est momentanément indisponible.")}</Notice>
      ) : result.data?.items.length ? (
        <div className="home-rail-track" tabIndex={0} aria-label={title}>
          {result.data.items.map((anime) => (
            <div className="home-rail-card" key={anime.id}>
              {award && <span className="home-award-badge">{tr("Award-Winning")}</span>}
              {award && anime.banner && (
                <DeferredImage
                  className="home-award-backdrop"
                  src={anime.banner}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width="300"
                  height="428"
                  aria-hidden="true"
                />
              )}
              <AnimeCard anime={anime} deferPoster />
            </div>
          ))}
        </div>
      ) : (
        <Notice>{tr("Aucun titre disponible pour cette sélection.")}</Notice>
      )}
    </section>
  );
}

function Suggestions() {
  const language = useLocale();
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState<MemorySearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError("");
    try {
      setResult(
        await api<MemorySearchResponse>("/memory-search", {
          method: "POST",
          body: JSON.stringify({ description: prompt.trim(), language }),
        }),
      );
    } catch {
      setResult(null);
      setError(tr("La suggestion est momentanément indisponible."));
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="home-discovery-tool" aria-labelledby="home-suggestions-title">
      <div className="eyebrow">{tr("YOUR NEXT STORY")}</div>
      <h2 id="home-suggestions-title">{tr("Décrivez l’anime que vous voulez voir")}</h2>
      <p>{tr("Écrivez une ambiance, des genres ou une histoire : AniWorth vous propose des pistes avec leur synopsis.")}</p>
      <form className="home-prompt-form" onSubmit={submit}>
        <label htmlFor="home-prompt">{tr("Vos envies")}</label>
        <textarea
          id="home-prompt"
          rows={3}
          maxLength={1000}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={tr("Ex. : une aventure fantastique, drôle, avec une héroïne déterminée…")}
        />
        <div className="home-prompt-actions">
          <button className="button" type="submit" disabled={loading || !prompt.trim()}>
            {loading ? tr("Recherche en cours…") : tr("Suggérer des anime")}
          </button>
          <Link to="/memory-search" className="text-link">
            {tr("J’ai oublié le titre")}
          </Link>
        </div>
      </form>
      {error && <Notice error>{error}</Notice>}
      {result && (
        <div className="home-suggestion-results">
          <h3>{tr("Suggestions pour vous")}</h3>
          {result.items.length ? (
            <div className="home-suggestion-list">
              {result.items.map((item) => (
                <article className="home-suggestion-card" key={item.id}>
                  <Link to={animeHref(item)}>
                    {item.poster ? <img src={item.poster} alt="" width="120" height="171" loading="lazy" decoding="async" /> : <div className="poster-empty">{item.title.slice(0, 1)}</div>}
                  </Link>
                  <div>
                    <h4><Link to={animeHref(item)}>{item.title}</Link></h4>
                    <p>{item.synopsis ? renderSynopsis(item.synopsis) : tr("Synopsis non disponible.")}</p>
                    <small>{item.match}</small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Notice>{tr("Aucune correspondance trouvée")}</Notice>
          )}
          <small className="muted">
            {result.status === "uncertain"
              ? tr("Possible matches only; the description does not identify one anime with confidence.")
              : tr("Matches are based only on the available catalogue.")}
          </small>
          {result.method === "catalogue-keyword" && (
            <small className="muted">{tr("Le classement s’appuie sur les mots-clés disponibles dans le catalogue.")}</small>
          )}
        </div>
      )}
    </section>
  );
}

export function HomeDiscovery() {
  const year = new Date().getFullYear();
  return (
    <div className="home-discovery">
      <Rail
        title={tr("Les plus populaires maintenant")}
        description={tr("Les titres avec la popularité la plus élevée dans les catalogues connectés.")}
        query="sort=popular"
      />
      <Rail
        title={tr("Les sorties populaires de l’année")}
        description={tr("Les titres sortis cette année qui sont les plus populaires dans les catalogues connectés.")}
        query={`sort=popular&year=${year}`}
      />
      <Rail
        title={tr("Les mieux notés du catalogue")}
        description={tr("Les titres classés par note de source, sans confondre note et popularité.")}
        query="sort=score"
      />
      <Rail
        title={tr("Les anime récompensés")}
        description={tr("Le catalogue les identifie comme « Award Winning » ; le trophée précis dépend de la source.")}
        query="sort=score&genre=Award%20Winning"
        award
      />
      <Suggestions />
    </div>
  );
}
