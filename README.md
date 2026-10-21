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

## Clé OpenAI et langues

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

Redémarrer le serveur après une modification du `.env`. Le mode local calcule l’affinité sans API IA externe. Les traductions utilisent l’API Responses du fournisseur configuré par `AI_BASE_URL`. `AI_PROVIDER=openai-compatible` active également les explications génératives ; OpenAI et AgentRouter passent par `/responses`, les autres fournisseurs compatibles par `/chat/completions`. Les modèles doivent être disponibles et le budget API alimenté sur le compte de l’exploitant.

Pour AgentRouter, définir `AI_PROVIDER=openai-compatible`, `AI_BASE_URL=https://agentrouter.org/v1`, `AI_CLIENT=agentrouter`, `AI_MODEL=gpt-6.1-sol` et `TRANSLATION_MODEL=gpt-6.1-sol`. Le serveur utilise alors `/responses` avec les en-têtes client requis par AgentRouter.

Les vrais synopsis et extraits d’avis sont traduits dans la langue choisie, avec un badge et accès à l’original. Les identifiants et les liens restent ceux de la source ; les notes ne sont pas modifiées. Une traduction ne devient pas un avis rédigé par un auteur arabophone. Sans clé, en cas de panne ou de quota, l’original reste affiché avec un état explicite. Les résultats validés sont mis en cache sept jours ; `npm run retention` purge les fichiers expirés.

Interface RTL en arabe, polices locales Sora et Changa. URL partageables : `?lang=fr`, `?lang=en`, `?lang=ar`.

## Recherche par souvenir

`/memory-search` permet de décrire librement une scène ou un souvenir sans connaître le titre. Le serveur récupère un ensemble réel du catalogue actif et le classe avec le modèle sémantique local multilingue lorsqu’il est disponible. Sans ce modèle, il passe explicitement à une correspondance lexicale limitée et l’indique à l’utilisateur ; aucun titre ou synopsis n’est inventé. L’API `POST /api/v1/memory-search` accepte `{description, language, mode}` et est limitée par le rate limit général et sa limite dédiée.

Un classement IA facultatif peut être activé avec `MEMORY_AI_BASE_URL`, `MEMORY_AI_API_KEY` et `MEMORY_AI_MODEL` (voir `.env.example`). Le client affiche d’abord les résultats locaux de `/memory-search`, puis demande `/memory-search/refine` : le modèle reçoit la description et une liste bornée de titres réellement récupérés, et ses identifiants sont vérifiés contre cette liste. Il ne peut donc pas ajouter un titre absent du catalogue. Le rerangement peut prendre plusieurs dizaines de secondes ; en cas d’indisponibilité ou de délai dépassé, les résultats locaux restent affichés. La clé reste exclusivement sur le serveur.

## Affiliation et achats

Chaque fiche propose désormais des liens sortants vers la recherche officielle Crunchyroll et Amazon. Le lien Amazon porte le tag Associates uniquement lorsque `AFFILIATE_AMAZON_TAG` est configuré ; sinon il reste une recherche normale et la mention d'affiliation est masquée. Le domaine du magasin se règle avec `AFFILIATE_AMAZON_DOMAIN` (par exemple `www.amazon.fr`). Les clics sont envoyés à `POST /api/v1/events/outbound`, qui écrit un événement structuré dans les logs sans stocker d'IP, de cookie ni de texte de recherche. Aucun anime n'est hébergé ou diffusé par AniWorth.

## Guides

`/guides` regroupe des guides éditoriaux courts et indexables, avec un rendu HTML côté serveur, des données structurées `Article` et une entrée dans `sitemap.xml`. Les trois premiers guides couvrent les recherches « anime like Attack on Titan », « anime like Frieren » et « anime like Solo Leveling ». Chaque recommandation renvoie vers une recherche du catalogue, puis vers la fiche correspondante où se trouvent le verdict et les liens légaux de visionnage ou d'achat.

## Données et graphiques

Tenrai fournit les données MyAnimeList : recherche, métadonnées, notes, distribution réelle, catégories de recommandation, avis et suggestions. Zod valide les réponses. La distribution du public et les catégories du petit échantillon d’avis restent distinctes. L’IA et la traduction ne remplacent pas les nombres des graphiques. L’indice personnel reste subjectif et non calibré.

L’API publique Jikan est arrêtée depuis le 1er octobre 2026 ; son ancien adaptateur est désactivé. Anime Slayer n’est pas intégré. [Sources, arabe et droits](docs/ARABIC_AND_SOURCES.md).

## Le regard AniWorth

La fiche propose une lecture éditoriale : verdict conditionnel, profils de spectateurs, expérience, débat documenté, temps à prévoir et compromis. Chaque argument ouvre ses avis sources ; les citations sont extraites des textes reçus. Préférences facultatives et exclusion des spoilers identifiés, en français, anglais et arabe.

`POST /api/v1/anime/:id/editorial` accepte `{language, preferences?, hideSpoilers?}`. Le modèle génératif produit un contrat Zod référencé ; le verdict et les durées sont calculés côté serveur. Le mode local reste explicitement extractif et ne prétend pas produire cette rédaction complète. Les échantillons insuffisants et pannes de source sont distingués.

**État de validation :** trois animes testés avec leurs vrais avis en mode local. La génération OpenAI réelle est bloquée par `credit_balance_exhausted` ; aucun résultat génératif réel n’est revendiqué. [Architecture, règles, preuves et configuration restante](docs/EDITORIAL_ANALYSIS.md).

## SEO et publication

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
