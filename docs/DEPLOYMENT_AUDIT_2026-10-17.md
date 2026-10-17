# AniWorth — audit de non-régression et de préparation au déploiement

Date : **17 octobre 2026**, fuseau Europe/Paris. Verdict : **`BLOCKED`**.

Le catalogue, les avis et les graphiques répondent sur les services locaux vérifiés. La compilation et les tests avec PostgreSQL passent. La version actuelle ne satisfait cependant pas les contrôles de publication : suite navigateur en échec, contrôle de production en échec, quota partagé derrière le proxy et métadonnées de provenance partiellement invisibles. Un résultat de compilation ne suffit donc pas à déclarer cette version prête.

Cet audit n’ajoute ni fonctionnalité ni correctif produit. Aucun fournisseur ou droit d’accès n’a été activé, aucun appel IA payant effectué, aucune publication distante réalisée. Les seuls ajouts sont ce rapport, ses preuves et des scripts/journaux locaux ignorés par Git.

## Version effectivement examinée

- HEAD : `1580e1450d2475fd67a724408048ae4184e10083`.
- État initial : **38 fichiers suivis modifiés**, **12 nouveaux fichiers non suivis**, aucun changement indexé. Le diff suivi représente **1 134 insertions et 920 suppressions** ; ces nombres excluent les nouveaux fichiers.
- Les 50 fichiers concernés sont identifiés avec leur SHA-256 dans les [preuves consolidées](D:/SN/aniscope/docs/DEPLOYMENT_AUDIT_2026-10-17.json). Le contrôle final compare leurs contenus à la capture initiale et recherche toute autre modification produit.
- Le commit HEAD et une éventuelle CI verte de ce commit ne représentent pas cet arbre de travail non commité.

| Modifications réellement présentes | Emplacement principal |
| --- | --- |
| Recomposition de la fiche en composants, avis développables, graphiques et styles | `src/pages/DetailPage.tsx`, nouveaux fichiers `src/detail/` |
| Résultat éditorial replié par défaut | `src/EditorialAnalysis.tsx` |
| Passage à l’anglais seul, suppression de la préférence de langue mémorisée | `src/i18n.ts`, `server/localization.ts`, tests de langue |
| Recherche par souvenir et suggestions d’accueil | nouveaux `server/memory-search.ts`, `src/HomeDiscovery.tsx`, `src/pages/MemorySearchPage.tsx`, schéma et tests associés |
| Métadonnées de provenance des fournisseurs | `src/shared/types.ts`, adaptateurs AniList, Jikan/Tenrai et MAL |
| Nouveaux codes d’erreur IA, ajustements du catalogue, des tests et de la documentation | `server/openai-json.ts`, `server/catalog.ts`, `tests/`, `docs/API.md` |

Les limites de proxy et le préchargement SEO obligatoire sur Render sont des risques déjà présents dans la configuration, pas de nouvelles modifications attribuées à ce diff.

## Vérifications exécutées

| Contrôle | Nature exacte | Résultat |
| --- | --- | --- |
| TypeScript et ESLint | Analyse statique de l’arbre courant | **PASS** |
| Tests Vitest sans base | Fixtures, mocks et injection HTTP Fastify | **67 réussis, 6 ignorés** |
| `npm run test:db` | PostgreSQL temporaire réel sur `127.0.0.1:55432`, migration réelle ; fournisseurs et IA simulés dans les tests | **73/73 réussis**, une migration appliquée |
| `npm run build` | Compilation réelle client Vite et serveur TypeScript | **PASS** |
| `npm run test:html` | HTML de production et injection Fastify sur fixtures ; aucun socket fournisseur | **PASS** |
| `npm run test:e2e:offline` | Chromium réel, réponses HTTP entièrement interceptées | **9 réussis, 12 échoués / 21** |
| Tests d’erreurs propres à cet audit | Injection Fastify et `fetch` simulé, sans appel externe | **6 réussis, 2 échoués / 8** |
| Affichage des états d’erreur | Chromium réel, quatre réponses API interceptées | **4/4 états affichés** ; deux problèmes de message/contrat confirmés |
| `npm run test:production` | Serveur en mode production et véritables sockets HTTP locaux | **FAIL**, métadonnées arabes attendues mais anglais reçu |
| Garde-fous de configuration | Quatre imports isolés, sans vrai `.env`, clé ni réseau | **4/4 réussis** |
| Compose public | Validation syntaxique avec `.env.example` et domaine fictif `audit.example.invalid` | **PASS** ; aucun conteneur lancé |
| Docker Linux | Disponibilité du moteur local | **NON VÉRIFIABLE** : moteur Docker indisponible |
| Parcours réel local | API sur `:3001`, Chromium sur `:5173`, sans interception | **PASS** pour fiche, avis, statistiques et analyse locale ; régression d’ancres reproduite |

