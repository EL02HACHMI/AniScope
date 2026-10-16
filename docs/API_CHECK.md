> Archive de contrôle antérieure au remplacement de Jikan par Tenrai. Pour la configuration et les résultats actuels, lire [RELEASE_VALIDATION.md](RELEASE_VALIDATION.md) et le README.

# Vérification réelle des API — 16 octobre 2026

Vérification effectuée sur l’installation locale active. Aucun commutateur d’autorisation n’a été modifié, aucune clé n’a été inventée et aucun mécanisme de protection n’a été contourné.

| Service | Résultat constaté | Conséquence |
|---|---|---|
| Backend AniWorth, port 3001 | `/health`, `/health/ready`, `/api/v1/config`, `/api/v1/providers/status` : HTTP 200 | Le serveur local répond. `database: not_configured` signifie qu’aucune base permanente n’est connectée ; ce 200 ne valide pas PostgreSQL. |
| Recherche locale Naruto | `/api/v1/search?q=Naruto&limit=3` : HTTP 200, `items: []`, avertissement d’absence de source configurée | La route fonctionne ; aucune recherche réelle de catalogue n’est disponible actuellement. |
| AniList | Adaptateur désactivé, permissions non confirmées. Requête distante minimale de connectivité GraphQL `{ __typename }` : HTTP 403, Cloudflare 1010 `browser_signature_banned` | L’accès est refusé depuis cet environnement. Cela ne démontre pas une panne mondiale du fournisseur. Aucun appel métier au catalogue n’a été tenté en contournant le contrôle d’autorisation. |
| MyAnimeList | `MAL_CLIENT_ID` absent. GET distant `/v2/anime?q=Naruto&limit=1` sans credential : HTTP 403, `forbidden` | Un appel authentifié valide reste à tester après configuration. Le 403 sans credential ne démontre pas une panne du service. |
| Fiches locales | `/api/v1/anime/anilist:20` et `/api/v1/anime/myanimelist:20` : HTTP 503, `PROVIDER_DISABLED` | Les détails ne sont pas accessibles tant que leur source n’est pas configurée et autorisée. |
| IA | `/api/v1/anime/anilist:20/summary?lang=fr` : HTTP 503, `AI_DISABLED`. Aucun fournisseur/modèle IA actif. | Aucune synthèse réelle ne peut être générée actuellement. |
| Ollama local | GET `http://127.0.0.1:11434/api/tags` : connexion refusée | Aucun service Ollama ne répond à l’adresse locale habituelle. Cela ne teste pas un éventuel serveur distant différent. |
| Communauté | `authEnabled: false`, base non configurée | Comptes, liste et avis communautaires non activés sur cette installation. |
| Anime Slayer | Aucun adaptateur actif dans AniWorth ; accès officiel aux avis non confirmé | Aucun avis Anime Slayer n’est récupéré. L’APK ne constitue pas une API autorisée. |

Le fichier `.env` du projet est absent. Les réponses du serveur actif confirment l’absence de configuration utilisable pour ces intégrations.

Tests logiciels réexécutés : `npm test`, **33 réussis, 6 tests PostgreSQL ignorés** sans base de test configurée. Ces tests déterministes vérifient la logique, les validations et les erreurs ; leurs fixtures ne sont pas une preuve de connexion réelle aux fournisseurs.

Pour obtenir des résultats réels : configurer au moins un fournisseur autorisé, puis refaire une recherche, une fiche, les notes et les recommandations avec ses vrais credentials. Pour AniList, régler également le refus d’accès avec le fournisseur ou l’environnement d’hébergement, sans contournement, et obtenir les permissions adaptées au service. L’IA et la communauté restent des configurations indépendantes.

## Affinité personnelle ajoutée

POST réel via http://127.0.0.1:5173/api/v1/anime/anilist:1/affinity avec Origin local : HTTP 503, code AI_DISABLED, sans pourcentage. La route fonctionne et signale la configuration IA manquante. Aucun résultat live du modèle n’est revendiqué.
