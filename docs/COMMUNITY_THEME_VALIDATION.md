# Validation du 26 octobre 2026

Deux ajouts sont intégrés au projet existant : le thème dynamique demandé dans le master prompt et les analyses publiques de communauté demandées auparavant. Les autres modules du master prompt ne sont pas compris dans cette mise à jour.

## Contrôles réussis

- Suite Vitest complète : 575 tests réussis, 11 ignorés (les tests PostgreSQL réels sont ignorés sans `TEST_DATABASE_URL`).
- Vérification TypeScript, ESLint et compilation serveur.
- Construction Vite et contrôle du HTML rendu côté serveur (`npm run test:html`).
- Migration et persistance réelles sur une base PostgreSQL éphémère (`npm run test:db -- tests/community-analysis-database.test.ts`), y compris la table `CommunityAnalysisCache`.
- Tests du cache PostgreSQL simulé, du cache disque isolé, de la déduplication des appels simultanés, des citations et comparaisons inventées, de la conservation du dernier rapport après panne, du rendu React/HTML, des métadonnées et de la lecture API sans génération.
- Tests du moteur de couleurs : décodage d’images réelles, contrastes, cache, erreurs de téléchargement et chemins PostgreSQL simulés.
- Contrôle réel sur l’affiche de **Fullmetal Alchemist: Brotherhood** reçue du catalogue Tenrai : palette extraite, contraste validé. Cet essai n’utilise aucune API IA.

Les données de test sont restées dans des dossiers isolés. Aucun rapport fictif n’a été placé dans le cache public.

## Limites constatées

La migration et la génération n’ont pas encore été exercées sur la base Render en service. Le déploiement, la synchronisation du Cron Job et la préparation initiale nécessitent l’accès au dashboard ou au Shell Render, absent de cet environnement. Un jeton AgentRouter actif est également requis pour la génération réelle ; aucun secret n’a été affiché.

## Reprise après configuration

```sh
npm run db:migrate
npm run retention
npm run community:prepare -- --ids tenrai:5114 --limit 1 --generate
```

Pour un lot initial de cinq titres, utiliser `--limit 5`. Le Cron Job Render exécute ensuite la migration, la purge et `community:prepare -- --limit 5 --generate` chaque jour à 04:00 UTC.