Les 73 tests avec base incluent les 67 tests précédents : il ne faut pas additionner ces deux nombres. Les six tests auparavant ignorés ont bien été exécutés avec PostgreSQL. La base temporaire est distincte du serveur public, configuré sans authentification et sans base obligatoire.

Le contrôle de production a validé `/`, `/discover`, `/about`, la documentation API, `/health`, `/health/ready`, `/robots.txt`, `/sitemap.xml` et les premières métadonnées anglaises avant l’assertion de langue. L’arrêt du runner Windows a ensuite produit une assertion libuv ; cela ne prouve pas un crash du serveur en exploitation et les contrôles suivants n’ont pas été exécutés.

Les 12 échecs E2E ne prouvent pas 12 pannes indépendantes : plusieurs sélecteurs attendent encore le français ou l’arabe. Ils rendent néanmoins la suite de non-régression inutilisable comme validation de publication dans son état actuel.

## Appels réellement exécutés et données réellement récupérées

| Méthode et ressource | Résultat observé |
| --- | --- |
| `GET https://api.tenrai.org/v1/anime/11061` | **200**, fiche `Hunter x Hunter (2011)` et note reçues, sans authentification |
| `GET https://api.tenrai.org/v1/anime/11061/reviews?page=1&spoilers=false&preliminary=false&sort=most_helpful` | **200**, **20 avis** ; champs `review`, `date`, `score`, `tags`, `user`, lien d’avis MyAnimeList observés |
| `GET /api/v1/providers/status` sur le serveur local | **200**, Tenrai actif et disponible ; AniList, MAL direct et Jikan inactifs |
| `GET /api/v1/search?q=ATTACK%20ON%20TITAN&page=1&limit=12&sort=popular` | **200**, 12 résultats dont les trois premières saisons, page suivante disponible |
| `GET /api/v1/anime/tenrai:11061`, `/reviews?page=1`, `/statistics` | **200** pour chaque ressource ; 20 avis sur la première page |
| `GET /health/ready` et `/api/v1/config` | **200**, santé prête, base non requise, authentification désactivée |
| `POST /api/v1/anime/tenrai:11061/editorial` depuis le navigateur | **200**, mode **`extractive`**, modèle **`local:extractive`**, échantillon de 20 avis |

Les appels locaux peuvent employer le cache du serveur. Les deux appels directs Tenrai ci-dessus établissent séparément qu’une réponse externe a réellement été obtenue. Les preuves ne conservent ni texte intégral d’avis ni identifiants d’auteurs. Le premier script de sonde a nécessité une correction du lecteur de réponse et de l’URL de recherche locale ; sa sortie initiale est conservée séparément et n’est pas utilisée comme résultat fonctionnel.

**Aucune génération OpenAI distante n’a été exécutée dans cet audit.** La présence d’une clé dans la configuration ne confirme ni son crédit ni sa validité actuelle. L’analyse locale testée sélectionne des extraits et annonce ses limites ; elle ne valide pas le parcours de rédaction par modèle distant.

L’accès technique à Tenrai n’établit pas une autorisation de republication de textes tiers. Les droits contractuels de réutilisation restent à confirmer séparément. Aucun import Anime Slayer ni nouveau fournisseur d’avis arabes n’a été testé ou activé.

## Provenance et fidélité des graphiques dans l’interface

Ces constats viennent du DOM et d’une capture Chromium, pas seulement des réponses JSON.

