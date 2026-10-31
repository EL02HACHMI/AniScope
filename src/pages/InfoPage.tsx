import { tr, intlLocale, useLocale } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAPI } from "../api";
import type { Config } from "../api";
import type { ProviderStatus } from "../shared/types";
import { Loading, Notice } from "../components";
import anilistLogo from "../assets/providers/anilist.png";
import jikanLogo from "../assets/providers/jikan.png";
import kitsuLogo from "../assets/providers/kitsu.png";
import myAnimeListLogo from "../assets/providers/myanimelist.svg";
import tenraiLogo from "../assets/providers/tenrai.png";
import catMark from "../assets/aniworth-cat-mark.png";
import "./about.css";

const providerDetails: Record<
  ProviderStatus["name"],
  { label: string; logo: string; documentation: string }
> = {
  anilist: {
    label: "AniList",
    logo: anilistLogo,
    documentation: "https://docs.anilist.co/guide/terms-of-use",
  },
  tenrai: {
    label: "Tenrai",
    logo: tenraiLogo,
    documentation: "https://api.tenrai.org/documentation",
  },
  jikan: {
    label: "Jikan",
    logo: jikanLogo,
    documentation: "https://docs.api.jikan.moe/",
  },
  kitsu: {
    label: "Kitsu",
    logo: kitsuLogo,
    documentation: "https://kitsu.docs.apiary.io/",
  },
  myanimelist: {
    label: "MyAnimeList",
    logo: myAnimeListLogo,
    documentation: "https://myanimelist.net/apiconfig/references/api/v2",
  },
  community: {
    label: "AniWorth community",
    logo: catMark,
    documentation: "/sources",
  },
};
const policyUpdatedAt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(new Date());
const getCopy = (): Record<
  string,
  {
    title: string;
    intro: string;
    sections: {
      title: string;
      text: string;
    }[];
  }
