# Publier AniWorth à petit prix

Tarifs et documentation vérifiés le 16 octobre 2026. Aucun hébergement payant n’a été commandé. Le classement dans Google ne peut pas être garanti par du code ou des mots-clés.

## 1. Où mettre la clé OpenAI

Sur ton ordinateur : **`.env` à la racine du projet**, à côté de `package.json`. Une clé trouvée dans `.env.example` a été déplacée dans ce fichier ignoré par Git. Elle ne figurait pas dans le dernier commit publié au moment du contrôle. Ne la remets pas dans `.env.example`, dans `src/`, dans une variable `VITE_*`, dans GitHub ou dans le navigateur.

```dotenv
CATALOG_ONLY=true
AUTH_ENABLED=false
AI_PROVIDER=local
AI_MODEL=gpt-6-luna
AI_API_KEY=COLLER_LA_CLE_ICI_UNIQUEMENT_DANS_LE_FICHIER_LOCAL
TRANSLATION_ENABLED=true
TRANSLATION_MODEL=gpt-6-luna
TRANSLATION_DAILY_LIMIT=20
```

Redémarrer `npm run dev` après une modification de `.env`. Le mode `local` garde l’analyse sémantique sur le serveur ; OpenAI sert alors aux traductions. Pour des explications génératives OpenAI, choisir `AI_PROVIDER=openai-compatible`. La facturation API est distincte d’un abonnement ChatGPT. La clé doit avoir accès au modèle choisi et un budget API disponible.

