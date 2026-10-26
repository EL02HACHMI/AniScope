> Historique de la version avec comptes. La nouvelle édition publique retire les comptes/favoris et ajoute les traductions/SEO. Voir [PUBLICATION_GUIDE.md](PUBLICATION_GUIDE.md) et [PUBLIC_UPDATE_STATUS.md](PUBLIC_UPDATE_STATUS.md).

# Contrat REST AniWorth v1

Base `/api/v1`. Documentation OpenAPI interactive `/api/docs/` et JSON `/api/docs/json`. Toutes les écritures nécessitent `Origin` strictement égal à CORS_ORIGIN et un corps JSON lorsqu’un corps est requis. Les sessions utilisent le cookie HttpOnly `session` ; ne pas le placer dans localStorage. Réponses d’erreur : `{ "error": { "code": "INVALID_INPUT", "message": "…" } }`.

## Lecture publique

| Route GET                    | Entrées                                                                                            | Sortie                                                                                                                                               |
| ---------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/config`                    | aucune                                                                                             | authEnabled, aiEnabled, memoryAiEnabled, affiliate, genres, contactEmail public                                                                      |
| `/providers/status`          | aucune                                                                                             | état configuré/dernier succès/dernière erreur et capacités de chaque source                                                                          |
| `/search`                    | q ≤100 caractères, page 1–100, limit 1–24, sort popular/score/title, genre, year 1900–2100, format | items Anime[], page, hasNextPage, warnings                                                                                                           |
| `/memory-search`             | POST `{description:10–800 caractères, language:en, mode:memory/story}` avec Origin autorisée     | Endpoint utilisé par les outils flottants « By memory » et « Your next story » ; réponse locale immédiate            |
| `/memory-search/refine`      | POST même corps que `/memory-search`                                                               | même forme ; `method` ai-assisted lorsque le modèle est configuré, sinon repli local avec warning                                                    |
| `/events/outbound`           | POST `{provider:amazon/crunchyroll, animeId, language, placement}` avec Origin autorisée             | `{ok:true}` ; événement structuré dans les logs, sans IP, cookie ni texte de recherche                                                               |
| `/discover/community`        | mode controversial/underrated                                                                      | items Anime[], criteria, warnings ; seuil minimum 20 avis                                                                                            |
| `/anime/:id`                 | `anilist:123` ou `myanimelist:123`                                                                 | Anime, notes séparées, variantes, provenance, warnings                                                                                               |
| `/anime/:id/scores`          | id source                                                                                          | items Score[] ; value et scale restent indépendants                                                                                                  |
| `/anime/:id/reviews`         | page 1–100, sentiment all/positive/mixed/negative/unclassified, sort recent/highest/lowest         | items Review[], page, hasNextPage, coverage, warnings, filterScope                                                                                   |
| `/anime/:id/statistics`      | id source                                                                                          | sampleSize, classified, counts, percentages, mean, deviation, controversy nullable, ratedSample, distribution source réelle                          |
| `/anime/:id/summary`         | id source                                                                                          | summary, positive/negative/themes/disagreements avec reviewIds, classifications, model/version, analyzedAt, sampleSize, sources, statistics, reviews |
| `/anime/:id/recommendations` | id source                                                                                          | items {anime,reason}[]                                                                                                                               |
| `/anime/:id/community-analysis` | id source                                                                                       | `{status:"ready",report}` ou `{status:"not_prepared",report:null}` ; lecture seule, aucune génération                                                |

Les filtres d’avis et tris portent sur la page reçue de chaque source. Après une analyse terminée, les classifications en mémoire s’appliquent uniquement aux mêmes identifiants et textes (empreinte SHA-256), avec modèle, confiance et date. Les pourcentages excluent les non classés, tout en conservant leur nombre visible. L’histogramme source ne représente pas le même corpus que les avis écrits. Le tri `recent` demande les avis les plus récents à la source lorsqu’elle l’expose et conserve l’ordre chronologique décroissant.

`mode=memory` sert à retrouver un titre à partir d’un souvenir ; `mode=story` sert à recommander une histoire selon une ambiance. Ces outils sont accessibles depuis la bulle flottante, sans page dédiée. Le classement IA est limité aux identifiants des candidats réellement récupérés. La roulette accepte aussi un champ `mood` facultatif : l’IA peut classer la sélection réelle du catalogue avant que la roue choisisse un gagnant. Une réponse IA indisponible laisse le tirage classique disponible.

`POST /billing/subscription-session` conserve son ancienne URL de compatibilité, mais crée maintenant une session Stripe à paiement unique pour Premium. Le serveur vérifie l’achat finalisé avant d’enregistrer l’accès permanent dans le compte. `STRIPE_PREMIUM_PRICE_ID` doit pointer vers un prix Stripe non récurrent en EUR.

Anime : id préfixé par source, titre/variantes, poster/banner nullables, synopsis, genres, année nullable, format, status, scores, popularity nullable, url, updatedAt, distribution. Score : provider, value, scale, votes nullable, url. Review : id global, provider, externalId, animeId, auteur public nullable, authorUrl/authorAvatar nullables fournis par la source, rating nullable, scale, publishedAt nullable, collectedAt, url nullable, text nullable, viewingStatus autodéclaré si communauté, sentiment et métadonnées IA si disponibles.

Le paramètre `lang=fr|en|ar` de summary choisit la langue de génération (français par défaut). La validation et les clés de cache distinguent les langues.

L’endpoint summary peut déclencher un appel IA budgété ; ce n’est pas un indicateur de popularité. Les champs de constat sont validés mais une référence valide ne prouve pas automatiquement une interprétation correcte. L’application ne produit pas de citations inventées.

## Comptes et communauté

| Méthode et route                     | Corps / effet                                                                                       |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| POST `/auth/register`                | {email,name,password}, mot de passe 12 caractères minimum, 72 octets UTF-8 maximum ; 201            |
| POST `/auth/login`                   | {email,password}, crée une session de 7 jours ; réponse profil public                               |
| POST `/auth/logout`                  | révoque la session actuelle et efface le cookie                                                     |
| GET `/auth/me`                       | profil personnel et statut administrateur                                                           |
| DELETE `/auth/me`                    | {password}, supprime le compte et ses relations ; purge les synthèses des anime concernés           |
| GET `/watchlist`                     | liste personnelle, maximum 200 entrées renvoyées                                                    |
| PUT, DELETE `/watchlist/:id`         | ajoute de manière idempotente ou retire un anime source                                             |
| GET, PUT `/preferences`              | PUT {genres:string[]} avec maximum 20 genres                                                        |
| GET `/community/reviews/mine`        | historique personnel, 100 derniers avis                                                             |
| POST `/community/reviews`            | {animeId,rating:1–10,text:30–8000 caractères,viewingStatus:planned/watching/completed/dropped}, 201 |
| PUT `/community/reviews/:id`         | {rating,text,viewingStatus}, propriétaire uniquement                                                |
| DELETE `/community/reviews/:id`      | propriétaire uniquement                                                                             |
| POST `/community/reviews/:id/report` | {reason:10–1000 caractères}, un signalement par auteur/avis                                         |
| GET `/moderation/reports`            | 100 signalements ouverts, administrateurs configurés uniquement                                     |
| PUT `/moderation/reviews/:id`        | {hidden:boolean}, masque/rétablit et résout les signalements                                        |

Sans AUTH_ENABLED ou base configurée, ces routes répondent 503 COMMUNITY_DISABLED. Sans cookie valide : 401. Accès non autorisé à un avis : 404, sans divulgation de son propriétaire. Modération sans rôle : 403. Contraintes uniques : 409 DUPLICATE. JSON invalide : 400. Origine non autorisée : 403 INVALID_ORIGIN. Quota : 429. Fournisseur inaccessible : 502/503, jamais des données de remplacement inventées. IA désactivée : 503 AI_DISABLED. Échantillon insuffisant : 422 INSUFFICIENT_SAMPLE.

## Exploitation

GET `/health` : processus vivant. GET `/health/ready` : disponibilité PostgreSQL si DATABASE_URL est renseigné, 503 en cas d’échec. Les erreurs fournisseur n’empêchent pas la découverte auprès des autres sources autorisées. Aucun endpoint ne renvoie de secret ni le contenu brut d’un message d’erreur PostgreSQL.

## Explication publique du verdict

`POST /anime/:id/watch-guide` accepte `{language:"en", hideSpoilers:true}`. Cette lecture gratuite apparaît automatiquement sur la fiche et porte toujours sur la première page d’avis, indépendamment du tri/pagination des avis affichés. Elle retourne une explication, les raisons de regarder, les réserves, les goûts concernés et les identifiants/liens des avis cités. Les avis explicitement marqués comme spoilers ou annonçant eux-mêmes des spoilers sont exclus ; aucun extrait brut n’est affiché par cette fonctionnalité.

`mode` distingue `generated` (synthèse du fournisseur textuel configuré), `themes` (analyse déterministe des aspects qualifiés dans les textes) et `insufficient` (moins de trois avis utilisables). Le mode thématique ne nécessite ni clé ni téléchargement du modèle local et n’est pas présenté comme une rédaction IA. Une panne/quota IA conserve les thèmes effectivement détectés avec `aiUnavailable`, sans retry automatique. Une panne de source renvoie 503 `SOURCE_REVIEWS_UNAVAILABLE`. Les résultats sont mutualisés et mis en cache mémoire 30 minutes ; les appels génératifs respectent le budget IA existant. Aucune préférence personnelle n’est transmise pour cette lecture publique.

## Roulette de découverte

`POST /roulette` accepte `{genres:["Action","Fantasy"],format:"series",length:"short",priority:"score",excludeIds:[],watchedIds:[],yearFrom:2000,yearTo:2025}`. Un à trois genres, en correspondance **OU** ; formats `any/series/movie`, durée `any/short/long` (26 épisodes maximum pour `short`, films admis), priorité `popular/score`. Les titres pas encore diffusés, les doublons, les identifiants exclus ou déjà vus et ceux hors de l'intervalle d'années sont retirés. Un navigateur reçoit une session gratuite par période de sept jours, marquée par un cookie signé `HttpOnly`; les appels de rafraîchissement restent autorisés avec le `sessionId` renvoyé pour cette session. Premium permet des sessions illimitées. Le classement utilise la popularité observée ou la note primaire normalisée, sans fabriquer de score.

Réponse : `{items:Anime[],considered,priority,collectedAt,partial}` avec au plus huit candidats issus d’un nombre borné de pages du catalogue. Ce lot ne représente pas tous les anime existants. Le tirage est uniforme côté navigateur, parmi les candidats non encore tirés pendant la session ; le secteur atteint par l’animation correspond au même gagnant. Une liste vide ou une panne ne produit aucun gagnant de remplacement. Le cache est de 90 secondes ; la route est limitée à 12 requêtes/heure/IP.

Les préférences de genre/format/durée/priorité sont mémorisées sur l’appareil ; les tirages ne marquent pas les anime comme vus. L’authentification et l’historique de visionnage ne sont pas ajoutés par cette fonctionnalité. L’entrée `excludeIds` permettra de raccorder ultérieurement les exclusions issues d’un historique autorisé.

## Affinité personnelle

`POST /anime/:id/affinity` : `preferences` (10–800 caractères), `language` (fr/en/ar). Renvoie un indice subjectif 0–100, explication, raisons/réserves et références vérifiées. Sans compte, budget IA partagé, 10 requêtes/heure/IP. Voir [AFFINITY.md](AFFINITY.md). En développement seulement, localhost et 127.0.0.1 sont acceptés au port de CORS_ORIGIN.

## Disponibilité de recherche

`GET /search` ajoute `availability`: `not_configured` si aucune source n'est utilisable, `available` si les sources activées ont répondu, `partial` si une partie des sources a échoué. Le premier cas conserve HTTP 200 pour compatibilité avec l'état de configuration publique mais ne représente pas une recherche distante exécutée. Si toutes les sources activées échouent, l'erreur 503 existante est conservée. Les clients doivent distinguer `not_configured` d'un vrai tableau vide après recherche.

## Source Jikan

IDs acceptés : `jikan:<mal_id>` en plus d'AniList et MyAnimeList. La route statistics retourne `distributionSource: "jikan"` et un tableau warnings si les textes d'avis ou les statistiques sont indisponibles. Les scores Jikan sont issus de MyAnimeList ; l'affichage et la fusion ne les traitent pas comme une population distincte. Les routes et capacités Jikan sont documentées dans JIKAN_INTEGRATION.md.
