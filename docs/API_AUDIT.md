> Archive de contrôle antérieure au remplacement de Jikan par Tenrai. Pour la configuration et les résultats actuels, lire [RELEASE_VALIDATION.md](RELEASE_VALIDATION.md) et le README.

# Audit des fournisseurs — 16 octobre 2026

## Sources officielles consultées

- AniList : [conditions actuelles](https://raw.githubusercontent.com/AniList/docs/master/docs/guide/terms-of-use.md), [quotas](https://raw.githubusercontent.com/AniList/docs/master/docs/guide/rate-limiting.md), [Media](https://github.com/AniList/docs/blob/master/docs/reference/object/media.md), [Review](https://github.com/AniList/docs/blob/master/docs/reference/object/review.md), [ScoreDistribution](https://github.com/AniList/docs/blob/master/docs/reference/object/scoredistribution.md).
- MyAnimeList : [référence officielle v2](https://myanimelist.net/apiconfig/references/api/v2), téléchargée et examinée ; [portail développeur](https://myanimelist.net/apiconfig).
- IA : [Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [Ollama chat](https://docs.ollama.com/api/chat).

Les anciennes documentations AniList GitBook peuvent diverger des conditions actuelles du dépôt officiel ; le dépôt actuel a été retenu. La documentation n’est pas une autorisation individuelle d’exploitation.

## AniList

Endpoint : POST `https://graphql.anilist.co`. Données publiques sans OAuth ; l’application ne demande aucun accès aux comptes AniList.

Champs vérifiés dans la référence officielle : Media.id, idMal, title (romaji/english/native), synonyms, coverImage.large, bannerImage, description(asHtml:false), genres, seasonYear, format, status, averageScore, popularity, siteUrl, stats.scoreDistribution(score,amount), reviews, recommendations.mediaRecommendation. Review : id, user.name, score, body(asHtml:false), createdAt, siteUrl. scoreDistribution est ramenée de 10–100 à 1–10 ; aucune distribution n’est dérivée d’une moyenne. averageScore est sur 100 ; aucun nombre de votants n’est inventé. Une review notée ne démontre pas le visionnage.

Recherche via Page.media, pagination page/perPage et hasNextPage (pas de total supposé exact). Adultes exclus dans les recherches et recommandations.

**Permissions bloquantes** : usage concurrent non complémentaire, notamment listes et trackers, interdit par les conditions actuelles. AniWorth proposant catalogue et liste, l’intégration reste désactivée jusqu’à obtention/confirmation de permissions adaptées : ANILIST_ENABLED et ANILIST_PERMISSION_CONFIRMED. La confirmation doit correspondre à une permission réelle, pas un contournement. Usage commercial au-dessus de 150 USD mensuels : licence à négocier. Pas de collecte massive, ni utilisation en stockage/backup.

Textes d’avis : la disponibilité du champ ne suffit pas à établir les droits de republication ou d’envoi à une IA. EXTERNAL_REVIEW_TEXT_ALLOWED reste faux tant que ces droits ne sont pas confirmés. Sans cela aucun avis textuel externe n’est collecté. Attribution par nom de source, auteur public quand fourni et lien original.

Quota officiel normal 90/min ; documentation actuelle : réduction à 30/min, limite de rafale séparée. Intervalle serveur minimal 2100 ms, un appel simultané, file bornée à 10 demandes, sérialisées, respect de Retry-After (au moins 60 s), délai réseau configurable. Cache borné en mémoire (60 s par défaut, configurable jusqu’à une heure) ; ajuster selon l’autorisation obtenue. Aucun catalogue externe stocké en masse.

**Vérification réelle** : tentative d’introspection de Review le 16/10/2026 : HTTP 403. Champs vérifiés dans les sources officielles, requêtes métier testées avec fixtures seulement. Aucune réussite live n’est revendiquée.

## MyAnimeList

GET `/v2/anime?q=…`, `/v2/anime/ranking?ranking_type=all|bypopularity`, `/v2/anime/{id}` sur `https://api.myanimelist.net`. Authentification publique client par en-tête `X-MAL-CLIENT-ID`, gardé côté serveur. Pas de connexion OAuth utilisateur nécessaire pour ces seules opérations publiques.

Champs : id, title, main_picture, alternative_titles, start_date, synopsis, mean (sur 10), num_scoring_users, num_list_users, media_type, status, genres, recommendations. Pagination limit/offset et présence de paging.next, sans suivre une URL arbitraire fournie par le réseau. Pas de support natif de tous les filtres : filtrage de la page reçu explicitement annoncé. Scores et votes conservés séparément d’AniList.

**Avis écrits** : aucun endpoint officiel de reviews exposé dans la référence v2 consultée. L’adaptateur retourne un ensemble vide pour cette capacité, sans scraping ni API tierce de scraping. `statistics` n’est pas une distribution de notes exploitable : aucun histogramme MAL fabriqué.

Quota numérique garanti non établi dans la documentation consultée : aucun chiffre présenté comme officiel. Le serveur impose un intervalle prudent de 1200 ms et gère 429/Retry-After et les erreurs. Pas de stockage persistant du contenu externe par défaut ; cache mémoire borné. Respecter les conditions du compte développeur, droits sur images/textes et exigences d’attribution avant publication commerciale. La documentation publique ne suffit pas à déterminer chaque droit de réutilisation.

**Vérification réelle** : documentation officielle accessible via HTTPS. Requête API sans credential : HTTP 403. MAL_CLIENT_ID absent ; aucune recherche live authentifiée testée.

## IA et communauté

API compatible : POST `{AI_BASE_URL}/chat/completions`, format JSON puis validation Zod. Modèles nécessitant d’autres paramètres que temperature/max_tokens ne sont pas pris en charge par cet adaptateur générique ; utiliser un modèle compatible ou Ollama. Ollama : POST `{AI_BASE_URL}/api/chat`, stream:false, format:json. Endpoint configurable uniquement par l’administrateur serveur, jamais par un visiteur. Pas de credential disponible : intégrations réseau IA non testées en réel. Tests de validation, preuves et erreurs déterministes.

Les textes externes ne persistent pas en base. Les analyses externes restent en mémoire bornée et doivent être autorisées pour le traitement IA. Les résultats exclusivement communautaires peuvent persister en PostgreSQL avec expiration. Cache identifié par hash du corpus, version de prompt, modèle et endpoint. Budget par processus, pas une garantie de plafond monétaire du fournisseur ; déployer une seule instance ou ajouter un quota distribué avant mise à l’échelle.

Communauté : auteur authentifié, note 1–10, statut déclaré (non vérifié), texte validé, index unique utilisateur/anime, modération et signalement. PostgreSQL réel requis. Aucun contenu de démonstration n’apparaît dans l’application publique.
