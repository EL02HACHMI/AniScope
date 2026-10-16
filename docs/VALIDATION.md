> Archive de contrôle antérieure au remplacement de Jikan par Tenrai. Pour la configuration et les résultats actuels, lire [RELEASE_VALIDATION.md](RELEASE_VALIDATION.md) et le README.

# Livraison et validation — 16 octobre 2026

## 1. Résultat livré

Application autonome avec interface trilingue français/anglais/arabe, responsive sombre, client et serveur compilables, base relationnelle et migration versionnée, tests et documentation de déploiement. Aucune donnée de démonstration n’est chargée en production.

## 2. Pages et fonctionnalités

- Accueil : un champ de recherche avec suggestions sur une illustration plein écran ; aucun slogan, carte ou section éditoriale. Navigation et sélecteur de langue conservés. Les sélections et filtres sont accessibles dans Explorer.
- Recherche et découverte : filtres, tri, pagination, annulation des requêtes obsolètes, cache ; critères et limites des filtres locaux MyAnimeList affichés.
- Fiche : variantes de titre, synopsis, genres, format/statut, sources, notes et votes séparés, distribution réellement fournie, avis attribués et paginés, filtres, synthèse et thèmes IA étayés, sentiment et recommandations source complétées par genres quand les métadonnées le permettent.
- Espace personnel : inscription/connexion, profil, liste, préférences par genre, historique et modification/suppression des avis, suppression de compte. Fonctionnalités activables avec PostgreSQL et authentification.
- Communauté : unicité utilisateur/anime, statut autodéclaré, validation, quotas, signalements, modération ; sélections fondées sur au moins 20 avis. « Peu d’avis » décrit le corpus local, pas la popularité mondiale.
- Pages à propos, sources/état, méthode IA, confidentialité et conditions (modèles à faire valider), contact configurable, 404 et frontière d’erreur.

## 3. Architecture

React 19, Vite 7, TypeScript strict, Tailwind 4, React Router, TanStack Query, Recharts, Lucide. Backend Node 24/Fastify 5, Zod, Prisma 7 avec adaptateur PostgreSQL pg. Adaptateurs indépendants AniList/MyAnimeList ; provenance communautaire distincte. API REST et OpenAPI. Cookies HttpOnly/SameSite strict, contrôle d’Origin, CORS exact, validation, limitation de débit, en-têtes de sécurité, logs expurgés, secrets uniquement serveur. Cache borné et file limitée par fournisseur. Découpage du client par routes.

## 4. Vérifications externes réellement effectuées

Documentation officielle AniList consultée depuis son dépôt ; documentation officielle MyAnimeList téléchargée et examinée. Tentative d’introspection AniList : HTTP 403. Requête MyAnimeList sans credential : HTTP 403. Aucun succès live de recherche, avis ou IA n’est revendiqué. Les tests fournisseurs et IA utilisent des fixtures clairement identifiées, jamais présentées comme des réponses live.

## 5. Configuration et permissions restantes

MAL_CLIENT_ID ; permission AniList adaptée au catalogue/liste, puis commutateurs de configuration ; autorisation distincte avant republication/traitement IA des textes externes ; fournisseur/modèle IA compatible et sa clé éventuelle ; PostgreSQL permanent, secret de session, coordonnées de l’exploitant, domaine/HTTPS et validation juridique. Le détail des champs et restrictions se trouve dans [API_AUDIT.md](API_AUDIT.md).

## 6. Tests exécutés et résultats

