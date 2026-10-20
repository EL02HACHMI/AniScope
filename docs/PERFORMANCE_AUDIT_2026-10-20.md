# AniWorth — audit des performances et du brief responsive/SEO/Premium

Audit du 20 octobre 2026. Modifications locales ; aucune publication Render ni modification de secrets de production effectuée.

## Référence et périmètre

Les chiffres GTmetrix transmis par le propriétaire concernent **uniquement l’accueil** : performance 80 %, structure 87 %, 5,94 Mo, 57 requêtes, Fully Loaded Time 2,8 s, TTFB 643 ms, FCP 1,7 s, LCP 1,8 s, TBT 0 ms, CLS 0 ; images environ 5,70 Mo. Aucun lien vers un nouveau rapport GTmetrix n’a été utilisé et aucun nouveau score GTmetrix n’est revendiqué.

Le fichier joint demandait également des améliorations responsive, des URL publiques lisibles et des fenêtres Premium. Au démarrage, six fichiers serveur/types étaient déjà modifiés et trois nouveaux modules étaient présents. Ces changements ont été inspectés et complétés, sans réinitialisation du travail existant.

Architecture vérifiée : React 19, React Router, React Query, Vite, Fastify ; pages anime avec HTML SEO et données de démarrage, puis rendu React. `src/pages/DetailPage.tsx` assemble `AnimeHero`, `WatchGuide`, `EditorialAnalysis`, `AudienceCharts`, `ReviewCard`, `AffinityPanel` et les recommandations. L’accès payant est vérifié côté serveur par le mécanisme Stripe existant ; la présence d’un bouton ou d’un paramètre d’URL n’accorde pas cet accès.

## Ressources réellement référencées

Les tailles ci-dessous sont les tailles des **fichiers**, hors en-têtes réseau. Ko désigne 1 000 octets.

| Ressource initiale | Format/dimensions | Octets | Usage constaté |
|---|---|---:|---|
| `public/assets/aniworth-logo-orange.png` | PNG 2172 × 724 | 621 878 | Logo réellement référencé dans l’en-tête et le footer ; affiché à 132–175 px de large |
| `public/assets/aniworth-logo.png` | PNG 2172 × 724 | 646 572 | Ancien fichier, aucune référence active dans les composants examinés |
| `home-adventure.webp` | WebP 1672 × 941 | 164 764 | Premier décor de l’accueil |
| `home-night-city.webp` | WebP 1672 × 941 | 203 480 | Deuxième décor, téléchargé immédiatement auparavant |
| `home-fantasy.webp` | WebP 1672 × 941 | 308 844 | Troisième décor, téléchargé immédiatement auparavant |
| `anime-search-bg.jpg` | JPEG 1672 × 941 | 472 465 | Secours en cas d’échec du premier décor, pas le décor nominal |
| `sora-variable.ttf` | TTF variable, 100–800 | 111 400 | Police latine chargée sur l’accueil |
| `changa-variable.ttf` | TTF variable, 200–800 | 132 140 | Déclarée, chargée seulement lorsqu’utilisée ; l’interface actuelle est en anglais |

Les requêtes réelles confirmaient que le PNG orange était téléchargé, avec environ 623 Ko en incluant ses en-têtes. Le logo est raster : aucune prétendue conversion vectorielle ni SVG embarquant ce PNG n’a été introduite.

Exemples d’affiches réellement observées avant optimisation :

| URL fournisseur | Dimensions décodées | Dimensions affichées | Constat |
|---|---|---|---|
| `https://cdn.myanimelist.net/images/anime/11/39717l.jpg` | 318 × 450 | 174 × 261 | Chargée hors écran sur l’accueil |
| `https://cdn.myanimelist.net/images/anime/5/87048l.jpg` | 422 × 600 | 174 × 261 | Variante plus grande que nécessaire pour la carte |
| `https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx16498-buvcRTBx4NSm.jpg` | 230 × 318 | 174 × 261 | Le nom `medium` dans l’URL ne détermine pas le champ API ni la taille utile |

Une affiche AniList PNG atteignait 180 023 octets transférés et une affiche MAL 139 221 octets. Les tailles, positions et URL complètes sont enregistrées dans les traces locales de mesure, sans recopier les avis ou les auteurs dans ce rapport.

