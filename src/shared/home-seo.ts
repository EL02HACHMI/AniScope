export const homeSeoContent = {
  eyebrow: "ANIWORTH / EDITORIAL",
  heading: "Des avis, des notes et du contexte pour choisir votre prochain anime.",
  introduction:
    "AniWorth rassemble des notes du public, des avis sourcés et des anime similaires. Chaque score est relié à sa source et chaque échantillon garde ses limites.",
  methodHeading: "Comment AniWorth fait une recommandation",
  principles: [
    {
      heading: "Les faits du catalogue d'abord.",
      text: "Nous partons des faits du catalogue : titre, format, épisodes, genres et disponibilité. Les données incertaines sont signalées, pas inventées.",
    },
    {
      heading: "Le contexte du public, pas un score unique.",
      text: "Les notes du public restent séparées par source. Aucun score combiné ne masque les échelles, les populations ou les méthodes différentes.",
    },
    {
      heading: "Un jugement éditorial assumé.",
      text: "Nos classements et verdicts sont des jugements éditoriaux. Ils sont datés, expliqués et reliés à des sources lorsque des faits sont en jeu.",
    },
    {
      heading: "Des dates et des corrections.",
      text: "Chaque guide indique sa date de mise à jour et sa méthode. Une erreur factuelle peut être signalée via la page contact ; les corrections sont intégrées dans le fichier source.",
    },
  ],
  linksHeading: "Explorer AniWorth",
  links: [
    { href: "/discover", label: "Explorer les anime", localized: true },
    { href: "/guides", label: "Guides anime", localized: false },
    { href: "/pulse", label: "Anime Pulse", localized: false },
    { href: "/sources", label: "Sources et transparence", localized: true },
  ],
  trustHeading: "Ce que nous ne faisons pas",
  trustText:
    "Nous n'inventons ni avis, ni auteurs, ni dates de sortie. Nous ne présentons pas un score unique comme une vérité. Les liens affiliés sont signalés et ne changent pas nos recommandations.",
  editorialNote:
    "Les guides et Anime Pulse sont publiés en anglais. Chaque page indique ses sources, sa date de vérification et les limites de son échantillon.",
  sourceText:
    "Sources de données : MyAnimeList via Tenrai, AniList, Kitsu et Jikan. Les notes et les avis restent attribués à leur source ; les classements et verdicts AniWorth sont éditoriaux.",
  methodLink: "Lire la méthodologie complète",
} as const;