| Information | API | Affichage constaté |
| --- | --- | --- |
| Nom de source | `tenrai` | **Oui**, « MyAnimeList via Tenrai » |
| Lien vers l’avis original | URL MyAnimeList | **Oui**, six liens sur les avis initialement affichés |
| Date de publication d’un avis | `publishedAt` | **Oui**, correspondance avec un avis reçu |
| Date de collecte du catalogue/des avis | `provenance.collectedAt` / `collectedAt` | **Non affichée** sur la fiche/les cartes vérifiées |
| Date de mise à jour de la source indisponible | `sourceUpdatedAt:null`, `sourceUpdatedAtAvailable:false` | **Absence non expliquée à l’écran** |
| Date de collecte propre à la note | Champ optionnel prévu | **Non renseignée** dans la note Tenrai observée |
| Modèle éditorial exact | `local:extractive` | **Non affiché**, y compris après ouverture de la méthode |
| Date de l’analyse et limites | `analyzedAt`, raisons de prudence | **Oui**, après ouverture des détails |
| Échantillon et origine des catégories | 20 avis, 20 catégories source, 0 IA | **Oui** dans le graphique déplié, avec avertissement de première page |

Les dix lignes du tableau accessible de l’histogramme correspondent exactement aux dix valeurs de l’API : **2 018 862 votes** au total. Le graphique des avis affiche **13 favorables (65 %), 2 partagés (10 %), 5 défavorables (25 %)**, soit 20 avis. Le texte distingue bien notes et recommandations, indique la première page et attribue les catégories à la source. Ce résultat porte sur cet échantillon à cet instant, pas sur tous les avis ni tous les anime.

Une citation éditoriale dépliée commence bien par le texte d’un avis reçu et conserve un lien source. Aucun débordement horizontal n’a été observé aux largeurs **320, 390, 768, 1 024, 1 440 et 1 920 px**, et aucune erreur JavaScript n’a été capturée dans ce parcours.

## Défauts justifiant le blocage

### P1 — Quota commun à tous les visiteurs derrière le proxy

[server/app.ts:93](D:/SN/aniscope/server/app.ts:93) conserve `trustProxy:false` et applique une limite globale de 100 requêtes/minute. [Caddyfile:3](D:/SN/aniscope/Caddyfile:3) place le backend derrière un proxy. Une reproduction par injection a envoyé 101 adresses `X-Forwarded-For` distinctes avec la même adresse de connexion proxy : la 101e requête **`/health` renvoie 429**.