> => ({
  about: {
    title: tr("Une autre perspective sur les anime."),
    intro: tr(
      "AniWorth vous aide \u00E0 choisir \u00E0 partir de notes sourc\u00E9es et d\u2019avis accessibles, sans compte pour la d\u00E9couverte publique.",
    ),
    sections: [
      {
        title: tr("Voir au-del\u00E0 de la moyenne"),
        text: tr(
          "Une note ne raconte pas tout. AniWorth pr\u00E9sente les scores de chaque source s\u00E9par\u00E9ment, les avis humains disponibles et les limites de chaque \u00E9chantillon.",
        ),
      },
      {
        title: tr("Une provenance visible"),
        text: tr(
          "Chaque avis externe conserve son auteur public lorsqu\u2019il est fourni, son identifiant, sa date et son lien d\u2019origine. Aucun visionnage n\u2019est pr\u00E9sum\u00E9.",
        ),
      },
      {
        title: tr("Comment nous classons les anime"),
        text: tr(
          "Les classements AniWorth sont éditoriaux et datés. Nous expliquons les critères, le contexte des épisodes et le public visé ; aucun rang n'est présenté comme une mesure scientifique.",
        ),
      },
      {
        title: tr("Ce que les sources ne prouvent pas"),
        text: tr(
          "Une note élevée ne prouve pas qu'un anime vous plaira, et un avis négatif ne résume pas son public. Les sources décrivent des populations et des méthodes différentes ; nous les présentons séparément.",
        ),
      },
      {
        title: tr("Corrections et contact"),
        text: tr(
          "Une erreur factuelle ou un lien obsolète ? Signalez-la via le formulaire de contact. Les corrections sont examinées et appliquées dans la source éditoriale ; la date de mise à jour est alors visible sur la page.",
        ),
      },
    ],
  },
  privacy: {
    title: tr("Politique de confidentialit\u00E9"),
    intro: tr(
      "Mod\u00E8le \u00E0 adapter et \u00E0 faire valider avant tout lancement commercial. L\u2019identit\u00E9 du responsable et les modalit\u00E9s l\u00E9gales d\u00E9pendent de l\u2019exploitant.",
    ),
    sections: [
      {
        title: tr("Mise à jour"),
        text: tr(
          "Dernière mise à jour : {0}. AniWorth s’engage à protéger votre vie privée et à traiter uniquement les données nécessaires à ses finalités.",
          [policyUpdatedAt],
        ),
      },
      {
        title: tr("Donn\u00E9es trait\u00E9es"),
        text: tr(
          "Formulaire de contact : nom, adresse email, sujet et message. Si un compte est activé ultérieurement : email et préférences. Données techniques et analytiques : pages consultées, durée, appareil et localisation approximative, uniquement après consentement pour Google Analytics 4.",
        ),
      },
      {
        title: tr("Finalités, bases légales et conservation"),
        text: tr(
          "Les demandes de contact servent à répondre et assurer le support, sur la base du consentement (article 6.1.a du RGPD), pendant 12 mois après le dernier contact. Google Analytics sert à mesurer l’audience et améliorer le site, sur la base choisie dans le bandeau de consentement, pendant 14 mois selon le paramétrage du service.",
        ),
      },
      {
        title: tr("Partage des données"),
        text: tr(
          "AniWorth ne vend jamais vos données personnelles. Elles peuvent être transmises à Google LLC pour Analytics et à l’hébergeur ou aux prestataires techniques nécessaires au service. Ces tiers appliquent leurs propres politiques et obligations.",
        ),
      },
      {
        title: tr("Vos droits"),
        text: tr(
          "Vous pouvez demander l’accès, la rectification, l’effacement, la limitation du traitement, la portabilité ou vous opposer au traitement via le formulaire de contact ; une réponse est apportée au plus tard sous 30 jours, sauf prolongation légalement justifiée.",
        ),
      },
      {
        title: tr("Cookies et sécurité"),
        text: tr(
          "Les cookies strictement nécessaires et les préférences peuvent être utilisés sans consentement lorsqu’ils sont indispensables. Les cookies analytiques Google Analytics sont bloqués tant que vous n’avez pas accepté. AniWorth met en œuvre des mesures raisonnables contre l’accès non autorisé, la modification, la divulgation et la destruction ; aucun système connecté n’est toutefois infaillible.",
        ),
      },
      {
        title: tr("Modifications et contact"),
        text: tr(
          "Cette politique peut être modifiée ; la date de mise à jour sera publiée sur cette page. Responsable du traitement : Frecess.",
        ),
      },
    ],
  },
  legal: {
    title: tr("Mentions légales"),
    intro: tr(
      "Informations légales relatives au site AniWorth, édité par Frecess et hébergé par Render.",
    ),
    sections: [
      {
        title: tr("Éditeur du site"),
        text: tr(
          "Raison sociale : Frecess.",
        ),
      },
      {
        title: tr("Hébergeur"),
        text: tr("Hébergeur : Render."),
      },
      {
        title: tr("Propriété intellectuelle et données sources"),
        text: tr(
          "Les textes d’analyse originaux, verdicts et éléments d’interface AniWorth sont la propriété exclusive d’AniWorth, sous réserve des droits de leurs auteurs. Les titres, synopsis, notes, affiches et autres données d’anime sont fournis par MyAnimeList via Tenrai et restent la propriété de leurs détenteurs respectifs. AniWorth les utilise dans le cadre d’un service d’agrégation et de recommandation. Toute reproduction non autorisée du contenu original est interdite.",
        ),
      },
      {
        title: tr("Limitation de responsabilité"),
        text: tr(
          "AniWorth ne garantit pas une disponibilité continue ni l’absence de bugs, d’inexactitudes ou d’intrusions frauduleuses. Les informations, avis et analyses sont fournis à titre informatif ; l’utilisateur conserve la responsabilité de ses décisions.",
        ),
      },
      {
        title: tr("Droit applicable"),
        text: tr(
          "Les présentes mentions légales sont soumises au droit français. Sous réserve des règles impératives applicables, les tribunaux français sont seuls compétents en cas de litige.",
        ),
      },
    ],
  },
  terms: {
    title: tr("Conditions d\u2019utilisation"),
    intro: tr(
      "Mod\u00E8le juridique \u00E0 faire v\u00E9rifier et compl\u00E9ter avant un lancement commercial.",
    ),
    sections: [
      {
        title: tr("Objet et limites"),
        text: tr(
          "AniWorth pr\u00E9sente des informations et avis accessibles aupr\u00E8s de sources configur\u00E9es. La disponibilit\u00E9, les notes et les avis peuvent \u00E9voluer. Les analyses IA peuvent \u00EAtre erron\u00E9es ; elles ne remplacent pas la lecture des sources.",
        ),
      },
      {
        title: tr("Avis externes"),
        text: tr(
          "Les avis affichés sont publiés sur leurs plateformes d’origine. Leurs traductions automatiques sont identifiées et peuvent comporter des erreurs. Consultez les originaux et signalez un problème de contenu à l’éditeur du site via son adresse de contact.",
        ),
      },
      {
        title: tr("Droits des sources"),
        text: tr(
          "Les marques, affiches, descriptions et avis appartiennent \u00E0 leurs titulaires respectifs. Leur pr\u00E9sence ne signifie pas un partenariat. L\u2019exploitant doit obtenir les autorisations adapt\u00E9es, respecter les quotas et retirer les contenus lorsque n\u00E9cessaire.",
        ),
      },
      {
        title: tr("Informations \u00E0 compl\u00E9ter"),
        text: tr(
          "Avant commercialisation : identit\u00E9 de l\u2019\u00E9diteur, coordonn\u00E9es, h\u00E9bergeur, r\u00E8gles de mod\u00E9ration et de recours, droit applicable et juridiction comp\u00E9tente. Ces champs d\u00E9pendent de votre situation et ne sont pas invent\u00E9s par l\u2019application.",
        ),
      },
    ],
  },
});

