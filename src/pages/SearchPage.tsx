import { tr, useLocale } from "../i18n";
import { Link, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { useAPI } from "../api";
import type { Config } from "../api";
import type { SearchResult } from "../shared/types";
import {
  AnimeGrid,
  Empty,
  Loading,
  Notice,
  Pager,
  SearchBox,
} from "../components";
export default function SearchPage({
  discover = false,
}: {
  discover?: boolean;
}) {
  const language = useLocale();
  const [params, setParams] = useSearchParams();
  const config = useAPI<Config>("/config");
  const page = Number(params.get("page") || 1);
  const query = new URLSearchParams(params);
  query.set("limit", "18");
  const special = config.data?.authEnabled ? params.get("mode") : null;
  query.delete("mode");
  const result = useAPI<
    SearchResult & {
      criteria?: string;
    }
  >(
    special
      ? "/discover/community?mode=" + encodeURIComponent(special)
      : "/search?" + query,
  );
  const change = (key: string, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    p.delete("page");
    setParams(p);
  };
  useEffect(() => {
    document.title = discover
      ? tr("Explorer les anime — AniWorth")
      : tr("Recherche : {0} \u2014 AniWorth", [params.get("q") || "anime"]);
  }, [discover, params, language]);
  useEffect(() => {
    if (config.data && !config.data.authEnabled && params.has("mode")) {
      const next = new URLSearchParams(params);
      next.delete("mode");
      next.delete("page");
      setParams(next, { replace: true });
    }
  }, [config.data, params, setParams]);
  return (
    <div className="container page">
      <div className="eyebrow">
        {" "}
        {discover
          ? tr("LAISSEZ PARLER VOTRE CURIOSIT\u00C9")
          : tr("UN TITRE, DES PERSPECTIVES")}
      </div>
      <h1>
        {discover
          ? tr("Explorez votre prochain univers.")
          : tr("R\u00E9sultats pour \u00AB {0} \u00BB", [
              params.get("q") || "anime",
            ])}
      </h1>
      <p className="lead">
        {tr(
          "Des titres \u00E0 d\u00E9couvrir, des notes \u00E0 comprendre. Toujours avec leur source.",
        ) + " "}
      </p>
      <SearchBox />
      <div className="filters">
        {discover && config.data?.authEnabled && (
          <label>
            {tr("Perspective") + " "}
            <select
              value={special || ""}
              onChange={(e) => change("mode", e.target.value)}
            >
              <option value="">{tr("Catalogue des sources")}</option>
              <option value="underrated">
                {tr("Bien not\u00E9s, peu d\u2019avis locaux")}
              </option>
              <option value="controversial">
                {tr("Avis contrast\u00E9s (20+ avis)")}
              </option>
            </select>
          </label>
        )}
        <label>
          {tr("Genre") + " "}
          <select
            aria-label={tr("Genre")}
            value={params.get("genre") || ""}
            onChange={(e) => change("genre", e.target.value)}
          >
            <option value="">{tr("Tous les genres")}</option>
            {config.data?.genres.map((g) => (
              <option key={g} value={g}>
                {tr(g)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Format") + " "}
          <select
            value={params.get("format") || ""}
            onChange={(e) => change("format", e.target.value)}
          >
            <option value="">{tr("Tous les formats")}</option>
            {["TV", "MOVIE", "OVA", "ONA", "SPECIAL", "TV_SHORT"].map((f) => (
              <option key={f} value={f}>
                {tr(f)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Ann\u00E9e") + " "}
          <input
            type="number"
            min="1900"
            max="2100"
            placeholder={tr("Toutes")}
            value={params.get("year") || ""}
            onChange={(e) => change("year", e.target.value)}
          />
        </label>
        <label>
          {tr("Trier par") + " "}
          <select
            value={params.get("sort") || "popular"}
            onChange={(e) => change("sort", e.target.value)}
          >
            <option value="popular">
              {tr("Popularit\u00E9 de la source")}
            </option>
            <option value="score">{tr("Note de la source")}</option>
            <option value="title">{tr("Titre")}</option>
          </select>
        </label>
        <button
          className="text-link"
          onClick={() =>
            setParams(params.get("q") ? { q: params.get("q")! } : {})
          }
        >
          {tr("R\u00E9initialiser") + " "}
        </button>
      </div>
      {result.data?.criteria && <Notice>{tr(result.data.criteria)}</Notice>}
      {result.isLoading ? (
        <Loading cards />
      ) : result.isError ? (
        <div>
          <Notice error>{result.error.message}</Notice>
          <button
            onClick={() => void result.refetch()}
            disabled={result.isFetching}
          >
            {tr("Réessayer la recherche")}
          </button>
        </div>
      ) : result.data?.availability === "not_configured" ? (
        <section className="panel catalog-unavailable" role="status">
          <h2>{tr("La recherche attend une source de catalogue")}</h2>
          <p>
            {tr(
              "Votre recherche n’a pas pu être exécutée. Aucun fournisseur autorisé n’est configuré ; cela ne signifie pas que cet anime est introuvable.",
            )}
          </p>
          <p>
            {tr(
              "Renseignez un identifiant MyAnimeList valide, ou configurez une autre source après confirmation de ses permissions. Aucun fournisseur n’est activé automatiquement.",
            )}
          </p>
          <Link className="button secondary" to="/sources">
            {tr("Vérifier les sources")}
          </Link>
        </section>
      ) : result.data?.items.length ? (
        <>
          <AnimeGrid items={result.data.items} />
          <Pager
            page={page}
            next={result.data.hasNextPage}
            onChange={(p) => {
              const n = new URLSearchParams(params);
              n.set("page", String(p));
              setParams(n);
            }}
          />
        </>
      ) : (
        <Empty
          title={tr("Aucun titre disponible pour ces crit\u00E8res")}
          text={tr(
            "Essayez un autre titre ou v\u00E9rifiez la configuration des sources.",
          )}
        />
      )}
      {result.data?.warnings.map((w) => (
        <Notice key={w}>{w}</Notice>
      ))}
      <div className="panel methodology-note">
        <h3>{tr("Comment sont class\u00E9s ces titres ?")}</h3>
        <p>
          {tr(
            "Popularit\u00E9 : nombre d\u2019ajouts aux listes du fournisseur. Meilleures notes : ordre fourni par la source. Les populations et \u00E9chelles restent distinctes. Les titres sont rapproch\u00E9s uniquement par identifiant MyAnimeList commun, jamais par une simple ressemblance de nom.",
          ) + " "}
        </p>
        <p>
          {tr(
            "Les s\u00E9lections \u00AB sous-estim\u00E9s \u00BB et \u00AB avis contrast\u00E9s \u00BB n\u00E9cessitent un corpus suffisant. Aucun classement de ce type n\u2019est g\u00E9n\u00E9r\u00E9 \u00E0 partir d\u2019une simple moyenne.",
          ) + " "}
        </p>
      </div>
    </div>
  );
}