| Commande                  | Résultat réel                                                                                                                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:generate`     | Client Prisma généré avec succès                                                                                                                                                             |
| `npm run typecheck`       | Réussi ; également exécuté dans le build                                                                                                                                                     |
| `npm run lint`            | Réussi                                                                                                                                                                                       |
| `npm test`                | 33 tests réussis lors de la dernière exécution sans base ; tests DB explicitement ignorés sans configuration                                                                                 |
| `npm run test:db`         | **39 tests réussis, 8 fichiers**, sur vraie base PostgreSQL éphémère, migration appliquée ; inclut renouvellement d’une analyse IA persistée expirée                                         |
| `npm run test:e2e`        | **8 parcours Chromium réussis** en 20,2 s lors de la dernière exécution : recherche/clavier/fiche/source/recommandations, IA et preuves/filtres, mobile, panne fournisseur/pages légales/404 |
| `npm run build`           | Réussi : Vite + TypeScript serveur                                                                                                                                                           |
| `npm run test:production` | Démarrage du serveur compilé en NODE_ENV=production ; 13 contrôles réussis : pages, OpenAPI, santé, SEO et 404                                                                               |
| `npm audit`               | **0 vulnérabilité signalée**                                                                                                                                                                 |

Le parcours IA E2E a initialement révélé un libellé de filtre insuffisamment explicite ; correction par nom accessible dédié, puis nouvelle exécution réussie. La revue du cache a ajouté un test de renouvellement des analyses expirées. Les résultats ci-dessus sont les résultats après corrections.

## 7. Build et aperçu

Build dans `dist/client` et `dist/server`. Bundle principal approximativement 128 Ko gzip ; page de détail et graphiques chargés séparément. Captures ordinateur 1440 px et mobile 390 px examinées ; absence de débordement horizontal vérifiée. Aperçu local lancé sur http://127.0.0.1:5173. Pour les écritures authentifiées, utiliser l’origine exacte définie dans CORS_ORIGIN (http://localhost:5173 par défaut).

## 8. Base de données

Migration `202610160001_initial` générée et appliquée à PostgreSQL réel pendant les tests. Relations, clés étrangères, contraintes uniques et opérations de communauté testées. Base de test arrêtée après exécution ; aucune base permanente de production n’a été créée. Docker Desktop présent, mais moteur Docker inaccessible : image/Compose fournis, non construits/exécutés ici. Le paquet PostgreSQL embarqué est réservé aux tests, pas à l’hébergement de production.

## 9. Déploiement

Projet déployable livré avec Dockerfile, Compose, contrôles de santé, migrations, scripts de rétention et instructions. Aucun hébergement distant provisionné, aucune URL publique déployée. Le domaine `aniscope.example.invalid` utilisé dans le smoke test est explicitement un domaine de test, pas une URL de déploiement.

## 10. Limites connues

- Aucun titre réel ne peut être recherché tant qu’aucune source autorisée n’est configurée. L’état vide est volontairement explicite.
- MyAnimeList v2 n’expose pas d’avis écrits ; aucune page fournisseur n’est scrapée. AniList et les textes externes sont désactivés avant confirmation des droits nécessaires.
- Statistiques d’avis limitées à la première page accessible ; tris et filtres de reviews appliqués à la page reçue. Les populations des sources restent distinctes. Les sélections locales inspectent au maximum les 5 000 avis communautaires récents.
- Une référence IA valide ne garantit pas une interprétation correcte ; les avis originaux restent accessibles. Budget et quotas par processus : ajouter un stockage distribué avant mise à l’échelle horizontale.
- Aucun service d’e-mail de récupération ou de vérification d’adresse n’est intégré. Les comptes utilisent les fonctions d’authentification, modification d’avis et suppression documentées.
- Fiches anime noindex tant qu’une stratégie SSR catalogue et les droits de publication ne sont pas établis. Sitemap limité aux pages éditoriales ; métadonnées et contenu sans JavaScript fournis par le serveur.
- Aucun paiement, partenariat fournisseur ou conformité juridique n’est présumé.

## 11. Lancement exact

Installation déjà effectuée dans ce workspace :

```powershell
cd D:\SN\aniscope
npm run dev
```

Depuis une nouvelle copie :

```powershell
npm ci
Copy-Item .env.example .env
npm run db:generate
npm run dev
```

Pour activer la communauté : configurer DATABASE_URL et un SESSION_SECRET aléatoire (32 caractères minimum), démarrer PostgreSQL, exécuter `npm run db:migrate`, mettre AUTH_ENABLED=true et relancer. Pour les détails de production, lire [DEPLOYMENT.md](DEPLOYMENT.md). Contrats d’API dans [API.md](API.md).

## Mise à jour trilingue

Français, anglais et arabe disponibles depuis l’en-tête, avec préférence mémorisée, mise en page RTL, dates localisées et maintien des formulaires en cours. Catalogue anglais/arabe vérifié pour chaque clé statique de l’interface. Tests de cache IA séparé par langue, métadonnées HTML, navigation et lecture des avis originaux inchangés. Voir [I18N.md](I18N.md). Les synthèses IA restent conditionnées aux clés, autorisations et échantillons disponibles.

## Ajout : affinité personnelle IA

Validation du 16 octobre 2026 : 38 tests réussis et 6 tests DB ignorés sans base ; 9 parcours navigateur réussis dont le questionnaire, le score sur fixture, les sources et l’effacement après changement des goûts/langue. Typecheck, lint, build et smoke production réussis. La validation complète avec PostgreSQL précédente est historique (39 tests), sans nouvelle exécution DB pour cet ajout sans migration. Les scores du modèle ne sont pas validés live : configuration IA et sources toujours absentes. Méthode et limites : [AFFINITY.md](AFFINITY.md).

## Graphiques des avis

Les graphiques sont regroupés au-dessus de l'affinité personnelle sur la fiche : histogramme des notes source AniList (au moins 20 notes), sentiments parmi les avis classés, et histogramme des publications mensuelles des avis chargés. Une jauge indique la couverture de classification. Les notes source et avis écrits restent distincts. Les dates manquantes sont exclues, les mois absents ne sont pas imputés à zéro, et aucune tendance globale de popularité n'est déduite de cet échantillon paginé. Les tableaux/données textuelles permettent de consulter les valeurs sans lire les graphiques. Libellés français, anglais et arabes.

Les tests navigateur vérifient les comptes mensuels (4 avis datés parmi 5, répartis en deux mois), le passage de 0 à 5 avis classés après analyse IA sur fixture explicite, et les données/limites affichées. Aucun résultat de fournisseur live n'est revendiqué.

## Livraison palette, typographie, diagnostic et audit — 16 octobre 2026

- Palette orange #ff6b35 / rouge #ef4444 ; logo orange transparent intégré. Sora et Changa auto-hébergées, licences OFL présentes.
- Champs sans outline ni halo ajouté au clic. Navigation Tab conserve un focus orange visible. Vérifié par styles calculés et screenshots desktop/mobile en français, anglais et arabe ; chargement réel des deux fontes vérifié.
- Recherche sans catalogue : API availability=not_configured et message explicite sur page et suggestions. Le message ne prétend plus que le titre est introuvable.
- Typecheck, lint, build et smoke production réussis. 38 tests unitaires/intégration réussis ; 6 tests PostgreSQL ignorés sans base de test. 11 parcours Chromium réussis. Les fixtures IA/cataloque restent uniquement des tests, pas des résultats live.
- Requêtes réelles locales sur Attack on Titan, Naruto et One Piece : HTTP 200, availability=not_configured, 0 résultat. Aucun fournisseur activé, aucune permission modifiée, aucun .env créé.
- Audit Anime Slayer : métadonnées APK et pages publiques uniquement ; pas de JADX/exécution Android, pas de capture de trafic d'application, pas d'endpoint d'avis confirmé, 0 avis récupéré. Rapport ANIME_SLAYER_AUDIT.md et preuves JSON.
- Jikan, candidate indépendante : documentation officielle consultée, sonde catalogue sans authentification échouée avec URLError, aucun statut HTTP observé, pas d'activation ni d'avis récupéré. Le détail sous-jacent de l'erreur n'a pas été retenu, limite inscrite dans la preuve.

## Livraison Jikan — après sélection explicite par l'utilisateur

Jikan est désormais intégré et activé pour le catalogue sans clé. Adaptateur isolé, schémas Zod, recherche distante filtrée, fiches, statistiques de notes et recommandations ; intégration des IDs jikan et attribution MyAnimeList via Jikan. Les avis restent conditionnés aux droits de réutilisation, inchangés. Protection contre l'accumulation des délais réseau ajoutée et testée.

44 tests logiciels réussis, 6 tests DB ignorés sans base ; 12 parcours Chromium réussis. Typecheck, lint, build et smoke production réussis. Les vérifications Jikan utilisent des fixtures explicites, jamais des données présentées comme réelles. Aucun accès live réussi au catalogue n'est revendiqué : Node et curl expirent à la connexion sans statut HTTP distant. Voir JIKAN_INTEGRATION.md et JIKAN_LIVE_CHECK.json pour les preuves et limites.