## Optimisations appliquées

- Logo dérivé localement : WebP sans perte après redimensionnement, 360 × 120 / **20 502 octets** et 720 × 240 / **63 428 octets**, `srcset`/`sizes` adaptés. La petite variante économise 96,7 % par rapport au PNG original. Les fichiers sources sont conservés.
- Décors : variantes 960 × 540 et 1672 × 941 en WebP. Adventure : 72 350 / 151 822 octets ; night-city : 82 148 / 188 752 ; fantasy : 130 084 / 295 958. Le premier reste immédiat, haute priorité ; seul le décor suivant est préchargé avant sa transition. Pause, sélection manuelle, visibilité de l’onglet et réduction des animations sont conservées.
- Polices WOFF2 sans retrait de caractères : Sora **49 484 octets**, Changa **54 260**. Les licences OFL restent dans `public/fonts`. `font-display: swap` est conservé. Les fichiers déclarés ne sont pas tous automatiquement téléchargés.
- Les affiches des petites cartes utilisent les variantes **fournies par les API** : champ normal chez Jikan/Tenrai, `medium` chez MAL, `small` chez Kitsu. La variante AniList `large` est conservée pour les cartes afin d’éviter d’agrandir sa miniature de 100 px. Aucune URL CDN n’est réécrite et aucune copie systématique d’images externes n’est créée sur le serveur.
- `DeferredImage` limite les affiches et bannières secondaires de l’accueil à l’approche réelle de la zone visible, marge de 200 px. Les cartes, rails et images restent disponibles au défilement. Les autres cartes gardent le chargement différé natif. L’affiche principale de la fiche et le premier décor ne sont pas différés.
- Dimensions ou ratios réservés sur les médias concernés. Les bannières décoratives des cartes Award utilisent désormais des images différées au lieu de CSS téléchargeant immédiatement les fonds.
- Les dérivés locaux et polices importés passent par les noms avec empreinte de Vite. La reconstruction des dérivés est décrite dans `scripts/optimize-assets.py` ; les fichiers générés sont disponibles sans Python lors du build Node.

## Réseau, cache et serveur

- Avant : ressources publiques locales observées avec `Cache-Control: public, max-age=0`, sans compression sur le serveur local.
- Après : JS/CSS/images/polices à empreinte, `public, max-age=31536000, immutable` ; fichiers publics sans empreinte, une heure ; HTML général, `no-cache` ; HTML anime public, 60 s navigateur/300 s cache partagé ; données publiques autorisées, 30 s navigateur/60 s cache partagé.
- Statut Premium, facturation, requêtes personnelles, générations et erreurs API : `private, no-store`. Aucun cache public n’est appliqué aux réponses payantes/personnelles. Un test vérifie ces politiques.
- Plugin officiel `@fastify/compress` compatible Fastify 5, gzip/deflate au-delà de 1 Ko, sans décompression entrante qui modifierait le traitement des webhooks Stripe. Les routes HTML sont explicitement enregistrées : un simple handler 404 n’hérite pas des hooks `onRoute` de compression.
- Aucun nouveau cache applicatif de données sans expiration. Les caches fournisseurs et snapshots existaient déjà. La résolution normale des nouvelles URL ne lit plus le fichier SEO pour chaque carte.
- L’ancienne URL anime résout le titre et redirige avant de demander les avis/recommandations. Les données de démarrage ne sont plus dupliquées sous l’identifiant fournisseur et le slug.
- `Server-Timing` distingue temps du handler, durée cumulée des HTTP externes et attente cumulée des files fournisseurs. Les durées cumulées de requêtes parallèles **ne s’additionnent pas** pour reconstituer le temps mural.
- Dans le mode public testé, `CATALOG_ONLY=true`, comptes désactivés : les parcours mesurés ne font pas de requêtes SQL. Aucun gain de latence de base de données n’est revendiqué et aucune mesure de DB active n’a été inventée.
- Le 643 ms GTmetrix ne permet pas, seul, d’accuser le backend ou un démarrage à froid. L’accueil HTML local ne fait pas d’appel fournisseur ; ses quatre rails appellent ensuite les API. Les limites de débit et files des fournisseurs restent nécessaires et n’ont pas été contournées.
- Le domaine public existant a été réellement consulté : HTTP 200, **HTTP/2 négocié dans Chromium**, compression **Brotli**, Cloudflare devant Render. HTTP/3 est annoncé par `Alt-Svc` ; sa négociation effective n’a pas été démontrée. Le serveur Node local utilise HTTP/1.1. Aucune refonte du transport/TLS n’est nécessaire pour ces optimisations.
- JavaScript initial : environ 417,3 Ko avant, 419,6 Ko après, environ 136,3 Ko gzip. Pas de refonte agressive du JS : le TBT initial GTmetrix était nul. Les gains recherchés viennent des images, des polices, de la compression et des requêtes secondaires.