function AboutTagline() {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const lines = [
    "Choose your next anime with more than a score.",
    "See the evidence, context, and limits first.",
  ];

  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  let wordIndex = 0;
  return (
    <section
      ref={ref}
      className={`about-tagline${visible ? " visible" : ""}`}
      aria-label="AniWorth promise"
    >
      {lines.map((line) => (
        <span className="about-tagline-line" key={line}>
          {line.split(" ").map((word) => {
            const index = wordIndex++;
            return (
              <span
                className="about-tagline-word"
                style={{ transitionDelay: `${index * 55}ms` }}
                key={`${word}-${index}`}
              >
                {word}{" "}
              </span>
            );
          })}
        </span>
      ))}
    </section>
  );
}

function AboutExperience({ title, intro }: { title: string; intro: string }) {
  return (
    <article className="about-page">
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-hero-copy">
          <div className="eyebrow">ANIWORTH / ABOUT</div>
          <h1 id="about-title">{title}</h1>
          <p className="about-hero-lead">{intro}</p>
          <div className="about-hero-actions">
            <Link className="button" to="/discover">
              Explore anime
            </Link>
            <Link className="about-secondary-link" to="/methodology">
              Read the methodology
            </Link>
          </div>
          <p className="about-proof">Public discovery requires no account.</p>
        </div>

        <figure className="about-hero-visual">
          <div className="about-source-orbit" aria-hidden="true">
            {[
              providerDetails.anilist,
              providerDetails.jikan,
              providerDetails.kitsu,
              providerDetails.tenrai,
              providerDetails.myanimelist,
            ].map((provider) => (
              <span className="about-source-logo" key={provider.label}>
                <img
                  src={provider.logo}
                  alt=""
                  width="48"
                  height="48"
                  loading="eager"
                  decoding="async"
                />
              </span>
            ))}
          </div>
          <div className="about-visual-core" aria-hidden="true">
            <span className="about-core-mark">
              <img src={catMark} alt="" width="96" height="96" />
            </span>
            <span>
              <small>Context first</small>
              <strong>A clearer decision</strong>
            </span>
          </div>
          <div className="about-visual-signals" aria-hidden="true">
            <span>Source ratings</span>
            <span>Review evidence</span>
            <span>Time commitment</span>
          </div>
          <div className="about-visual-result" aria-hidden="true">
            <span>Transparent outcome</span>
            <strong>Watch, maybe, or skip</strong>
          </div>
          <figcaption>
            AniWorth keeps source signals visible, adds review context, and
            states what the available evidence cannot prove.
          </figcaption>
        </figure>
      </section>

      <section className="about-flow-section" aria-labelledby="about-flow-title">
        <div className="about-section-heading">
          <span className="eyebrow">FROM SIGNAL TO DECISION</span>
          <h2 id="about-flow-title">How AniWorth builds context</h2>
          <p>
            The process stays readable from the original source to the final
            recommendation.
          </p>
        </div>
        <ol className="about-flow">
          <li>
            <div className="about-flow-graphic about-flow-sources" aria-hidden="true">
              {[providerDetails.anilist, providerDetails.myanimelist, providerDetails.kitsu].map(
                (provider) => (
                  <span key={provider.label}>
                    <img src={provider.logo} alt="" width="44" height="44" />
                  </span>
                ),
              )}
            </div>
            <span className="about-step">01</span>
            <h3>Keep every source identifiable</h3>
            <p>
              Ratings and catalogue details retain their provider instead of
              becoming one anonymous average.
            </p>
          </li>
          <li>
            <div className="about-flow-graphic about-evidence-map" aria-hidden="true">
              <span><i className="about-bar about-bar-story" />Story</span>
              <span><i className="about-bar about-bar-character" />Characters</span>
              <span><i className="about-bar about-bar-pacing" />Pacing</span>
              <small>Illustrative evidence map</small>
            </div>
            <span className="about-step">02</span>
            <h3>Add review context</h3>
            <p>
              Available reviews help explain strengths, reservations, pacing,
              and the audience represented by the sample.
            </p>
          </li>
          <li>
            <div className="about-flow-graphic about-verdict-graphic" aria-hidden="true">
              <svg viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="44" />
                <path d="M60 16a44 44 0 0 1 41 60" />
              </svg>
              <span>
                <small>Decision</small>
                <strong>With limits</strong>
              </span>
            </div>
            <span className="about-step">03</span>
            <h3>Explain the recommendation</h3>
            <p>
              The verdict shows the supported signals, missing evidence, and
              time commitment behind the result.
            </p>
          </li>
        </ol>
      </section>

      <AboutTagline />

      <section className="about-principles" aria-labelledby="about-principles-title">
        <div className="about-section-heading">
          <span className="eyebrow">EDITORIAL PRINCIPLES</span>
          <h2 id="about-principles-title">What remains visible</h2>
        </div>
        <div className="about-principle-grid">
          <article>
            <div className="about-principle-visual about-split-scores" aria-hidden="true">
              <span>AniList</span><span>MyAnimeList</span><span>Kitsu</span>
            </div>
            <span className="about-step">01</span>
            <h3>More than an average</h3>
            <p>
              Source scores stay separate so different audiences and methods
              do not disappear inside one number.
            </p>
          </article>
          <article>
            <div className="about-principle-visual about-citation-visual" aria-hidden="true">
              <span /><span /><span />
              <small>Author · date · original source</small>
            </div>
            <span className="about-step">02</span>
            <h3>Visible provenance</h3>
            <p>
              Review evidence keeps its public author, date, identifier, and
              original link when the provider supplies them.
            </p>
          </article>
          <article>
            <div className="about-principle-visual about-ranking-visual" aria-hidden="true">
              <span>Criteria</span><span>Audience</span><span>Viewing time</span>
            </div>
            <span className="about-step">03</span>
            <h3>Editorial rankings</h3>
            <p>
              Rankings are dated editorial guides. They explain their criteria
              and never present an order as scientific truth.
            </p>
          </article>
          <article>
            <div className="about-principle-visual about-limits-visual" aria-hidden="true">
              <span>Supported</span><span>Unknown</span>
              <strong>Limits stated</strong>
            </div>
            <span className="about-step">04</span>
            <h3>Clear limits</h3>
            <p>
              A high score cannot promise enjoyment. Missing or weak evidence
              stays marked instead of being filled with invented certainty.
            </p>
          </article>
        </div>
      </section>

      <section className="about-contact-card" aria-labelledby="about-contact-title">
        <div>
          <span className="eyebrow">KEEP THE RECORD ACCURATE</span>
          <h2 id="about-contact-title">Found an outdated source or factual error?</h2>
          <p>
            Send the page and correction. Reviewed changes remain traceable in
            the editorial source.
          </p>
        </div>
        <Link className="button" to="/contact">
          Report a correction
        </Link>
      </section>
    </article>
  );
}

