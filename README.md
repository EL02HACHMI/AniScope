# AniWorth

Recherche d’anime, avis sourcés, graphiques et affinité expliquée par IA. React / Vite / TypeScript et Fastify. La consultation reste libre. Les **comptes Premium** nécessitent PostgreSQL et `AUTH_ENABLED=true` ; `CATALOG_ONLY=true` conserve les favoris et la communauté désactivés. [Configuration et vérification Stripe + comptes](docs/PREMIUM_ACCOUNTS.md).

## Lancer

Node.js 24 :

```sh
npm ci
npm run db:generate
npm run dev
```

Application : **http://127.0.0.1:5173/**. API : port 3001. Le catalogue utilise Tenrai sans clé. Le modèle sémantique local se prépare au premier lancement ; `AI_PROVIDER=disabled` permet de le désactiver. Aucun catalogue ni avis fictif n’est ajouté.

## Clé IA et langues

Mettre `AI_API_KEY` uniquement dans **`.env`**, ignoré par Git, ou dans les secrets de l’hébergeur. Ne jamais mettre une vraie clé dans `.env.example` ni dans `src/` ou une variable `VITE_*`.

```dotenv
CATALOG_ONLY=true
AUTH_ENABLED=false
AI_PROVIDER=local
AI_MODEL=gpt-6-luna
AI_API_KEY=
TRANSLATION_ENABLED=true
TRANSLATION_MODEL=gpt-6-luna
TRANSLATION_DAILY_LIMIT=20
```

Redémarrer le serveur après une modification du `.env`. Le mode local calcule l’affinité sans API IA externe. `AI_PROVIDER=openai-compatible` active les explications génératives ; OpenAI et AgentRouter passent par `/responses`, les autres fournisseurs compatibles par `/chat/completions`. Les traductions utilisent également `/chat/completions` pour Groq et Gemini. Les modèles doivent être disponibles et le budget API alimenté sur le compte de l’exploitant.

Pour AgentRouter, définir `AI_PROVIDER=openai-compatible`, `AI_BASE_URL=https://agentrouter.org/v1`, `AI_CLIENT=agentrouter`, `AI_MODEL=gpt-6.1-sol` et `TRANSLATION_MODEL=gpt-6.1-sol`. Le serveur utilise alors `/responses` avec les en-têtes client requis par AgentRouter.

