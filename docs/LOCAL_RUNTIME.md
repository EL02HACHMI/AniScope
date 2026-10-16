> Historique de la version avec comptes. La nouvelle édition publique retire les comptes/favoris et ajoute les traductions/SEO. Voir [PUBLICATION_GUIDE.md](PUBLICATION_GUIDE.md) et [PUBLIC_UPDATE_STATUS.md](PUBLIC_UPDATE_STATUS.md).

# Développement local persistant

`npm run dev` prépare automatiquement la base PostgreSQL locale, applique les migrations Prisma, puis démarre l’API et Vite. Aucune installation de PostgreSQL, clé API ou donnée de démonstration n’est nécessaire pour créer un compte, conserver sa liste et publier ses propres avis.

- Application : `http://127.0.0.1:5173/`.
- API : `http://127.0.0.1:3001/`.
- PostgreSQL : `127.0.0.1:55433`, base et rôle `aniworth`, authentification SCRAM-SHA-256.
- Données réelles : `.local/postgres/`, conservées après l’arrêt et le redémarrage.
- Mot de passe de base et secret de session générés aléatoirement : `.local/runtime.json`. Ce fichier est ignoré par Git et ne doit pas être partagé. Aucun secret n’est affiché dans les journaux du lanceur.

Le lanceur active les comptes par défaut pour le développement. Les variables d’environnement et un éventuel `.env` restent prioritaires : une `DATABASE_URL` existante est utilisée sans démarrer la base embarquée ; un `AUTH_ENABLED=false` explicite reste respecté. Aucun fichier `.env` existant n’est modifié. Le lanceur ne modifie aucun paramètre d’accès à un fournisseur d’anime ni aucune autorisation d’import des avis externes.

L’arrêt du serveur arrête uniquement le cluster créé par ce lanceur. Un cluster local déjà démarré est réutilisé et reste sous le contrôle de son lanceur initial. Un autre PostgreSQL occupant le port 55433 n’est jamais arrêté ni remplacé. La configuration `io_method=sync` évite les processus auxiliaires de PostgreSQL 18 sur Windows. Aucun service système ni utilisateur système n’est installé.

`npm run start` reste la commande de production : elle ne crée pas de base embarquée et nécessite la configuration de production documentée. Les tests de base continuent à utiliser une base éphémère distincte sur le port 55432 via `npm run test:db`.

Le catalogue et les avis externes restent fournis par les adaptateurs réseau. Le démarrage local n’insère aucun anime, note ni avis fictif.

## Vérification réelle

`npm run dev:check` démarre un serveur de contrôle sur `127.0.0.1:3003`, vérifie la connexion réelle à PostgreSQL, crée un compte temporaire, se connecte, conserve puis relit ses préférences et vérifie l’ajout/retrait d’un anime de la liste. L’anime est chargé par le véritable adaptateur de catalogue (`tenrai:16498` par défaut, modifiable avec `LOCAL_CHECK_ANIME_ID`). Aucune donnée de catalogue fictive n’est insérée. Un avis technique explicitement identifié est créé, modifié puis supprimé pour contrôler la communauté. Le compte de contrôle et ses données sont supprimés à la fin, même si le contrôle échoue. Le journal distingue les contrôles passés d’une éventuelle panne de la source externe.

Ce contrôle utilise la même base locale persistante que le développement ; il ne supprime ni les comptes ni les listes existantes. Le serveur habituel sur les ports 3001/5173 reste ouvert.