## Responsive, URL et Premium

- En-tête ajusté à 320/360 px, contraste des menus corrigé. Le verdict mobile occupe toute la largeur utile, au lieu d’être placé dans la colonne étroite de l’affiche.
- Le contenu principal réserve la hauteur du premier viewport pendant le chargement des routes. La trace initiale de recherche identifiait le footer, affiché temporairement en haut puis déplacé, comme principal responsable des déplacements de mise en page.
- `slugifyTitle` centralisé : accents normalisés, séparateurs propres, caractères non latins conservés, repli déterministe si le titre est vide après normalisation.
- Un suffixe stable garantit la désambiguïsation et la résolution après redéploiement, même sans index disque : `/anime/one-punch-man-30276`. Les identifiants fournisseur restent dans les API, modèles et relations. Les identifiants AniList/Kitsu sans MAL utilisent un suffixe de namespace discret.
- Liens de recherche, cartes, recommandations, roulette et recherche par souvenir mis à jour ; canonical, Open Graph, bootstrap, sitemap et redirections serveur suivent cette stratégie. Un mauvais titre avec une clé valide redirige vers le véritable titre ; un anime absent renvoie 404 ; une panne fournisseur reste une erreur de service.
- Limite conservée : une URL fondée sur une identité MAL nécessite une source MAL activée (Tenrai/Jikan/MAL). Les anciens slugs sans suffixe ne sont résolus que s’ils sont présents dans l’index vérifié ; aucune recherche approximative par titre ne décide de l’identité.
- Les fonctionnalités payantes verrouillées s’ouvrent à la demande dans un dialogue natif, rendu hors du flux de lecture. Feuille sur petit écran, animation courte, réduction des animations, fermeture, Escape et retour du focus. Un ancien style global de `dialog` a été isolé pour ne pas déplacer cette fenêtre.
- Le verdict public et les graphiques restent gratuits. La vérification Stripe existante côté serveur, les dons et Checkout sont conservés. Aucun prix nouveau, clé, abonnement fictif ou droit Premium visuel n’a été ajouté. Aucun vrai paiement n’a été exécuté.

## Mesures locales avant/après

Mesures Chromium locales, cache navigateur froid, DPR 1, réseau 10 Mbit/s descendant / 5 montant, latence 40 ms, CPU ×1 desktop / ×4 mobile, viewport de 900 px de haut. Fenêtre : chargement + 5 secondes. Vrais appels externes, sans interception. Médiane de trois visites pour l’accueil ; une visite pour chaque autre page. Les caches serveur restent partagés. Mo = 1 000 000 octets.

| Page / largeur | Total Mo avant → après | Images Mo avant → après | Requêtes | FCP ms | LCP ms | TTFB ms | CLS observé | Blocage observé ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Accueil / 1440 | 3.255 → 0.450 | 2.551 → 0.175 | 35 → 11 | 864 → 744 | 900 → 852 | 3 → 15 | 0.0006 → 0.0005 | 0 → 20 |
| Fiche One-Punch Man / 1440 | 2.654 → 0.597 | 0.801 → 0.071 | 13 → 12 | 7320 → 4196 | 7320 → 4744 | 3881 → 2905 | 0.0000 → 0.0045 | 121 → 68 |
| Recherche / 1440 | 4.604 → 1.247 | 3.962 → 1.025 | 29 → 29 | 680 → 608 | 988 → 908 | 1 → 7 | 0.1805 → 0.0006 | 0 → 0 |
| Accueil / 390 | 2.785 → 0.371 | 1.992 → 0.096 | 25 → 11 | 1280 → 3268 | 1444 → 4724 | 2 → 6 | 0.0007 → 0.0002 | 391 → 5732 |
| Fiche One-Punch Man / 390 | 2.654 → 0.597 | 0.801 → 0.071 | 13 → 12 | 784 → 2116 | 3584 → 6612 | 38 → 90 | 0.0137 → 0.0000 | 741 → 4874 |
| Recherche / 390 | 4.604 → 1.221 | 3.962 → 0.999 | 29 → 29 | 1036 → 2400 | 1276 → 3292 | 2 → 5 | 0.3723 → 0.0000 | 36 → 918 |