Pour **Groq** ([clés API](https://console.groq.com/keys)), définir `AI_PROVIDER=openai-compatible`, `AI_BASE_URL=https://api.groq.com/openai/v1`, `AI_CLIENT=generic` et placer la clé dans `AI_API_KEY`. Choisir un modèle textuel actif via `/models` et renseigner le même identifiant dans `AI_MODEL` et `TRANSLATION_MODEL`. Les analyses et traductions utilisent le mode JSON de Chat Completions, puis valident le contenu avant de le mettre en cache. Pour les outils de recherche facultatifs, configurer également `MEMORY_AI_BASE_URL`, `MEMORY_AI_API_KEY`, `MEMORY_AI_MODEL`, `MEMORY_AI_CLIENT=generic` et `MEMORY_AI_API_STYLE=chat-completions`. [Compatibilité officielle Groq](https://console.groq.com/docs/openai) · [Modèles actifs](https://console.groq.com/docs/models).

`AI_MAX_OUTPUT_TOKENS` borne la sortie de Chat Completions. Sur un compte Groq limité à 8 000 tokens par minute, commencer avec `AI_MAX_OUTPUT_TOKENS=3500`, `AI_MAX_REVIEWS=8` et `COMMUNITY_ANALYSIS_RETRY_DELAY_MS=45000`. [Préparation, correction bornée et cache des analyses](docs/COMMUNITY_META_REVIEWS.md).

Les vrais synopsis et extraits d’avis sont traduits dans la langue choisie, avec un badge et accès à l’original. Les identifiants et les liens restent ceux de la source ; les notes ne sont pas modifiées. Une traduction ne devient pas un avis rédigé par un auteur arabophone. Sans clé, en cas de panne ou de quota, l’original reste affiché avec un état explicite. Les résultats validés sont mis en cache sept jours ; `npm run retention` purge les fichiers expirés.

Interface RTL en arabe, polices locales Sora et Changa. URL partageables : `?lang=fr`, `?lang=en`, `?lang=ar`.

## Outils flottants

La bulle d’outils donne accès à « By memory » et « Your next story » sans page dédiée. Décrivez une scène oubliée ou l’ambiance souhaitée ; le serveur ne recherche et ne classe que des titres réellement présents dans le catalogue. Le classement IA facultatif utilise `MEMORY_AI_BASE_URL`, `MEMORY_AI_API_KEY` et `MEMORY_AI_MODEL`. En cas d’indisponibilité, la recherche locale ou lexicale reste disponible.

« The Next Episode Is Fate » permet de choisir époque, genres, format, durée et priorité, puis tire un titre au hasard dans la sélection du catalogue. Une liste « déjà vu » exclut les anime marqués sur l’appareil. Une sélection gratuite est disponible par navigateur tous les sept jours ; Premium donne un accès illimité. Le quota repose sur un cookie signé `HttpOnly`, renouvelé après sept jours. Une ambiance facultative permet à l’IA de classer cette sélection réelle ; la roue choisit ensuite le titre gagnant. Sans IA configurée, le tirage classique reste disponible.

## Affiliation et achats

Chaque fiche propose désormais des liens sortants vers la recherche officielle Crunchyroll et Amazon. Le lien Amazon porte le tag Associates uniquement lorsque `AFFILIATE_AMAZON_TAG` est configuré ; sinon il reste une recherche normale et la mention d'affiliation est masquée. Le domaine du magasin se règle avec `AFFILIATE_AMAZON_DOMAIN` (par exemple `www.amazon.fr`). Les clics sont envoyés à `POST /api/v1/events/outbound`, qui écrit un événement structuré dans les logs sans stocker d'IP, de cookie ni de texte de recherche. Aucun anime n'est hébergé ou diffusé par AniWorth.

La page Premium regroupe l’achat unique donnant un accès permanent aux outils personnalisés, les contributions ponctuelles et les options de gestion de facturation des anciens abonnements. Le renouvellement automatique n’est plus proposé. Configurez `STRIPE_PREMIUM_PRICE_ID` avec un prix Stripe unique en EUR, puis exécutez `npm run stripe:check`.

## Guides

`/guides` regroupe des guides éditoriaux courts et indexables, avec un rendu HTML côté serveur, des données structurées `Article` et une entrée dans `sitemap.xml`. Les trois premiers guides couvrent les recherches « anime like Attack on Titan », « anime like Frieren » et « anime like Solo Leveling ». Chaque recommandation renvoie vers une recherche du catalogue, puis vers la fiche correspondante où se trouvent le verdict et les liens légaux de visionnage ou d'achat.

## Données et graphiques

Tenrai fournit les données MyAnimeList : recherche, métadonnées, notes, distribution réelle, catégories de recommandation, avis et suggestions. Zod valide les réponses. La distribution du public et les catégories du petit échantillon d’avis restent distinctes. L’IA et la traduction ne remplacent pas les nombres des graphiques. L’indice personnel reste subjectif et non calibré.

L’API publique Jikan est arrêtée depuis le 1er octobre 2026 ; son ancien adaptateur est désactivé. Anime Slayer n’est pas intégré. [Sources, arabe et droits](docs/ARABIC_AND_SOURCES.md).

## Le regard AniWorth

Le héros des fiches peut afficher **AniWorth's take**, une prise courte en anglais
au ton exigeant mais juste. Elle est générée dans l'appel d'évaluation existant,
avec des citations vérifiées, et n'entre pas dans le calcul du score.
`npm run editorial:preview -- anilist:16498` permet de la relire sur de vrais avis.
[Guide de voix, validation et boucle de réglage](docs/EDITORIAL_TAKE.md).

Les fiches adoptent les couleurs de leur affiche grâce à `DynamicThemeProvider`, avec des accents lisibles et un thème sombre de secours. Les palettes sont conservées 30 jours dans PostgreSQL lorsqu'il est configuré, ou sur disque pour le mode catalogue. [Fonctionnement, composant et migration du thème dynamique](docs/DYNAMIC_ANIME_THEME.md).

La fiche propose une lecture éditoriale : verdict conditionnel, profils de spectateurs, expérience, débat documenté, temps à prévoir et compromis. Chaque argument ouvre ses avis sources ; les citations sont extraites des textes reçus. Préférences facultatives et exclusion des spoilers identifiés, en français, anglais et arabe.

`POST /api/v1/anime/:id/editorial` accepte `{language, preferences?, hideSpoilers?}`. Le modèle génératif produit un contrat Zod référencé ; le verdict et les durées sont calculés côté serveur. Le mode local reste explicitement extractif et ne prétend pas produire cette rédaction complète. Les échantillons insuffisants et pannes de source sont distingués.

**État de validation :** trois animes testés avec leurs vrais avis en mode local. La génération OpenAI réelle est bloquée par `credit_balance_exhausted` ; aucun résultat génératif réel n’est revendiqué. [Architecture, règles, preuves et configuration restante](docs/EDITORIAL_ANALYSIS.md).

## SEO et publication

La fiche intègre aussi un consensus de 150 à 200 mots, des points forts et réserves sourcés, des profils de spectateurs et des métadonnées SEO préparés à l'avance. `npm run community:prepare -- --limit 5` affiche un aperçu sans appel IA ; ajouter `--generate` prépare les rapports avec le fournisseur configuré. En production, les rapports sont conservés 30 jours dans PostgreSQL et un Cron Job Render synchronisé les renouvelle ; la lecture publique ne lance aucune génération. [Préparation, provenance et fonctionnement du cache](docs/COMMUNITY_META_REVIEWS.md).

Fiches en HTML côté serveur, initialisation du client avec les mêmes données, titres/descriptions propres à l’anime, canonical, hreflang, Open Graph et schémas WebPage / TVSeries / Movie / BreadcrumbList. Les variantes non traduites et pages pauvres ne sont pas indexables. Aucun faux avis, fausse étoile ou page générée uniquement pour un mot-clé.

```sh
npm run seo:prepare
```

Cette commande construit un index à partir du catalogue réel, sans appel OpenAI payant. Les fiches consultées et traductions valides enrichissent également le sitemap.

**[Guide de publication économique, configuration de la clé et étapes Google/Bing](docs/PUBLICATION_GUIDE.md)**. `render.yaml` prépare une démonstration gratuite ; `compose.public.yaml` prépare un VPS avec HTTPS et cache persistant, sans PostgreSQL. Aucun hébergement n’est commandé par ces fichiers. Le référencement peut être amélioré ; une première place n’est pas garantie.

## Vérifications

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:html
npx playwright install chromium
npm run test:e2e:offline
```

Les tests hors réseau utilisent Chromium, le vrai build et des fixtures explicitement interceptées ; ils n’effectuent aucun appel OpenAI ou fournisseur réel. Pour les contrôles réseau séparés : `npm run test:e2e`, `npm run test:production` et `npx tsx scripts/check-live-ui.ts`. La dernière commande peut déclencher des appels de traduction avec la clé configurée.

Les six tests PostgreSQL de l’ancienne communauté restent séparés (`npm run test:db`) ; ces fonctions sont retirées de la version publique avec `CATALOG_ONLY=true`. L’ancien contrôle `dev:check` concerne cette ancienne édition et ne représente pas le nouveau parcours public. [État de validation de cette mise à jour](docs/PUBLIC_UPDATE_STATUS.md).

Production : configurer `PUBLIC_URL` / `CORS_ORIGIN` en HTTPS, `CONTACT_EMAIL` et les secrets, puis `npm run build` et `npm start`. Documentation API : `/api/docs/`, `/api/docs/json`. Disponibilité : `/health/ready`.