Sur un hébergeur : saisir `AI_API_KEY` dans ses **variables d’environnement secrètes**. Ne pas téléverser le `.env` sur GitHub. [Recommandations officielles OpenAI](https://developers.openai.com/api/docs/guides/production-best-practices).

## 2. Les solutions économiques compatibles

| Option | Coût d’hébergement vérifié | Usage conseillé | Limites |
|---|---:|---|---|
| Render Free, Node | 0 $/mois dans les quotas | Démonstration sans domaine acheté | Mise en veille après 15 min, redémarrage lent, stockage éphémère ; ne convient pas à l’objectif SEO durable |
| Render toujours actif, 512 Mo | à partir de 7 $/mois | Publication simple, peu d’administration | Utiliser l’IA externe ; disque persistant à ajouter si souhaité, API et domaine en plus |
| Hetzner CX23, Europe | 5,49 € HT/mois, hors IPv4 | Serveur économique avec cache persistant et IA locale | IPv4, TVA, domaine et éventuelles sauvegardes en plus ; administration Linux nécessaire |

Sources : [Render gratuit](https://render.com/docs/free), [tarifs Render](https://render.com/pricing), [tarifs Hetzner depuis juin 2026](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/). Ce ne sont pas des totaux incluant les coûts variables ni une garantie du prix le plus bas sur tout le marché.

**Choix pratique : Render gratuit pour essayer ; Render payant pour la simplicité, ou CX23 pour administrer toi-même un serveur toujours actif.** La version publique n’a pas besoin de PostgreSQL puisque les comptes et favoris sont retirés. GitHub Pages seul ne suffit pas : le backend protège la clé et interroge les sources.

Cloudflare Workers coûte peu mais ne peut pas exécuter tel quel notre serveur Fastify et le modèle ONNX local : ses limites de mémoire/CPU et son environnement demanderaient une autre adaptation. [Limites officielles](https://developers.cloudflare.com/workers/platform/limits/).

## 3. Publier simplement sur Render

1. Créer ton compte Render et connecter le dépôt `EL02HACHMI/AniWorth` une fois les changements synchronisés.
2. Créer un Web Service Node, ou importer `render.yaml`. Ce fichier sélectionne le plan gratuit de démonstration ; le passage à un plan payant se fait volontairement dans Render.
3. Le build est `npm ci --include=dev && npm run db:generate && npm run build && npm run seo:prepare`. Le démarrage est `npm start`. Le test de disponibilité est `/health/ready`.
4. Définir `PUBLIC_URL` et `CORS_ORIGIN` avec l’URL HTTPS exacte du service, sans slash final. Définir `CONTACT_EMAIL` avec ton adresse de contact publique, `AI_API_KEY` comme secret, `AI_PROVIDER=openai-compatible`, `AI_BASE_URL=https://agentrouter.org/v1`, `AI_CLIENT=agentrouter`, `AI_MODEL=gpt-6.1-sol`, `TRANSLATION_MODEL=gpt-6.1-sol`, `CATALOG_ONLY=true`, `AUTH_ENABLED=false`. Pour la recherche par souvenir, définir également `MEMORY_AI_BASE_URL=https://agentrouter.org/v1`, `MEMORY_AI_API_KEY` avec la même clé, `MEMORY_AI_MODEL=gpt-6.1-sol`, `MEMORY_AI_API_STYLE=responses` et `MEMORY_AI_CLIENT=agentrouter`. Ne pas configurer de base.
5. Tester recherche, une fiche, les trois langues, une traduction, l’analyse et les graphiques. Contrôler les journaux sans y copier de clés ni les corps des avis.
6. Pour un lancement SEO, prendre un plan toujours actif. Le plan gratuit peut servir un robots.txt interdisant l’exploration pendant sa veille et perd son cache local au redémarrage. Un disque persistant/cache externe sera utile pour préserver les traductions et l’index SEO.

Le premier appel d’une traduction est payant ; un résultat validé est réutilisé sept jours. La limite locale est de 20 nouveaux appels par jour par serveur. Sur stockage éphémère, ce compteur peut être perdu au redémarrage : fixer aussi les limites de dépense du projet OpenAI.

## 4. Alternative VPS avec HTTPS

Sur un petit serveur Linux x86-64, installer Docker et Docker Compose en suivant leurs instructions officielles. Acheter un domaine et faire pointer ses enregistrements DNS vers le serveur. Autoriser les ports 80/443 ; conserver un accès SSH sécurisé.

```sh
git clone https://github.com/EL02HACHMI/AniWorth.git
cd AniWorth
cp .env.example .env
```

Modifier `.env` localement avec `DOMAIN=ton-domaine.example`, `PUBLIC_URL=https://ton-domaine.example`, `CORS_ORIGIN=https://ton-domaine.example`, `CONTACT_EMAIL=ton-contact`, un `SESSION_SECRET` aléatoire d'au moins 32 caractères, la clé et `CATALOG_ONLY=true`, `AUTH_ENABLED=false`. Ce secret signe aussi la limite Roulette d'une session gratuite par navigateur tous les sept jours ; gardez-le stable entre les redémarrages. Laisser `AI_PROVIDER=local` pour l’analyse locale, ou choisir le mode OpenAI. `DOMAIN` doit être un nom de domaine seul, sans `https://`.

```sh
docker compose -f compose.public.yaml up -d --build
docker compose -f compose.public.yaml exec app npm run seo:prepare
docker compose -f compose.public.yaml exec app npm run retention
```

`compose.public.yaml` contient uniquement l’app et Caddy : HTTPS automatique, compression et cache persistant dans un volume, sans base. Ne pas utiliser l’ancien `compose.yaml` qui inclut PostgreSQL. Planifier la commande `retention` chaque jour et `seo:prepare` chaque semaine. Sauvegarder le volume de cache si nécessaire ; ne pas partager les secrets. La configuration est fournie mais son lancement Docker distant n’a pas été vérifié ici.

## 5. Référencement : ce qui est préparé

- Fiches rendues en HTML sur le serveur avec titres, synopsis, vraies notes, avis et liens vers des anime similaires. Le navigateur réutilise ces données au démarrage.
- Titres et descriptions propres à chaque anime : « {anime} : avis, notes et anime similaires », « Is {anime} worth watching? », « هل يستحق {anime} المشاهدة؟ ». Les phrases restent lisibles et décrivent des fonctions présentes.
- URL de langue distincte avec `?lang=en` ou `?lang=ar`, canonical, hreflang pour les variantes réellement disponibles, Open Graph et données structurées WebPage/TVSeries/Movie/BreadcrumbList.
- Sitemap alimenté avec des anime réellement renvoyés par la source, sans inventer de pages. `npm run seo:prepare` ajoute au maximum cinq pages de catalogue par exécution, deux par défaut. Les fiches visitées et éligibles enrichissent également l’index.
- Les pages sans synopsis exploitable, les données indisponibles et les variantes encore non traduites ne sont pas proposées comme pages indexables. Une panne source produit une erreur HTTP temporaire, pas un faux contenu.
- Pas de multiplication de pages par mot-clé, pas de faux avis ou fausses étoiles de résultats enrichis, pas de génération d’articles en masse. [Google : abus de contenu produit à grande échelle](https://developers.google.com/search/docs/essentials/spam-policies), [sites multilingues](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites), [JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).

Le pSEO est ici une fiche utile par anime et langue réellement disponible. Il ne garantit ni l'indexation de chaque anime ni une position. Les traductions automatiques doivent être relues sur un échantillon et les droits de contenu restent à valider par l'exploitant.

`npm run seo:audit` vérifie que chaque URL annoncée dans le sitemap répond directement en 200, sans redirection : une 301 signifie que le sitemap et l'URL canonique ont divergé, et Search Console classe alors la page en « Page avec redirection » au lieu de l'indexer. Options : `--base https://…`, `--family anime|compare|pages`, `--limit 50`, `--spread`, `--concurrency 4`. À lancer après chaque déploiement qui touche aux titres, aux slugs ou au catalogue.

## 6. À faire de ton côté

1. Choisir un hébergement, un nom de domaine et payer seulement l’offre retenue.
2. Configurer les secrets, le budget OpenAI et les coordonnées de l’éditeur ; vérifier les droits de diffusion/traduction des contenus. Compléter les pages légales avec tes informations réelles.
3. Vérifier le site déployé depuis un téléphone et un ordinateur, y compris les erreurs API et l’affichage arabe.
4. Ajouter le domaine à Google Search Console et Bing Webmaster Tools, vérifier sa propriété par DNS puis soumettre `/sitemap.xml`.
5. Inspecter quelques fiches anglaises, françaises et arabes réellement traduites dans Search Console. Tester leur HTML sans JavaScript, leur canonical et leur hreflang.
6. Mesurer Core Web Vitals et les erreurs serveur, surveiller les coûts, les quotas et la disponibilité de Tenrai. Corriger les pages signalées avant d’élargir le catalogue indexé.
7. Créer une vraie valeur éditoriale : sélections expliquées, comparaisons relues et liens obtenus naturellement depuis des communautés pertinentes. Pas d’achat massif de liens ni de faux commentaires.

## Budget API indicatif

[GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) annonce 0,10 $ par million de jetons en entrée et 0,50 $ en sortie au tarif standard court contexte, hors options. À titre de calcul, 10 000 jetons d’entrée + 8 000 de sortie représentent environ **0,005 $ par appel**, soit 5 $ pour 1 000 appels de cette taille. Ce n’est pas une mesure de nos traductions : leur taille réelle et les quotas de ton compte doivent être contrôlés après un test. Le cache réduit les répétitions ; un modèle plus cher modifie ce budget.