**Gain de poids initial à l’accueil : −86,2 % desktop et −86,7 % mobile ; images −93,1 % et −95,2 %.** Le nombre de requêtes initiales passe de 35 à 11 sur desktop et de 25 à 11 sur mobile. Cela mesure le premier affichage : les décors suivants et les affiches se téléchargent ensuite à la transition ou au défilement. Ce n’est pas le poids cumulé après une longue session ni le Fully Loaded Time GTmetrix.

**Régression mobile non résolue :** le dernier lot complet (`verified`) mesure un LCP médian de 4 724 ms contre 1 444 ms avant. Une confirmation indépendante de trois visites (`mobile-confirmation`), sans tests concurrents, donne 4 184 / 4 944 / 4 208 ms, médiane 4 208 ms. Le poids reste environ 0,37 Mo, mais ce ralentissement ne peut pas être écarté comme simple bruit. Les lots intermédiaires donnaient parfois de meilleurs temps ; ils sont conservés dans le fichier de mesures et ne remplacent pas le dernier lot.

Le blocage observé est la somme des portions de tâches longues au-delà de 50 ms après le FCP dans cette fenêtre ; **ce n’est pas le TBT Lighthouse**. Aucun nouveau TBT certifié n’est disponible. Le CLS est une observation de laboratoire, pas le résultat CrUX d’une session complète. Les délais d’API, les caches partagés et la charge Windows ne sont pas totalement contrôlés ; la première mesure avant coexistait avec des tests unitaires. Les pages fiche/recherche n’ont qu’un échantillon : leur latence ne permet pas de conclure statistiquement.

La correction du focus Premium après le lot `verified` ne touche pas le parcours initial fermé ; le lot de confirmation utilise le build final. Aucun nouveau score GTmetrix n’a été calculé. Les TTFB locaux loopback ne sont pas comparables aux 643 ms sur le domaine public.

Les résultats scalaires de tous les lots sont conservés dans `docs/PERFORMANCE_MEASUREMENTS_2026-10-20.json`. Traces réseau et captures locales : `.local/performance/<lot>/results.json` et `.png` (répertoire ignoré par Git).

## Vérifications et preuves

