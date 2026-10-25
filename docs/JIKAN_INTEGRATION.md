> Archive de contrôle antérieure au remplacement de Jikan par Tenrai. Pour la configuration et les résultats actuels, lire [RELEASE_VALIDATION.md](RELEASE_VALIDATION.md) et le README.

# Intégration Jikan dans AniWorth

Date : 16 octobre 2026 (Europe/Paris). Jikan a été explicitement sélectionné par l'utilisateur après l'audit initial. L'API publique `api.jikan.moe` a été définitivement arrêtée le 1er octobre 2026 : `JIKAN_ENABLED=false` par défaut et aucun service actif n'en dépend. L'adaptateur est conservé pour une éventuelle instance privée compatible.

## API et périmètre

Base officielle : https://api.jikan.moe/v4. Documentation : https://docs.api.jikan.moe/ ; spécification OpenAPI liée par cette page : https://raw.githubusercontent.com/jikan-me/jikan-rest/master/storage/api-docs/api-docs.json.

| Requête GET | Usage dans AniWorth |
|---|---|
| `/anime?q=...&page=...&limit=...&sfw=true` | Recherche ; tri distant par members/score/title, filtres type, genres et dates |
| `/genres/anime` | Résolution des noms de genres vers les IDs de la source, sans identifiants supposés |
| `/anime/{id}` | Titres, synopsis, affiche, note, nombre de votants, provenance MAL |
| `/anime/{id}/statistics` | Distribution réelle des notes ; jamais reconstruite à partir de la moyenne |
| `/anime/{id}/recommendations` | Recommandations attribuées à la source, sans personnalisation prétendue |
| `/anime/{id}/reviews` | Adaptateur conditionnel ; aucune requête tant que les droits de réutilisation des textes ne sont pas confirmés via EXTERNAL_REVIEW_TEXT_ALLOWED |

Les IDs locaux sont `jikan:<mal_id>`. Ils sont reconnus dans les routes de fiche, avis, statistiques, recommandations et communauté. `malId` permet la déduplication entre sources. Les notes Jikan proviennent de MyAnimeList ; elles sont affichées comme « MyAnimeList via Jikan » et ne sont pas comptées comme un public indépendant lors d'une fusion avec l'API MAL.

## Validation, accès et charge

- Schémas Zod pour anime, listes, pagination, genres, notes, statistiques, avis et recommandations. Rejet des notes hors échelle, URLs non HTTPS, données sans ID/titre et distributions incohérentes (notes dupliquées).
- Genres résolus depuis la source. Jikan ne distingue pas TV_SHORT ; le filtre élargi TV est accompagné d'un avertissement. Les recherches excluent le contenu adulte via sfw=true.
- Déduplication par ID MAL, attribution et date de récupération conservées. Les champs manquants restent vides/null ; aucun synopsis, vote ou avis inventé.
- Requêtes sérialisées à au moins 1 100 ms d'intervalle, sous les limites documentées de 3/s et 60/min ; cache en mémoire borné existant et mutualisation des requêtes identiques. 429 et Retry-After respectés ; pas de miroir ou de proxy de contournement.
- Après erreur réseau, pause de 30 secondes et rejet rapide des requêtes déjà en attente, pour éviter une accumulation de délais. Les recherches ne relancent pas automatiquement ces pannes ; un bouton de nouvelle tentative est disponible.
- Avis écrits : droits inchangés et non confirmés. Si autorisés ultérieurement, normalisation, déduplication et exclusion des spoilers signalés ; sentiment initial non classé, sans déduction à partir de la note. Aucun texte d'avis n'a été récupéré lors de cette livraison.

## Vérification réelle, séparée des fixtures

Preuves réseau : [JIKAN_LIVE_CHECK.json](JIKAN_LIVE_CHECK.json).

Les appels directs depuis Node et le client Windows ont expiré lors de la connexion à api.jikan.moe:443. Aucun statut HTTP distant n'a été reçu. Ce constat ne démontre ni une panne mondiale du service ni un refus d'autorisation. La recherche locale, l'état du fournisseur et la vérification après correction de la file d'attente sont consignés dans le JSON de preuve. Aucun anime ni avis réellement récupéré n'est revendiqué.

La page https://jikan.moe/terms liée par la documentation répondait HTTP 404 lors de la vérification. La documentation décrit une API publique GET non authentifiée et non affiliée à MyAnimeList. La licence du code de Jikan ne constitue pas une licence générale de republication des avis de tiers ; leur activation reste séparée.

Les tests utilisent des fixtures explicitement marquées TEST FIXTURE : recherche avec paramètres documentés, cache, validation, fiche via l'API locale, histogramme réel de fixture, provenance, recommandations, déduplication d'avis autorisés en test et refus d'accès avant permission. Le parcours navigateur valide recherche → fiche jikan → provenance et données du graphique. Ces succès ne sont pas une preuve d'accès live.

## Lien GitHub communiqué

https://github.com/jikan-me/website/edit/master/src/data/showcase.js est l'éditeur du fichier de vitrine des projets utilisant Jikan. Le fichier public consulté contient des titres, descriptions, images et liens de projets, pas une clé ni un endpoint API. Aucun changement, fork, PR ou publication AniWorth n'a été envoyé à ce dépôt.

## Configuration et exploitation

`JIKAN_ENABLED=false` désactive cette source. `JIKAN_MIN_INTERVAL_MS` ne peut pas descendre sous 1 100 ms. Le backend appelle uniquement la base officielle HTTPS. Vérifier `/api/v1/providers/status` : enabled indique la configuration, available exige une réponse réseau préalable et l'absence de dernière erreur. Aucun succès initial n'est supposé.

Une fois le réseau/service disponible, une vraie recherche puis une fiche doivent encore être vérifiées. L'IA requiert toujours son fournisseur/modèle et suffisamment de textes d'avis autorisés. Jikan ne résout pas cette configuration et ne fournit pas les commentaires Anime Slayer.
