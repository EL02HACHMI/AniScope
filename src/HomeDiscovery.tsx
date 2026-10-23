import { Link } from "react-router-dom";
import { useAPI, type Config } from "./api";
import { AnimeCard, Loading, Notice } from "./components";
import { tr } from "./i18n";
import type { SearchResult } from "./shared/types";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
} from "./shared/contact";
import { DeferredImage } from "./DeferredImage";

type RailProps = {
  title: string;
  query: string;
  award?: boolean;
};

function Rail({ title, query, award = false }: RailProps) {
  const result = useAPI<SearchResult>(`/search?${query}&limit=12`);
  return (
    <section className={"home-rail" + (award ? " home-rail-awards" : "")}>
      <div className="home-rail-heading">
        <div>
          <div className="eyebrow">{award ? tr("LES ANIME PRIMÉS") : tr("À LA UNE")}</div>
          <h2>{title}</h2>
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

export function HomeDiscovery() {
  const year = new Date().getFullYear();
  const config = useAPI<Config>("/config");
  const email = config.data?.contactEmail || CONTACT_EMAIL;
  return (
    <div className="home-discovery">
      <Rail
        title={tr("Les plus populaires maintenant")}
        query="sort=popular"
      />
      <Rail
        title={tr("Les sorties populaires de l’année")}
        query={`sort=popular&year=${year}`}
      />
      <Rail
        title={tr("Les mieux notés du catalogue")}
        query="sort=score"
      />
      <Rail
        title={tr("Les anime récompensés")}
        query="sort=score&genre=Award%20Winning"
        award
      />
      <section className="home-about" aria-labelledby="home-about-title">
        <div className="home-about-grid">
          <div>
            <p className="eyebrow">{tr("ANIWORTH / TRANSPARENCE")}</p>
            <h2 id="home-about-title">
              {tr(
                "Des avis, des notes et du contexte pour choisir votre prochain anime.",
              )}
            </h2>
            <p>
              {tr(
                "AniWorth rassemble des notes du public, des avis sourcés et des anime similaires. Chaque score est relié à sa source et chaque échantillon garde ses limites.",
              )}
            </p>
            <p>
              {tr(
                "AniWorth est un service éditorial en ligne : aucun produit n’est vendu et aucune boutique physique n’est associée au site.",
              )}
            </p>
            <Link to="/about" className="text-link">
              {tr("Notre approche")}
            </Link>
          </div>
          <div className="home-about-links">
            <h2>{tr("Explorer AniWorth")}</h2>
            <ul>
              <li>
                <Link to="/discover">{tr("Explorer les anime")}</Link>
              </li>
              <li>
                <Link to="/guides">{tr("Guides anime")}</Link>
              </li>
              <li>
                <Link to="/pulse">Anime Pulse</Link>
              </li>
              <li>
                <Link to="/about">{tr("Notre approche")}</Link>
              </li>
              <li>
                <Link to="/sources">{tr("Sources et état du service")}</Link>
              </li>
              <li>
                <Link to="/contact">{tr("Contact")}</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="home-contact">
          <p>
            <a href={`mailto:${email}`}>{email}</a>
            <span aria-hidden="true"> · </span>
            <a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_DISPLAY}</a>
          </p>
          <p>{tr("Nous répondons sous 48h.")}</p>
          <p>{tr("Données fournies par MyAnimeList via Tenrai.")}</p>
        </div>
      </section>
    </div>
  );
}