- **Build final : réussi**, incluant TypeScript, Vite et compilation serveur (`.local/perf-final-focus-build.log`). ESLint final réussi (`.local/perf-final-focus-lint.log`).
- **Tests unitaires/intégration simulée : 143 réussis, 6 ignorés** sur 149. Les six tests DB nécessitent un service DB ; aucune validation DB active n’est revendiquée (`.local/perf-release-unit.log`). Tests supplémentaires : slugs et collisions, politiques de cache, compression, Server-Timing. Les clients fournisseurs/Stripe/IA y sont simulés selon les tests.
- **HTML SEO avec fournisseurs simulés : réussi** : redirections 301 legacy et mauvais slug, canonical, JSON-LD, bootstrap, vrai 404, robots/sitemap (`.local/perf-final-verified-html.log`).
- **Smoke du serveur compilé : réussi** : frontend, API docs, santé/readiness, sitemap/robots, métadonnées et 404 (`.local/perf-complete-smoke.log`).
- **Navigateur avec fixtures :** 32 cas réussis dans le dernier passage complet ; un nouveau cas avait échoué sur une mesure prise pendant l’animation du dialogue. Après attente de la fin de l’animation, ce cas ciblé passe aux sept largeurs (`.local/perf-responsive-fixture.log`). Aucun résultat de fixture n’est présenté comme un appel fournisseur réel.
- **Navigateur avec vraies API : 21 contrôles responsive réussis**, accueil/recherche/fiche × 320, 360, 390, 430, 768, 1024, 1440 px ; aucun débordement horizontal ni erreur JavaScript. Sur fiche : titre, verdict pleine largeur mobile, graphiques présents, dialogue Premium dans le viewport, focus confiné pour huit Tab, Escape/fermeture/réouverture et retour du focus. Le test a révélé un vrai défaut de focus ; un cycle explicite a été ajouté et le contrôle réel a ensuite réussi (`.local/perf-live-verified-responsive.log`).
- Les réponses API de ce parcours réel (configuration, recherches, statut d’accès et watch-guide de repli) sont HTTP 200, sans mocks. Cela ne prouve pas une génération IA payante. Les avis/catalogues de la fiche sont chargés par le rendu serveur à partir des sources activées.
- **Inspection visuelle réelle :** captures fiche 390 px et Premium 320 px examinées ; verdict lisible, logo net, contrôles accessibles, dialogue adapté au viewport. La provenance est visible dans la fiche : « MyAnimeList via Tenrai », « Kitsu » et leurs effectifs, pas seulement dans le JSON. Captures `.local/performance/responsive/`.
- Les cas de quota/indisponibilité/données absentes sont exercés par les tests simulés existants, sans provoquer de quota ni de paiement réel. Aucun accès fournisseur supplémentaire, contournement ou import d’avis Anime Slayer n’a été activé.
- `git diff --check` : pas d’erreur d’espacement ; avertissements Windows LF/CRLF seulement.

## Publication et limites

**Verdict : BLOCKED pour valider une amélioration de performance mobile sans régression.** Les gains de poids, cache, compression, URL et responsive sont vérifiés. Le dernier lot et sa confirmation montrent toutefois une hausse du LCP et des tâches longues sur mobile. Un profil CPU supplémentaire a été enregistré dans `.local/performance/mobile-profile.json` : il ne permet pas d’attribuer de façon vérifiable le ralentissement à une unique fonction applicative. Aucune réécriture backend ou suppression de fonctionnalité n’est donc justifiée par cette trace seule.

Le déploiement de cette branche comme « optimisation validée sur mobile » est donc déconseillé tant que la cause n’est pas isolée et corrigée. Un build vert ne lève pas ce blocage.

Les tests payants IA/Stripe et les six tests DB restent séparément non exécutés avec leurs services réels. L’édition anglaise existante n’a pas reçu une traduction complète dans cet audit. L’activation des fournisseurs, prix Stripe, secrets et règles de conservation n’ont pas été modifiés. Aucun push ni déploiement n’a été effectué pour cet audit.

Pour reproduire : installer les dépendances avec `npm ci`, exécuter `npm run build`, démarrer le serveur compilé sur un port isolé et définir `PERF_URL`/`PERF_LABEL` avant `npx tsx scripts/measure-performance.ts`. Lancer `scripts/check-responsive-live.ts` séparément pour éviter la concurrence entre navigateurs de mesure et tests.

Les mesures de performance utilisent un serveur compilé en configuration production HTTPS simulée sur loopback HTTP ; les POST de verdict y sont refusés par la vérification Origin, comme avant. Elles ne prouvent donc pas une génération IA réussie. Les vérifications interactives réelles utilisent ensuite le même build avec des URL/origines de développement loopback cohérentes, IA externe désactivée, et les vrais catalogues/avis. Les tests unitaires/E2E simulent séparément Stripe, l’IA et les pannes ; ils ne prouvent pas des paiements ou générations payantes réels.

Après publication : relancer GTmetrix sur **la même URL d’accueil, même localisation et mêmes paramètres**, puis mesurer séparément fiche/recherche et mobile. Vérifier les empreintes, cache, compression, 301/canonical, images, modales et état Premium sur le domaine réel. La configuration Render existante reste en place ; aucune variable d’environnement de production n’a été modifiée par cet audit.

Références techniques : [chargement différé et images LCP](https://web.dev/articles/browser-level-image-lazy-loading), [Cache-Control](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control), [compression Fastify officielle](https://github.com/fastify/fastify-compress). Ces recommandations ne constituent pas un nouveau résultat GTmetrix.
