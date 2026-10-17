import { tr, intlLocale, useLocale } from "../i18n";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useAPI } from "../api";
import type { Config } from "../api";
import type { ProviderStatus } from "../shared/types";
import { Loading, Notice } from "../components";
const policyUpdatedAt = new Intl.DateTimeFormat("fr-FR", {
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
    ],
  },
  methodology: {
    title: tr("Les nuances font partie de la m\u00E9thode."),
    intro: tr(
      "Nos analyses d\u00E9crivent uniquement le corpus accessible. Elles ne repr\u00E9sentent jamais l\u2019ensemble des spectateurs.",
    ),
    sections: [
      {
        title: tr("Sources et rapprochement"),
        text: tr(
          "Deux fiches sont rapproch\u00E9es uniquement lorsqu\u2019elles partagent un identifiant MyAnimeList explicite. Les notes ne sont jamais moyenn\u00E9es entre sources. La popularit\u00E9 est une mesure d\u2019ajouts aux listes, pas une preuve de visionnage.",
        ),
      },
      {
        title: tr("Histogrammes et sentiment"),
        text: tr(
          "Un histogramme exige une distribution fournie par la source d’au moins 20 notes. Les catégories de recommandation de Tenrai reflètent les choix publiés par les auteurs ; ce ne sont pas des classifications IA. L’analyse locale sélectionne des extraits et conserve ces catégories. Si un modèle génératif est configuré, ses classifications sont accompagnées du modèle, de sa confiance et de la date. Les pourcentages excluent les avis non classés, dont le nombre reste visible. Les statistiques portent sur la première page accessible.",
        ),
      },
      {
        title: tr("Dispersion et d\u00E9saccord"),
        text: tr(
          "\u00C0 partir de 20 avis not\u00E9s : indicateur = min(100, \u00E9cart-type des notes normalis\u00E9es sur 10 / 4,5 \u00D7 100). Cet indicateur d\u00E9crit la dispersion de cet \u00E9chantillon, sans d\u00E9clarer automatiquement le titre controvers\u00E9. Un petit \u00E9chantillon n\u2019obtient pas de score.",
        ),
      },
      {
        title: tr("Synth\u00E8se IA"),
        text: tr(
          "Au minimum 5 textes exploitables (configurable), au maximum 20 par d\u00E9faut. Les textes sont trait\u00E9s comme donn\u00E9es non fiables. Le r\u00E9sultat structur\u00E9 est valid\u00E9 et chaque constat doit r\u00E9f\u00E9rencer des identifiants r\u00E9ellement pr\u00E9sents. Une r\u00E9f\u00E9rence valide ne garantit pas \u00E0 elle seule la justesse d\u2019une interpr\u00E9tation ; consultez toujours les avis originaux.",
        ),
      },
      {
        title: tr("Cache et recommandations"),
        text: tr(
          "Les analyses sont r\u00E9utilis\u00E9es uniquement pour un m\u00EAme corpus et mod\u00E8le. Les recommandations viennent d\u2019abord du fournisseur et sont explicitement attribu\u00E9es. Vos genres favoris ouvrent des explorations par genre ; aucune personnalisation fictive n\u2019est annonc\u00E9e.",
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
          "AniWorth ne vend jamais vos données personnelles. Elles peuvent être transmises à Google LLC pour Analytics, à Amazon lorsque vous cliquez sur un lien affilié et à l’hébergeur ou aux prestataires techniques nécessaires au service. Ces tiers appliquent leurs propres politiques et obligations.",
        ),
      },
      {
        title: tr("Vos droits"),
        text: tr(
          "Vous pouvez demander l’accès, la rectification, l’effacement, la limitation du traitement, la portabilité ou vous opposer au traitement. Écrivez à contact@aniworth.com ; une réponse est apportée au plus tard sous 30 jours, sauf prolongation légalement justifiée.",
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
          "Cette politique peut être modifiée ; la date de mise à jour sera publiée sur cette page. Contact : contact@aniworth.com. Adresse postale du responsable : [À COMPLÉTER PAR LE PROPRIÉTAIRE].",
        ),
      },
    ],
  },
  legal: {
    title: tr("Mentions légales"),
    intro: tr(
      "Les champs entre crochets doivent être complétés et vérifiés par le propriétaire avant la mise en production.",
    ),
    sections: [
      {
        title: tr("Éditeur du site"),
        text: tr(
          "Nom / raison sociale : [À COMPLÉTER]. Statut juridique : [À COMPLÉTER]. Adresse postale : [À COMPLÉTER]. Email : contact@aniworth.com. SIRET : [À COMPLÉTER]. Ces informations sont obligatoires et doivent être validées par l’exploitant.",
        ),
      },
      {
        title: tr("Hébergeur"),
        text: tr(
          "Nom de l’hébergeur : [À COMPLÉTER : Vercel, AWS, OVH ou autre]. Adresse : [À COMPLÉTER]. Téléphone : [À COMPLÉTER].",
        ),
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
      (content?.title || tr("Sources et \u00E9tat du service")) + " — AniWorth";
  }, [content]);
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
            status.data?.providers.map((p) => (
              <section className="panel" key={p.name}>
                <h2>
                  {" "}
                  {p.name === "anilist"
                    ? "AniList"
                    : p.name === "tenrai"
                      ? "Tenrai"
                      : p.name === "jikan"
                        ? "Jikan"
                          : p.name === "kitsu"
                            ? "Kitsu"
                          : "MyAnimeList"}{" "}
                  <span
                    className={"status-badge " + (p.available ? "online" : "")}
                  >
                    {p.enabled
                      ? p.lastSuccess
                        ? tr("R\u00E9ponse re\u00E7ue")
                        : tr("Configur\u00E9")
                      : tr("Non activ\u00E9")}
                  </span>
                </h2>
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
                  href={
                    p.name === "anilist"
                      ? "https://docs.anilist.co/guide/terms-of-use"
                      : p.name === "tenrai"
                        ? "https://api.tenrai.org/documentation"
                        : p.name === "jikan"
                          ? "https://docs.api.jikan.moe/"
                          : p.name === "kitsu"
                            ? "https://kitsu.docs.apiary.io/"
                          : "https://myanimelist.net/apiconfig/references/api/v2"
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-link"
                >
                  {tr("Documentation officielle") + " "}
                </a>
              </section>
            ))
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
            <Link to="/methodology" className="text-link">
              {tr("Lire la méthodologie") + " "}
            </Link>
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
          "Les traductions automatiques conservent les liens des avis originaux. Elles ne constituent pas des avis rédigés par des auteurs arabophones.",
        )}
      </p>
      <p className="small muted">
        {tr(
          "Le choix de langue est mémorisé dans le navigateur, sans suivi publicitaire.",
        )}
      </p>
      <section className="contact-block">
        <h2>{tr("Un point \u00E0 \u00E9claircir ?")}</h2>
        {config.data?.contactEmail ? (
          <a className="text-link" href={"mailto:" + config.data.contactEmail}>
            {config.data.contactEmail}
          </a>
        ) : (
          <p className="muted">
            {tr(
              "Les coordonn\u00E9es de l\u2019exploitant ne sont pas encore configur\u00E9es. Elles sont requises avant lancement public.",
            ) + " "}
          </p>
        )}
      </section>
    </div>
  );
}
