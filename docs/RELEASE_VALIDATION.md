> Historique de la version avec comptes. La nouvelle édition publique retire les comptes/favoris et ajoute les traductions/SEO. Voir [PUBLICATION_GUIDE.md](PUBLICATION_GUIDE.md) et [PUBLIC_UPDATE_STATUS.md](PUBLIC_UPDATE_STATUS.md).

# Validation de livraison — 16 octobre 2026

Ce rapport décrit la version courante et remplace les conclusions de disponibilité des audits historiques. Les anciens fichiers restent des traces datées ; leurs résultats de panne ne décrivent pas le fournisseur désormais utilisé.

## Tests unitaires et intégration PostgreSQL

`npm run test:db` : **54 tests réussis, 12 fichiers, aucun test ignoré**. Base PostgreSQL éphémère réelle sur le port 55432, migration appliquée puis base arrêtée. Couverture : schémas des fournisseurs, déduplication, statistiques, références IA, sécurité API, comptes, préférences, avis, modération, isolation des données, traductions et séparation des goûts à éviter FR/EN/AR.

`npm run lint`, `npm run typecheck`, `npm run build` : réussis. `npm audit --omit=dev --audit-level=high` : aucune vulnérabilité signalée dans les dépendances de production à cette date.

## Tests navigateur déterministes

`npm run test:e2e` : **14 tests réussis**. Les réponses des sources et de l’IA sont simulées et identifiées TEST FIXTURE. Ils vérifient les parcours, les erreurs, la navigation, la marque, le clavier, les langues et l’attribution des catégories source. Ils ne prouvent pas qu’une API externe est disponible.

## Requêtes réseau et navigateur réels

[Preuves catalogue Tenrai](LIVE_TENRAI_VALIDATION.json) : recherches Attack on Titan, Naruto et One Piece, trois résultats réels chacune ; fiche Attack on Titan, synopsis, affiche, 20 avis sur la première page, dix classes de notes et douze recommandations exposées par AniWorth. Pas de fixtures ni de catalogue inséré.

[Parcours Chromium sans interception](LIVE_UI_VALIDATION.json) : suggestions réelles, fiche `tenrai:16498`, affiche effectivement chargée, **20 avis affichés**, graphiques, analyse locale HTTP 200 sur ces 20 avis et estimation personnelle HTTP 200 avec références. Recherche Attack on Titan page 2 : cinq résultats ; catalogue anglais : dix-huit titres. Arabe mobile à 390 px : RTL actif et aucun débordement horizontal. Aucune erreur JavaScript non interceptée. Le 401 sur `/auth/me` est attendu pour un visiteur anonyme.

Le modèle local préparé a produit des vecteurs de 384 dimensions en français, anglais et arabe. C’est une validation d’exécution, pas une mesure de qualité générale ou une calibration de l’affinité. [Modèle et mesures techniques](LOCAL_AI_VALIDATION.json).

## Données communautaires persistantes réelles

`npm run dev:check` : readiness PostgreSQL HTTP 200, inscription, connexion, profil, préférences persistées, ajout/lecture/retrait d’un favori issu du catalogue réel, création/lecture/modification/suppression d’un avis technique clairement identifié, déconnexion et révocation de session. Le compte de contrôle et ses relations sont supprimés à la fin. Cet avis temporaire ne fait pas partie des vingt avis externes récupérés.

## Build de production

`npm run test:production` : démarrage du serveur compilé, pages et routes de santé, documentation OpenAPI, robots/sitemap, métadonnées initiales anglaises et arabes, recherche avec ponctuation et 404 sur route inconnue : réussis. Ce contrôle désactive comptes et IA, testés séparément ci-dessus. L’image Docker est fournie mais n’a pas été construite ici ; aucun hébergement distant du site n’est annoncé.

## Droits, accès et limites

- Jikan public : arrêté depuis le 1er octobre 2026, désactivé par défaut. [Annonce du mainteneur](https://github.com/jikan-me/jikan-rest/issues/613).
- Tenrai : accès public documenté sans clé ; adaptateur isolé, Zod, provenance, cache borné et file limitée à 600 ms. [Documentation](https://api.tenrai.org/documentation), [conditions](https://tenrai.org/terms). Les conditions autorisent l’intégration applicative sous réserve des droits de tiers et ne concèdent aucune licence sur le contenu MyAnimeList. La disponibilité technique ne confirme pas tous les droits de republication/commercialisation. Les avis restent des extraits attribués, sans archivage persistant des textes externes.
- Anime Slayer : **zéro avis récupéré**, aucun adaptateur activé. Voir l’audit APK et les preuves réseau séparés. Les droits d’import restent à obtenir.
- MyAnimeList officiel/AniList : non validés en réseau avec des identifiants/autorisations propres à cet exploitant ; ils restent facultatifs.
- IA locale : comparaison sémantique/extractive avec modèle fixé, aucune clé payante. L’indice n’est pas une probabilité de visionnage et l’échantillon ne représente pas tous les spectateurs. Les avis source ne sont pas traduits automatiquement.

Les captures de contrôle sont conservées dans `.local/release/`, exclues du dépôt avec les secrets, la base et les poids du modèle. Le dépôt contient seulement les preuves synthétiques sans corps complet d’avis ni données de comptes.