Risque : les visiteurs partagent le compteur et les sondes de santé peuvent être refusées. Ce test est une simulation déterministe du proxy, pas une charge réellement envoyée à 101 clients. Avant publication : définir les seuls proxies fiables et vérifier l’isolation des compteurs ainsi que l’exemption des sondes. La [documentation Fastify](https://fastify.dev/docs/latest/Reference/Server/#trustproxy) décrit la confiance accordée aux en-têtes ; les [sondes Render](https://render.com/docs/health-checks) nécessitent une réponse de santé valide.

### P1 — Contrat multilingue et contrôles de publication incohérents

[src/i18n.ts:4](D:/SN/aniscope/src/i18n.ts:4) n’accepte plus que `en`, force LTR et supprime l’ancienne préférence. Le serveur force également l’anglais. Plusieurs tests E2E et [smoke-production.ts:66](D:/SN/aniscope/scripts/smoke-production.ts:66) attendent toujours FR/AR. Le contrôle réel reçoit `Content-Language: en` pour la variante arabe.

Les demandes antérieures comprenaient français, anglais et arabe. Le diff retire cette capacité ; cet audit ne constitue pas une validation de ce changement de périmètre. Avant publication : réconcilier le produit attendu et les tests, puis obtenir une suite verte sans simplement supprimer les assertions nécessaires.

### P2 — Graphiques masqués après analyse, liens conservés

Le navigateur compte `#charts=1` et `#editorial-debate=1` avant analyse. Après le résultat replié : **0 et 0**, tandis que le lien de navigation vers `#charts` reste présent. Après ouverture de l’explication : **1 et 1**. Le comportement vient de [EditorialAnalysis.tsx:432](D:/SN/aniscope/src/EditorialAnalysis.tsx:432) et de la navigation de [DetailPage.tsx:117](D:/SN/aniscope/src/pages/DetailPage.tsx:117).

Avant publication : rendre les destinations de navigation utilisables dans les états réellement accessibles. Aucune correction n’a été appliquée pendant cet audit.

### P2 — Provenance incomplète et date de collecte trompeuse en cache

Les champs ajoutés sont partiellement invisibles, comme détaillé ci-dessus. De plus, [jikan/index.ts:140](D:/SN/aniscope/src/providers/jikan/index.ts:140) crée `collectedAt` au moment du mapping alors que la réponse amont peut venir du cache. Une reproduction isolée avec `fetch` simulé confirme **un seul appel amont pour deux lectures, mais deux dates de collecte différentes**. Cette date ne prouve donc pas la fraîcheur réseau.

Avant publication : rattacher la date à la récupération effective et rendre visibles les informations de provenance promises, y compris les métadonnées indisponibles et le modèle exact.

### P2 — Erreur de crédit IA transformée en limite HTTP générique

Avec un amont simulé en 429, `openAIJSON` produit bien `AI_QUOTA`. Le gestionnaire [server/app.ts:182](D:/SN/aniscope/server/app.ts:182) remplace ensuite tout code 429 par **`RATE_LIMIT`**. L’appel éditorial public renvoie 429 avec ce mauvais code ; la branche UI propre au crédit épuisé ne peut pas être sélectionnée.

Avant publication : conserver la distinction entre limite de l’application, budget local et quota du fournisseur. Il s’agit d’un test simulé, sans consommation de crédit ni preuve sur l’état du compte OpenAI actuel.

## Autres avertissements

- **Validation des suggestions d’accueil incohérente.** [HomeDiscovery.tsx:91](D:/SN/aniscope/src/HomeDiscovery.tsx:91) autorise 1–1 000 caractères ; le [schéma serveur](D:/SN/aniscope/src/shared/memory-search.ts:6) exige 10–800. Une saisie acceptée visuellement peut donc être refusée en 400 puis présentée comme une indisponibilité. Constat statique, pas test utilisateur réel.
- **Périmètre de recherche par souvenir invisible.** [server/memory-search.ts:73](D:/SN/aniscope/server/memory-search.ts:73) charge quatre pages populaires, au plus 96 titres avec Tenrai. `catalogueSize` n’est pas affiché. Les tests de cette recherche utilisent des vecteurs simulés : la qualité du vrai modèle n’est pas établie par eux.
- **Déploiement Render dépendant du fournisseur pendant le build.** [render.yaml:7](D:/SN/aniscope/render.yaml:7) impose `seo:prepare` ; [prepare-seo.ts:7](D:/SN/aniscope/scripts/prepare-seo.ts:7) laisse remonter une panne catalogue. La compilation locale réussie ne valide pas toute cette commande de déploiement. Risque établi par lecture du code, aucune panne externe provoquée.
- **Plafonds IA non durables.** Compteur IA en mémoire ; cache/compteur de traduction dans `.local`. Ils peuvent être réinitialisés par un redémarrage. Le [stockage éphémère Render Free](https://render.com/docs/free) ne fournit pas de persistance ; ces compteurs ne garantissent pas seuls un plafond financier durable.
- **Attribution de la troncature.** [ReviewCard.tsx:91](D:/SN/aniscope/src/detail/ReviewCard.tsx:91) annonce un extrait fourni par la source alors que l’adaptateur Tenrai coupe lui-même certains textes à 800 caractères.
- **Message de panne trop affirmatif.** Pour `SOURCE_REVIEWS_UNAVAILABLE`, l’interface annonce « Source reviews remain accessible ». L’accès aux avis n’est pourtant pas garanti par cette erreur ; le message doit rester cohérent avec l’indisponibilité signalée.

## Configuration de production : validé et restant à vérifier

La configuration locale observée est **development**, hôte `127.0.0.1`, URL et CORS `http://localhost:5173`, `CATALOG_ONLY=true`, `AUTH_ENABLED=false`, IA locale. Ce n’est pas une configuration distante de production ; le domaine public et le contact ne sont pas renseignés localement.

Quatre garde-fous isolés passent : rejet de `PUBLIC_URL` HTTP, rejet de CORS HTTP, acceptation d’origines HTTPS identiques sans clé IA, rejet d’une authentification activée sans base/secret adéquats. Cela vérifie les règles du module de configuration, pas un certificat TLS ou un service hébergé.

Les fichiers de configuration excluent les secrets de Git et de Docker ; l’image prévoit un utilisateur non privilégié et Compose n’expose pas directement le backend. Le contrôle de publication recherche la clé locale et des motifs de secrets dans les fichiers candidats et le bundle client ; ses résultats sont enregistrés dans les preuves. Ce contrôle borné n’est pas un audit de sécurité complet.

Restent non validés : construction et exécution Linux/Docker, domaine et TLS publics, configuration finale de l’hébergeur, génération distante OpenAI, crédit actuel du compte, persistance après redémarrage, navigateurs autres que Chromium et fonctionnement de l’ensemble du catalogue. Aucun déploiement distant n’a été effectué.

## Erreurs et données manquantes

Tests d’injection, sans réseau fournisseur :

| Situation simulée | Résultat |
| --- | --- |
| IA amont 401 ou 403 | `AI_AUTH`, HTTP applicatif 502 |
| IA amont 503 | `AI_PROVIDER_ERROR`, HTTP applicatif 502 |
| IA amont 429 | `AI_QUOTA` dans le client serveur, mais `RATE_LIMIT` en sortie de l’API publique : **défaut** |
| Sortie IA incomplète | `AI_INVALID_OUTPUT` |
| Avis inaccessibles | **503**, `SOURCE_REVIEWS_UNAVAILABLE` |
| Liste d’avis vide | **200**, mode `insufficient`, verdict `limited`, durée totale `null` |
| 101 visiteurs transmis par le même proxy | `/health` en **429** : **défaut** |

Quatre états ont aussi été vérifiés dans Chromium avec API interceptée, sans erreur JavaScript :

| Réponse simulée au client | Message effectivement visible |
| --- | --- |
| `429 RATE_LIMIT` | « The analysis limit has been reached… » |
| `429 AI_QUOTA` | « The AI provider quota or credit is exhausted… » |
| `503 SOURCE_REVIEWS_UNAVAILABLE` | « Analysis is temporarily unavailable. Source reviews remain accessible. » |
| `200 insufficient` | « Not enough evidence for a verdict » |

Les quatre assertions de rendu passent ; cela confirme le comportement, pas la justesse de chaque message. Le quota spécifique fonctionne avec une réponse `AI_QUOTA` fabriquée, mais le handler réel testé par injection l’efface. Le message d’indisponibilité promet un accès aux avis non garanti. Ces résultats figurent dans `uiErrors` des preuves consolidées et ne doivent pas être confondus avec un quota ou une panne réellement rencontrés chez un fournisseur.

## Conditions de levée du verdict

1. Corriger et reproduire avec succès l’isolation des quotas derrière le proxy et les réponses de santé.
2. Résoudre le contrat de langue et les régressions du diff ; obtenir des contrôles navigateur et production cohérents et verts.
3. Afficher une provenance complète et exacte ; vérifier les dates avec et sans cache.
4. Conserver des liens de navigation fonctionnels après analyse et distinguer les erreurs de quota.
5. Valider la configuration finale et un vrai démarrage de production avec domaine/TLS ; tester le parcours IA distant uniquement si ce mode est retenu.

Les scripts reproductibles et journaux détaillés sont dans `D:/SN/aniscope/.local/audit-2026-10-17/`. Les [preuves JSON consolidées](D:/SN/aniscope/docs/DEPLOYMENT_AUDIT_2026-10-17.json) contiennent les résultats, requêtes, horodatages et empreintes sans clé ni texte personnel d’avis. **Aucun de ces points n’est déclaré corrigé par cet audit.**