export default function InfoPage({ page }: { page: string }) {
  const config = useAPI<Config>("/config");
  const status = useAPI<{
    providers: ProviderStatus[];
    community: {
      enabled: boolean;
      reason: string;
    };
    ai: {
      enabled: boolean;
    };
  }>("/providers/status", page === "sources");
  useLocale();
  const content = getCopy()[page];
  useEffect(() => {
    document.title =
      (content?.title || tr("Sources et \u00E9tat du service")) + " | AniWorth";
  }, [content]);
  if (page === "about" && content)
    return <AboutExperience title={content.title} intro={content.intro} />;
  return (
    <div className="container page prose">
      <div className="eyebrow">{tr("ANIWORTH / TRANSPARENCE")}</div>
      <h1>
        {content?.title ||
          tr("Des sources identifi\u00E9es. Des limites explicites.")}
      </h1>
      <p className="lead">
        {content?.intro ||
          tr(
            "Les connexions ci-dessous sont interrog\u00E9es \u00E0 la demande. Un fournisseur configur\u00E9 n\u2019est pas une garantie de disponibilit\u00E9 r\u00E9seau.",
          )}
      </p>
      {page === "sources" ? (
        <>
          {status.isLoading ? (
            <Loading />
          ) : status.isError ? (
            <Notice error>{status.error.message}</Notice>
          ) : (
            status.data?.providers.map((p) => {
              const provider = providerDetails[p.name];
              return (
                <section className="panel source-provider-panel" key={p.name}>
                  <div className="source-provider-heading">
                    <span
                      className={`source-provider-logo source-provider-logo-${p.name}`}
                      aria-hidden="true"
                    >
                      <img
                        src={provider.logo}
                        alt=""
                        width="64"
                        height="64"
                        loading="lazy"
                        decoding="async"
                      />
                    </span>
                    <h2>
                      {provider.label}
                      <span
                        className={
                          "status-badge " + (p.available ? "online" : "")
                        }
                      >
                        {p.enabled
                          ? p.lastSuccess
                            ? tr("R\u00E9ponse re\u00E7ue")
                            : tr("Configur\u00E9")
                          : tr("Non activ\u00E9")}
                      </span>
                    </h2>
                  </div>
                  <p>{tr(p.reason)}</p>
                  <p className="small muted">
                    {tr("Capacit\u00E9s :") + " "}
                    {p.capabilities.map((cap) => tr(cap)).join(", ")}
                  </p>
                  {p.lastSuccess && (
                    <p>
                      {tr("Dernier succ\u00E8s :")}{" "}
                      {new Date(p.lastSuccess).toLocaleString(intlLocale())}
                    </p>
                  )}
                  {p.lastError && (
                    <Notice error>
                      {tr("Derni\u00E8re erreur :") + " "}
                      {p.lastError}
                    </Notice>
                  )}
                  <a
                    href={provider.documentation}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-link"
                  >
                    {tr("Documentation officielle") + " "}
                  </a>
                </section>
              );
            })
          )}
          <section className="panel">
            <h2>{tr("État de l’IA et des traductions")}</h2>
            <p>
              {tr("Les comptes et favoris sont désactivés dans cette version.")}
            </p>
            <p>
              {tr("IA :") + " "}
              {status.data?.ai.enabled
                ? tr("configur\u00E9e")
                : tr("d\u00E9sactiv\u00E9e")}
              .
            </p>
            <p>
              {tr("Traduction des contenus :")}{" "}
              {config.data?.translationEnabled
                ? tr("configurée")
                : tr("désactivée")}
            </p>
            <p>
              {tr(
                "MyAnimeList ne fournit pas d’avis écrits via son API officielle. AniWorth présente les extraits accessibles via Tenrai avec attribution, lien d’origine et catégories de recommandation des auteurs. AniList reste soumis à une autorisation adaptée au catalogue et au suivi. L’état de chaque source est indiqué ci-dessus.",
              ) + " "}
            </p>
          </section>
        </>
      ) : (
        content?.sections.map((s) => (
          <section key={s.title}>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </section>
        ))
      )}
      <p className="small muted">
        {tr(
          "Les traductions automatiques conservent les liens des avis originaux.",
        )}
      </p>
    </div>
  );
}
