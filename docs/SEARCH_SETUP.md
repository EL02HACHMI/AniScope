> Archive de contrôle antérieure au remplacement de Jikan par Tenrai. Pour la configuration et les résultats actuels, lire [RELEASE_VALIDATION.md](RELEASE_VALIDATION.md) et le README.

# Débloquer les résultats réels

La recherche n'a pas été exécutée lorsqu'une réponse contient `availability: "not_configured"`. Une réponse vide ne signifie alors pas que le titre n'existe pas. L'interface affiche maintenant ce blocage explicitement, y compris dans les suggestions.

Aucun commutateur de fournisseur ni permission n'a été modifié pour cette livraison. `.env` reste absent sur cette installation. Les sources vérifiées et leurs restrictions sont détaillées dans API_CHECK.md et ANIME_SLAYER_AUDIT.md.

## Option MyAnimeList

Obtenir un Client ID développeur depuis les outils officiels MyAnimeList, vérifier l'usage permis et renseigner `MAL_CLIENT_ID` dans `.env` côté serveur. Ne pas placer cette valeur sous un nom VITE_ ni transmettre de secret dans le chat. Après décision d'activation, vérifier `MAL_ENABLED`, redémarrer le backend et contrôler le statut fournisseur. Une base PostgreSQL et l'authentification ne sont pas requises pour consulter le catalogue public.

Le `.env.example` contient les champs de configuration ; ne pas activer AUTH_ENABLED ni renseigner une URL de base fictive en supposant que PostgreSQL existe. Laisser les autres intégrations désactivées tant qu'elles ne sont pas configurées et autorisées.

## Critères de vérification après configuration

1. `/api/v1/providers/status` : source voulue effectivement activée ; un premier succès distant confirme ensuite son accessibilité.
2. `/api/v1/search?q=attack%20on%20titan&limit=3` : HTTP 200, au moins un anime réel avec titre/identifiant/source, disponibilité `available` ou `partial`.
3. Ouvrir l'identifiant réellement retourné : synopsis, note, source et recommandations réelles. Un HTTP 200 seul ne prouve pas que toutes les capacités sont couvertes.
4. Tester aussi Naruto et One Piece et un titre volontairement inexistant, puis la panne et le quota fournisseur.
5. Les avis écrits, graphiques de sentiments et l'IA sont des fonctions distinctes : l'API MAL utilisée ne fournit pas ces textes. Il faut des avis autorisés (communauté ou source autorisée), assez de textes et un fournisseur/modèle IA configuré. Aucun pourcentage ni avis de remplacement n'est fabriqué.

Anime Slayer : aucun endpoint de commentaires ni droit de réutilisation confirmé, donc aucune activation ou intégration.

## Mise à jour après choix explicite de Jikan

L'utilisateur a ensuite choisi Jikan. Cette source est maintenant intégrée et activée sans clé pour le catalogue. Le blocage de configuration initial décrit ci-dessus est historique ; le blocage constaté après intégration est réseau (expiration de connexion à l'API officielle), avec preuve dans JIKAN_LIVE_CHECK.json. Voir JIKAN_INTEGRATION.md. Aucun texte d'avis n'est récupéré tant que ses droits de réutilisation restent non confirmés.
